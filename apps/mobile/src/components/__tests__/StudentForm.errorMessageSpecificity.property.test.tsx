/**
 * Property-based test for StudentForm error message specificity
 * **Feature: student-management-fix, Property 2: Error Message Specificity**
 * **Validates: Requirements 1.1, 1.2, 1.5**
 * 
 * Tests that for any error condition (network failure, missing preferences, validation error),
 * the system displays a specific, actionable error message that guides the user toward resolution.
 */

import React from 'react';
import { render, waitFor } from '@testing-library/react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import fc from 'fast-check';
import StudentForm from '../StudentForm';
import { PreferenceErrorType } from '../../utils/PreferenceValidator';

// Mock the PreferenceValidator
jest.mock('../../utils/PreferenceValidator', () => ({
  preferenceValidator: {
    loadCurrentUserPreferences: jest.fn(),
  },
  PreferenceValidator: jest.fn(),
}));

// Mock navigation dependencies
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({
    navigate: jest.fn(),
    replace: jest.fn(),
  }),
}));

// Mock the navigation stack
const Stack = createStackNavigator();
const MockNavigationWrapper = ({ children }: { children: React.ReactNode }) => (
  <NavigationContainer>
    <Stack.Navigator>
      <Stack.Screen name="Test" component={() => <>{children}</>} />
    </Stack.Navigator>
  </NavigationContainer>
);

