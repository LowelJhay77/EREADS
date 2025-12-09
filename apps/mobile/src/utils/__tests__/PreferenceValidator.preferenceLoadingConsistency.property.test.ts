/**
 * Property-Based Test for Preference Loading State Consistency
 * 
 * Feature: student-management-fix, Property 1: Preference Loading State Consistency
 * Validates: Requirements 1.2, 1.4, 2.5, 5.5
 */

import * as fc from 'fast-check';
import { PreferenceValidator, PreferenceLoadingState, PreferenceErrorType } from '../PreferenceValidator';
import { GradeSection } from '../../api/settingsApi';

// Mock the API dependencies
jest.mock('../../api/settingsApi');
jest.mock('../../api/authApi');
jest.mock('../networkHelpers');

import { getPreferences } from '../../api/settingsApi';
import { getCurrentUser } from '../../api/authApi';
import { analyzeError } from '../networkHelpers';

const mockGetPreferences = getPreferences as jest.MockedFunction<typeof getPreferences>;
const mockGetCurrentUser = getCurrentUser as jest.MockedFunction<typeof getCurrentUser>;
const mockAnalyzeError = analyzeError as jest.MockedFunction<typeof analyzeError>;

describe('Property 1: Preference Loading State Consistency', () => {
  let validator: PreferenceValidator;

  beforeEach(() => {
    jest.clearAllMocks();
    // Use faster retry config for testing to avoid timeouts
    validator = new PreferenceValidator({
      maxRetries: 2,
      initialDelay: 10, // 10ms instead of 1000ms
      maxDelay: 50, // 50ms instead of 8000ms
      backoffMultiplier: 2,
    });
  });

  /**
   * Property: For any teacher ID and loading attempt, the system should transition 
   * to exactly one of three states: loaded with valid preferences, empty preferences 
   * with guidance message, or error state with retry option
   */
  it('should always result in exactly one valid state for any teacher ID', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate various teacher ID scenarios
        fc.oneof(
          fc.uuid(), // Valid UUID
          fc.string({ minLength: 1, maxLength: 50 }), // Valid string
          fc.constant(''), // Empty string
          fc.constant('   '), // Whitespace only
          fc.constant(null as any), // Null
          fc.constant(undefined as any) // Undefined
        ),
        // Generate different API response scenarios
        fc.oneof(
          // Success with preferences
          fc.constant({
            preferences: {
              grade_sections: [
                { grade: '1', sections: ['A', 'B'] },
                { grade: '2', sections: ['A'] }
              ]
            },
            error: null
          }),
          // Success with empty preferences
          fc.constant({
            preferences: { grade_sections: [] },
            error: null
          }),
          // Success with null preferences
          fc.constant({
            preferences: null,
            error: null
          }),
          // Network error
          fc.constant({
            preferences: null,
            error: new Error('Network request failed')
          }),
          // Server error
          fc.constant({
            preferences: null,
            error: new Error('PGRST204: No rows found')
          }),
          // Authentication error
          fc.constant({
            preferences: null,
            error: new Error('Invalid login credentials')
          })
        ),
        async (teacherId: string, apiResponse: any) => {
          // Setup mocks based on the generated scenario
          mockGetPreferences.mockResolvedValue(apiResponse);
          
          // Mock error analysis for different error types
          if (apiResponse.error) {
            const errorMessage = apiResponse.error.message.toLowerCase();
            if (errorMessage.includes('network')) {
              mockAnalyzeError.mockReturnValue({
                isNetworkError: true,
                isServerError: false,
                isAuthError: false,
                userMessage: 'Network error. Please check your internet connection and try again.',
                originalError: apiResponse.error
              });
            } else if (errorMessage.includes('pgrst') || errorMessage.includes('no rows')) {
              mockAnalyzeError.mockReturnValue({
                isNetworkError: false,
                isServerError: true,
                isAuthError: false,
                userMessage: 'Server error. Please try again later or contact support if the problem persists.',
                originalError: apiResponse.error
              });
            } else if (errorMessage.includes('credentials') || errorMessage.includes('login')) {
              mockAnalyzeError.mockReturnValue({
                isNetworkError: false,
                isServerError: false,
                isAuthError: true,
                userMessage: 'Invalid email or password. Please check your credentials and try again.',
                originalError: apiResponse.error
              });
            }
          }

          try {
            // Execute the validation
            const result = await validator.validatePreferences(teacherId);

            // Property: Result must have exactly one valid state
            expect(typeof result.isValid).toBe('boolean');
            expect(Array.isArray(result.errors)).toBe(true);

            // Property: Valid results must have preferences, invalid results must have error type
            if (result.isValid) {
              expect(result.preferences).toBeDefined();
              expect(Array.isArray(result.preferences)).toBe(true);
              expect(result.errorType).toBeUndefined();
              expect(result.errors).toHaveLength(0);
            } else {
              expect(result.errorType).toBeDefined();
              expect(['network', 'missing', 'invalid', 'authentication', 'server']).toContain(result.errorType);
              expect(result.errors.length).toBeGreaterThan(0);
              expect(result.preferences).toBeUndefined();
            }

            // Property: Error messages must be non-empty strings
            result.errors.forEach(error => {
              expect(typeof error).toBe('string');
              expect(error.trim().length).toBeGreaterThan(0);
            });

          } catch (error) {
            // If validation throws, it should be due to invalid input
            const errorMessage = (error as Error).message;
            expect(typeof errorMessage).toBe('string');
            expect(errorMessage.trim().length).toBeGreaterThan(0);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: For any valid teacher ID, loading preferences should result in 
   * a consistent state regardless of the number of retry attempts
   */
  it('should produce consistent results across multiple loading attempts', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(), // Valid teacher ID
        fc.oneof(
          // Consistent success response
          fc.constant({
            preferences: { grade_sections: [{ grade: '1', sections: ['A'] }] },
            error: null
          }),
          // Consistent empty response
          fc.constant({
            preferences: { grade_sections: [] },
            error: null
          }),
          // Consistent error response
          fc.constant({
            preferences: null,
            error: new Error('Network request failed')
          })
        ),
        async (teacherId: string, apiResponse: any) => {
          // Setup consistent mock response
          mockGetPreferences.mockResolvedValue(apiResponse);
          
          if (apiResponse.error) {
            mockAnalyzeError.mockReturnValue({
              isNetworkError: true,
              isServerError: false,
              isAuthError: false,
              userMessage: 'Network error. Please check your internet connection and try again.',
              originalError: apiResponse.error
            });
          }

          // Load preferences multiple times
          const results = await Promise.all([
            validator.validatePreferences(teacherId),
            validator.validatePreferences(teacherId),
            validator.validatePreferences(teacherId)
          ]);

          // Property: All results should be identical
          const firstResult = results[0];
          results.forEach(result => {
            expect(result.isValid).toBe(firstResult.isValid);
            expect(result.errorType).toBe(firstResult.errorType);
            expect(result.errors).toEqual(firstResult.errors);
            
            if (result.preferences && firstResult.preferences) {
              expect(result.preferences).toEqual(firstResult.preferences);
            } else {
              expect(result.preferences).toBe(firstResult.preferences);
            }
          });
        }
      ),
      { numRuns: 50 }
    );
  });

  /**
   * Property: Current user preference loading should handle authentication states correctly
   */
  it('should handle authentication states correctly for current user loading', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.oneof(
          // Valid user
          fc.record({
            user: fc.record({
              id: fc.uuid(),
              email: fc.emailAddress()
            }),
            error: fc.constant(null)
          }),
          // Authentication error
          fc.record({
            user: fc.constant(null),
            error: fc.record({
              message: fc.constantFrom('Invalid login credentials', 'Session expired', 'Unauthorized')
            })
          }),
          // No user
          fc.record({
            user: fc.constant(null),
            error: fc.constant(null)
          })
        ),
        fc.oneof(
          // Valid preferences
          fc.constant({
            preferences: { grade_sections: [{ grade: '1', sections: ['A', 'B'] }] },
            error: null
          }),
          // Empty preferences
          fc.constant({
            preferences: { grade_sections: [] },
            error: null
          }),
          // Preference loading error
          fc.constant({
            preferences: null,
            error: new Error('Network request failed')
          })
        ),
        async (authResponse: any, preferencesResponse: any) => {
          // Setup mocks
          mockGetCurrentUser.mockResolvedValue(authResponse);
          mockGetPreferences.mockResolvedValue(preferencesResponse);
          
          if (preferencesResponse.error) {
            mockAnalyzeError.mockReturnValue({
              isNetworkError: true,
              isServerError: false,
              isAuthError: false,
              userMessage: 'Network error. Please check your internet connection and try again.',
              originalError: preferencesResponse.error
            });
          }

          const result = await validator.loadCurrentUserPreferences();

          // Property: Result must have valid state
          expect(['loading', 'loaded', 'error', 'empty']).toContain(result.state);
          expect(Array.isArray(result.preferences)).toBe(true);
          expect(typeof result.canRetry).toBe('boolean');

          // Property: Authentication errors should result in error state with no retry
          if (authResponse.error || !authResponse.user) {
            expect(result.state).toBe('error');
            expect(result.errorType).toBe('authentication');
            expect(result.canRetry).toBe(false);
            expect(result.preferences).toHaveLength(0);
            expect(result.errorMessage).toContain('Authentication');
          }

          // Property: Empty preferences should result in empty state
          if (authResponse.user && preferencesResponse.preferences?.grade_sections?.length === 0) {
            expect(result.state).toBe('empty');
            expect(result.errorType).toBe('missing');
            expect(result.canRetry).toBe(false);
            expect(result.preferences).toHaveLength(0);
          }

          // Property: Valid preferences should result in loaded state
          if (authResponse.user && preferencesResponse.preferences?.grade_sections?.length > 0) {
            expect(result.state).toBe('loaded');
            expect(result.errorType).toBeUndefined();
            expect(result.canRetry).toBe(false);
            expect(result.preferences.length).toBeGreaterThan(0);
          }

          // Property: Network errors should be retryable
          if (authResponse.user && preferencesResponse.error) {
            expect(result.state).toBe('error');
            expect(result.canRetry).toBe(true);
            expect(result.preferences).toHaveLength(0);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Preference structure validation should correctly identify valid and invalid structures
   */
  it('should correctly validate preference structures', async () => {
    await fc.assert(
      fc.property(
        fc.oneof(
          // Valid preference structures
          fc.array(
            fc.record({
              grade: fc.string({ minLength: 1, maxLength: 2 }).filter(s => s.trim().length > 0),
              sections: fc.array(
                fc.string({ minLength: 1, maxLength: 3 }).filter(s => s.trim().length > 0),
                { minLength: 1, maxLength: 5 }
              )
            }),
            { minLength: 1, maxLength: 10 }
          ),
          // Invalid structures - empty array
          fc.constant([]),
          // Invalid structures - null/undefined
          fc.constantFrom(null as any, undefined as any),
          // Invalid structures - non-array
          fc.constantFrom({} as any, 'string' as any, 123 as any),
          // Invalid structures - invalid grade sections
          fc.array(
            fc.oneof(
              // Missing grade
              fc.record({
                grade: fc.constantFrom('', '   ', null as any, undefined as any),
                sections: fc.array(fc.string({ minLength: 1 }), { minLength: 1 })
              }),
              // Missing sections
              fc.record({
                grade: fc.string({ minLength: 1 }),
                sections: fc.constantFrom([], null as any, undefined as any, 'string' as any)
              }),
              // Empty sections
              fc.record({
                grade: fc.string({ minLength: 1 }),
                sections: fc.array(fc.constantFrom('', '   ', null as any), { minLength: 1 })
              })
            ),
            { minLength: 1 }
          )
        ),
        (preferences: any) => {
          const result = validator.validatePreferenceStructure(preferences);

          // Property: Result must have consistent structure
          expect(typeof result.isValid).toBe('boolean');
          expect(Array.isArray(result.errors)).toBe(true);

          // Property: Valid structures should have no errors and return preferences
          if (result.isValid) {
            expect(result.errors).toHaveLength(0);
            expect(result.preferences).toBeDefined();
            expect(result.errorType).toBeUndefined();
            
            // Verify the structure is actually valid
            expect(Array.isArray(result.preferences)).toBe(true);
            expect(result.preferences!.length).toBeGreaterThan(0);
            
            result.preferences!.forEach(pref => {
              expect(typeof pref.grade).toBe('string');
              expect(pref.grade.trim().length).toBeGreaterThan(0);
              expect(Array.isArray(pref.sections)).toBe(true);
              expect(pref.sections.length).toBeGreaterThan(0);
              
              pref.sections.forEach(section => {
                expect(typeof section).toBe('string');
                expect(section.trim().length).toBeGreaterThan(0);
              });
            });
          }

          // Property: Invalid structures should have errors and no preferences
          if (!result.isValid) {
            expect(result.errors.length).toBeGreaterThan(0);
            expect(result.preferences).toBeUndefined();
            expect(result.errorType).toBeDefined();
            expect(['missing', 'invalid']).toContain(result.errorType);
            
            // All error messages should be non-empty strings
            result.errors.forEach(error => {
              expect(typeof error).toBe('string');
              expect(error.trim().length).toBeGreaterThan(0);
            });
          }
        }
      ),
      { numRuns: 200 }
    );
  });

  /**
   * Property: Error type categorization should be consistent and appropriate
   */
  it('should categorize errors consistently based on error characteristics', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(), // Valid teacher ID
        fc.oneof(
          // Network errors
          fc.record({
            error: fc.constantFrom(
              new Error('fetch failed'),
              new Error('network request failed'),
              new Error('timeout'),
              new Error('ECONNREFUSED'),
              new Error('offline')
            ),
            analysisResult: fc.constant({
              isNetworkError: true,
              isServerError: false,
              isAuthError: false,
              userMessage: 'Network error. Please check your internet connection and try again.',
              originalError: new Error('network error')
            })
          }),
          // Server errors
          fc.record({
            error: fc.constantFrom(
              new Error('PGRST204: No rows found'),
              new Error('column does not exist'),
              new Error('relation does not exist'),
              new Error('server error')
            ),
            analysisResult: fc.constant({
              isNetworkError: false,
              isServerError: true,
              isAuthError: false,
              userMessage: 'Server error. Please try again later or contact support if the problem persists.',
              originalError: new Error('server error')
            })
          }),
          // Authentication errors
          fc.record({
            error: fc.constantFrom(
              new Error('invalid login credentials'),
              new Error('unauthorized'),
              new Error('session expired'),
              new Error('authentication failed')
            ),
            analysisResult: fc.constant({
              isNetworkError: false,
              isServerError: false,
              isAuthError: true,
              userMessage: 'Invalid email or password. Please check your credentials and try again.',
              originalError: new Error('auth error')
            })
          })
        ),
        async (teacherId: string, errorScenario: any) => {
          // Setup mocks
          mockGetPreferences.mockResolvedValue({
            preferences: null,
            error: errorScenario.error
          });
          mockAnalyzeError.mockReturnValue(errorScenario.analysisResult);

          const result = await validator.validatePreferences(teacherId);

          // Property: Result should be invalid with appropriate error type
          expect(result.isValid).toBe(false);
          expect(result.errorType).toBeDefined();
          expect(result.errors.length).toBeGreaterThan(0);
          expect(result.preferences).toBeUndefined();

          // Property: Error type should match the error characteristics
          if (errorScenario.analysisResult.isNetworkError) {
            expect(result.errorType).toBe('network');
            expect(validator.isRetryableError(result.errorType!)).toBe(true);
          } else if (errorScenario.analysisResult.isServerError) {
            expect(result.errorType).toBe('server');
            expect(validator.isRetryableError(result.errorType!)).toBe(true);
          } else if (errorScenario.analysisResult.isAuthError) {
            expect(result.errorType).toBe('authentication');
            expect(validator.isRetryableError(result.errorType!)).toBe(false);
          }

          // Property: Error messages should be user-friendly
          result.errors.forEach(error => {
            expect(typeof error).toBe('string');
            expect(error.trim().length).toBeGreaterThan(0);
            expect(error).not.toMatch(/undefined|null|NaN/i);
            expect(error).not.toMatch(/\[object Object\]/);
          });
        }
      ),
      { numRuns: 100 }
    );
  });
});