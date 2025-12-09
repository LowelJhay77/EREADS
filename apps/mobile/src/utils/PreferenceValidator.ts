/**
 * PreferenceValidator utility class for validating and loading teacher preferences
 * Requirements: 1.2, 5.1, 5.2, 5.5
 */

import { getPreferences, GradeSection } from '../api/settingsApi';
import { getCurrentUser } from '../api/authApi';
import { analyzeError } from './networkHelpers';

/**
 * Error categories for preference validation
 */
export type PreferenceErrorType = 'network' | 'missing' | 'invalid' | 'authentication' | 'server';

/**
 * Validation result interface
 */
export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  preferences?: GradeSection[];
  errorType?: PreferenceErrorType;
}

/**
 * Loading state for preferences
 */
export type PreferenceLoadingState = 'loading' | 'loaded' | 'error' | 'empty';

/**
 * Comprehensive preference validation result
 */
export interface PreferenceValidationState {
  state: PreferenceLoadingState;
  preferences: GradeSection[];
  errorMessage?: string;
  errorType?: PreferenceErrorType;
  canRetry: boolean;
}

/**
 * Retry configuration for exponential backoff
 */
export interface RetryConfig {
  maxRetries: number;
  initialDelay: number;
  maxDelay: number;
  backoffMultiplier: number;
}

/**
 * Default retry configuration
 */
const DEFAULT_RETRY_CONFIG: RetryConfig = {
  maxRetries: 3,
  initialDelay: 1000, // 1 second
  maxDelay: 8000, // 8 seconds
  backoffMultiplier: 2,
};

/**
 * PreferenceValidator class for handling preference validation and loading
 * Implements specific error categorization and retry logic with exponential backoff
 */
export class PreferenceValidator {
  private retryConfig: RetryConfig;

  constructor(retryConfig: Partial<RetryConfig> = {}) {
    this.retryConfig = { ...DEFAULT_RETRY_CONFIG, ...retryConfig };
  }

  /**
   * Validate preferences for a specific teacher ID
   * Requirements: 1.2, 5.1, 5.2
   */
  async validatePreferences(teacherId: string): Promise<ValidationResult> {
    try {
      // Validate teacher ID
      if (!teacherId || typeof teacherId !== 'string' || teacherId.trim().length === 0) {
        return {
          isValid: false,
          errors: ['Invalid teacher ID'],
          errorType: 'invalid',
        };
      }

      // Load preferences with retry logic
      const preferences = await this.loadPreferencesWithRetry(teacherId);
      
      // Validate preferences structure
      const validationResult = this.hasValidPreferences(preferences);
      
      return {
        isValid: validationResult,
        errors: validationResult ? [] : ['No valid preferences configured'],
        preferences: validationResult ? preferences : undefined,
        errorType: validationResult ? undefined : 'missing',
      };
    } catch (error) {
      const errorAnalysis = this.categorizeError(error as Error);
      return {
        isValid: false,
        errors: [errorAnalysis.userMessage],
        errorType: errorAnalysis.type,
      };
    }
  }

  /**
   * Load preferences with retry logic and exponential backoff
   * Requirements: 5.1, 5.2, 5.5
   */
  async loadPreferences(teacherId: string): Promise<GradeSection[]> {
    return this.loadPreferencesWithRetry(teacherId);
  }