describe('StudentForm Error Message Specificity Property Tests', () => {
  const mockOnSubmit = jest.fn();
  const mockOnNavigateToSettings = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  /**
   * Property 2: Error Message Specificity
   * For any error condition, the system should display a specific, actionable error message
   */
  it('should display specific error messages for all error types', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate different error types and scenarios
        fc.record({
          errorType: fc.constantFrom<PreferenceErrorType>('network', 'missing', 'invalid', 'authentication', 'server'),
          errorMessage: fc.string({ minLength: 10, maxLength: 100 }),
          canRetry: fc.boolean(),
          hasPreferences: fc.boolean(),
        }),
        async ({ errorType, errorMessage, canRetry, hasPreferences }) => {
          // Setup mock based on error type
          const mockPreferenceValidator = preferenceValidator as jest.Mocked<typeof preferenceValidator>;
          
          if (errorType === 'missing' || errorType === 'invalid') {
            mockPreferenceValidator.loadCurrentUserPreferences.mockResolvedValue({
              state: 'empty',
              preferences: [],
              errorMessage: getExpectedErrorMessage(errorType),
              errorType,
              canRetry: false,
            });
          } else {
            mockPreferenceValidator.loadCurrentUserPreferences.mockResolvedValue({
              state: 'error',
              preferences: [],
              errorMessage: getExpectedErrorMessage(errorType),
              errorType,
              canRetry,
            });
          }

          const { getByText, queryByText } = render(
            <MockNavigationWrapper>
              <StudentForm
                onSubmit={mockOnSubmit}
                onNavigateToSettings={mockOnNavigateToSettings}
              />
            </MockNavigationWrapper>
          );

          // Wait for preferences to load
          await waitFor(() => {
            const expectedMessage = getExpectedErrorMessage(errorType);
            
            // Verify specific error message is displayed
            expect(getByText(new RegExp(expectedMessage.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'))).toBeTruthy();
          });

          // Verify actionable guidance is provided
          const expectedMessage = getExpectedErrorMessage(errorType);
          
          // Check that message is specific (not generic)
          expect(expectedMessage).not.toMatch(/server error/i);
          expect(expectedMessage).not.toMatch(/something went wrong/i);
          expect(expectedMessage).not.toMatch(/error occurred/i);
          
          // Check that message is actionable (provides guidance)
          const hasActionableGuidance = 
            expectedMessage.includes('Settings') ||
            expectedMessage.includes('try again') ||
            expectedMessage.includes('log in') ||
            expectedMessage.includes('internet connection') ||
            expectedMessage.includes('configure');
          
          expect(hasActionableGuidance).toBe(true);

          // Verify appropriate action buttons are present
          if (canRetry && (errorType === 'network' || errorType === 'server')) {
            await waitFor(() => {
              expect(queryByText(/retry/i)).toBeTruthy();
            });
          }

          if (errorType === 'missing' || errorType === 'invalid' || errorType === 'network' || errorType === 'server') {
            await waitFor(() => {
              expect(queryByText(/settings/i)).toBeTruthy();
            });
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Network Error Recovery Guidance
   * Network errors should provide specific retry and connectivity guidance
   */
  it('should provide specific network error recovery guidance', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          retryCount: fc.integer({ min: 0, max: 5 }),
          isConnected: fc.boolean(),
        }),
        async ({ retryCount, isConnected }) => {
          const mockPreferenceValidator = preferenceValidator as jest.Mocked<typeof preferenceValidator>;
          
          mockPreferenceValidator.loadCurrentUserPreferences.mockResolvedValue({
            state: 'error',
            preferences: [],
            errorMessage: 'Failed to load preferences. Please check your internet connection and try again.',
            errorType: 'network',
            canRetry: true,
          });

          const { getByText, queryByText } = render(
            <MockNavigationWrapper>
              <StudentForm
                onSubmit={mockOnSubmit}
                onNavigateToSettings={mockOnNavigateToSettings}
              />
            </MockNavigationWrapper>
          );

          await waitFor(() => {
            // Verify network-specific error message
            expect(getByText(/internet connection/i)).toBeTruthy();
            expect(getByText(/try again/i)).toBeTruthy();
            
            // Verify retry button is available
            expect(queryByText(/retry/i)).toBeTruthy();
            
            // Verify Settings navigation is available as fallback
            expect(queryByText(/settings/i)).toBeTruthy();
          });
        }
      ),
      { numRuns: 50 }
    );
  });

  /**
   * Property: Authentication Error Guidance
   * Authentication errors should provide specific login guidance
   */
  it('should provide specific authentication error guidance', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constant(null), // No additional parameters needed
        async () => {
          const mockPreferenceValidator = preferenceValidator as jest.Mocked<typeof preferenceValidator>;
          
          mockPreferenceValidator.loadCurrentUserPreferences.mockResolvedValue({
            state: 'error',
            preferences: [],
            errorMessage: 'Authentication required. Please log in again.',
            errorType: 'authentication',
            canRetry: false,
          });

          const { getByText, queryByText } = render(
            <MockNavigationWrapper>
              <StudentForm
                onSubmit={mockOnSubmit}
                onNavigateToSettings={mockOnNavigateToSettings}
              />
            </MockNavigationWrapper>
          );

          await waitFor(() => {
            // Verify authentication-specific error message
            expect(getByText(/authentication/i)).toBeTruthy();
            expect(getByText(/log in/i)).toBeTruthy();
            
            // Verify no retry button for auth errors
            expect(queryByText(/retry/i)).toBeFalsy();
            
            // Settings navigation should still be available
            expect(queryByText(/settings/i)).toBeTruthy();
          });
        }
      ),
      { numRuns: 20 }
    );
  });

  /**
   * Property: Missing Preferences Guidance
   * Missing preferences should provide specific configuration guidance
   */
  it('should provide specific missing preferences guidance', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constant(null), // No additional parameters needed
        async () => {
          const mockPreferenceValidator = preferenceValidator as jest.Mocked<typeof preferenceValidator>;
          
          mockPreferenceValidator.loadCurrentUserPreferences.mockResolvedValue({
            state: 'empty',
            preferences: [],
            errorMessage: 'No grade levels configured. Please configure preferences in Settings first.',
            errorType: 'missing',
            canRetry: false,
          });

          const { getByText, queryByText } = render(
            <MockNavigationWrapper>
              <StudentForm
                onSubmit={mockOnSubmit}
                onNavigateToSettings={mockOnNavigateToSettings}
              />
            </MockNavigationWrapper>
          );

          await waitFor(() => {
            // Verify missing preferences specific message
            expect(getByText(/no grade levels configured/i)).toBeTruthy();
            expect(getByText(/configure preferences/i)).toBeTruthy();
            expect(getByText(/settings/i)).toBeTruthy();
            
            // Verify no retry button for missing preferences
            expect(queryByText(/retry/i)).toBeFalsy();
            
            // Verify Settings navigation button
            expect(queryByText(/configure preferences/i)).toBeTruthy();
          });
        }
      ),
      { numRuns: 20 }
    );
  });
});

/**
 * Helper function to get expected error messages for different error types
 */
function getExpectedErrorMessage(errorType: PreferenceErrorType): string {
  const messages = {
    network: 'Failed to load preferences. Please check your internet connection and try again.',
    missing: 'No grade levels configured. Please configure preferences in Settings first.',
    invalid: 'Invalid preference configuration. Please update your preferences in Settings.',
    authentication: 'Authentication required. Please log in again.',
    server: 'Server temporarily unavailable. Please try again in a few moments.',
  };
  
  return messages[errorType];
}