  /**
   * Load preferences for current authenticated user
   * Requirements: 1.2, 5.1, 5.2
   */
  async loadCurrentUserPreferences(): Promise<PreferenceValidationState> {
    try {
      // Get current user
      const { user, error: userError } = await getCurrentUser();
      if (userError || !user) {
        return {
          state: 'error',
          preferences: [],
          errorMessage: 'Authentication required. Please log in again.',
          errorType: 'authentication',
          canRetry: false,
        };
      }

      // Load preferences with retry
      const preferences = await this.loadPreferencesWithRetry(user.id);
      
      // Determine state based on preferences
      if (preferences.length === 0) {
        return {
          state: 'empty',
          preferences: [],
          errorMessage: 'No grade levels configured. Please configure preferences in Settings first.',
          errorType: 'missing',
          canRetry: false,
        };
      }

      return {
        state: 'loaded',
        preferences,
        canRetry: false,
      };
    } catch (error) {
      const errorAnalysis = this.categorizeError(error as Error);
      return {
        state: 'error',
        preferences: [],
        errorMessage: errorAnalysis.userMessage,
        errorType: errorAnalysis.type,
        canRetry: errorAnalysis.canRetry,
      };
    }
  }

  /**
   * Check if preferences are valid (non-empty and properly structured)
   * Requirements: 1.2
   */
  hasValidPreferences(preferences: GradeSection[]): boolean {
    if (!Array.isArray(preferences) || preferences.length === 0) {
      return false;
    }

    // Check that each preference has valid structure
    return preferences.every(pref => 
      pref &&
      typeof pref.grade === 'string' &&
      pref.grade.trim().length > 0 &&
      Array.isArray(pref.sections) &&
      pref.sections.length > 0 &&
      pref.sections.every(section => typeof section === 'string' && section.trim().length > 0)
    );
  }

  /**
   * Load preferences with retry logic and exponential backoff
   * Private method that implements the actual retry mechanism
   */
  private async loadPreferencesWithRetry(teacherId: string): Promise<GradeSection[]> {
    let lastError: Error | null = null;

    for (let attempt = 0; attempt < this.retryConfig.maxRetries; attempt++) {
      try {
        console.log(`[PreferenceValidator] Loading preferences attempt ${attempt + 1}/${this.retryConfig.maxRetries} for teacher: ${teacherId}`);
        
        const { preferences, error } = await getPreferences(teacherId);
        
        if (error) {
          throw error;
        }

        // Return preferences or empty array if none configured
        return preferences?.grade_sections || [];
      } catch (error) {
        lastError = error as Error;
        const errorAnalysis = this.categorizeError(lastError);
        
        console.log(`[PreferenceValidator] Attempt ${attempt + 1} failed:`, errorAnalysis.userMessage);
        
        // Don't retry for non-network errors
        if (!errorAnalysis.canRetry || attempt === this.retryConfig.maxRetries - 1) {
          throw lastError;
        }

        // Calculate delay with exponential backoff
        const delay = Math.min(
          this.retryConfig.initialDelay * Math.pow(this.retryConfig.backoffMultiplier, attempt),
          this.retryConfig.maxDelay
        );
        
        console.log(`[PreferenceValidator] Waiting ${delay}ms before retry...`);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }

    throw lastError || new Error('Failed to load preferences after all retry attempts');
  }

  /**
   * Categorize error types for appropriate handling
   * Requirements: 5.1, 5.2
   */
  private categorizeError(error: Error): {
    type: PreferenceErrorType;
    userMessage: string;
    canRetry: boolean;
  } {
    const errorAnalysis = analyzeError(error);
    
    if (errorAnalysis.isAuthError) {
      return {
        type: 'authentication',
        userMessage: 'Authentication expired. Please log in again.',
        canRetry: false,
      };
    }
    
    if (errorAnalysis.isNetworkError) {
      return {
        type: 'network',
        userMessage: 'Failed to load preferences. Please check your internet connection and try again.',
        canRetry: true,
      };
    }
    
    if (errorAnalysis.isServerError) {
      return {
        type: 'server',
        userMessage: 'Server temporarily unavailable. Please try again in a few moments.',
        canRetry: true,
      };
    }

    // Check for specific preference-related errors
    const errorMessage = error.message.toLowerCase();
    
    if (errorMessage.includes('no preferences') || errorMessage.includes('pgrst116')) {
      return {
        type: 'missing',
        userMessage: 'No grade levels configured. Please configure preferences in Settings first.',
        canRetry: false,
      };
    }
    
    if (errorMessage.includes('invalid') || errorMessage.includes('malformed')) {
      return {
        type: 'invalid',
        userMessage: 'Invalid preference data. Please reconfigure your preferences in Settings.',
        canRetry: false,
      };
    }

    // Default to server error for unknown errors
    return {
      type: 'server',
      userMessage: errorAnalysis.userMessage || 'An unexpected error occurred. Please try again.',
      canRetry: true,
    };
  }

  /**
   * Get user-friendly error message for specific error types
   * Requirements: 1.2, 5.1
   */
  getErrorMessage(errorType: PreferenceErrorType, context?: string): string {
    const messages = {
      network: 'Failed to load preferences. Please check your internet connection and try again.',
      missing: 'No grade levels configured. Please configure preferences in Settings first.',
      invalid: 'Invalid preference configuration. Please update your preferences in Settings.',
      authentication: 'Authentication required. Please log in again.',
      server: 'Server temporarily unavailable. Please try again in a few moments.',
    };

    const baseMessage = messages[errorType];
    return context ? `${baseMessage} ${context}` : baseMessage;
  }

  /**
   * Check if an error type is retryable
   * Requirements: 5.1, 5.2
   */
  isRetryableError(errorType: PreferenceErrorType): boolean {
    return errorType === 'network' || errorType === 'server';
  }

  /**
   * Create a retry function for preference loading
   * Requirements: 5.1, 5.2
   */
  createRetryFunction(teacherId: string): () => Promise<GradeSection[]> {
    return () => this.loadPreferences(teacherId);
  }

  /**
   * Validate preference structure without loading from API
   * Useful for validating preferences before saving
   */
  validatePreferenceStructure(preferences: GradeSection[]): ValidationResult {
    const errors: string[] = [];

    if (!Array.isArray(preferences)) {
      errors.push('Preferences must be an array');
      return { isValid: false, errors, errorType: 'invalid' };
    }

    if (preferences.length === 0) {
      errors.push('At least one grade level must be configured');
      return { isValid: false, errors, errorType: 'missing' };
    }

    preferences.forEach((pref, index) => {
      if (!pref || typeof pref !== 'object') {
        errors.push(`Preference ${index + 1}: Invalid preference object`);
        return;
      }

      if (!pref.grade || typeof pref.grade !== 'string' || pref.grade.trim().length === 0) {
        errors.push(`Preference ${index + 1}: Grade level is required`);
      }

      if (!Array.isArray(pref.sections)) {
        errors.push(`Preference ${index + 1}: Sections must be an array`);
      } else if (pref.sections.length === 0) {
        errors.push(`Preference ${index + 1}: At least one section is required for grade ${pref.grade}`);
      } else {
        pref.sections.forEach((section, sectionIndex) => {
          if (!section || typeof section !== 'string' || section.trim().length === 0) {
            errors.push(`Preference ${index + 1}, Section ${sectionIndex + 1}: Section name is required`);
          }
        });
      }
    });

    return {
      isValid: errors.length === 0,
      errors,
      preferences: errors.length === 0 ? preferences : undefined,
      errorType: errors.length > 0 ? 'invalid' : undefined,
    };
  }
}

/**
 * Default instance of PreferenceValidator for convenience
 */
export const preferenceValidator = new PreferenceValidator();

/**
 * Convenience function for quick preference validation
 * Requirements: 1.2, 5.1
 */
export const validateTeacherPreferences = (teacherId: string): Promise<ValidationResult> => {
  return preferenceValidator.validatePreferences(teacherId);
};

/**
 * Convenience function for loading current user preferences
 * Requirements: 1.2, 5.1, 5.2
 */
export const loadCurrentUserPreferences = (): Promise<PreferenceValidationState> => {
  return preferenceValidator.loadCurrentUserPreferences();
};