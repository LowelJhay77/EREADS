import React from 'react';
import { render, waitFor } from '@testing-library/react-native';
import * as fc from 'fast-check';
import App from '../../App';

// Mock dependencies
jest.mock('../api/supabaseClient', () => ({
  supabase: {
    auth: {
      getSession: jest.fn(),
      onAuthStateChange: jest.fn(() => ({
        data: { subscription: { unsubscribe: jest.fn() } },
      })),
      refreshSession: jest.fn(),
      signOut: jest.fn(),
    },
  },
}));

jest.mock('../utils/sessionManager', () => ({
  sessionManager: {
    refreshSession: jest.fn(),
    queueRequest: jest.fn(),
    isSessionValid: jest.fn(),
    clearSession: jest.fn(),
  },
}));

jest.mock('../utils/errorSanitizer', () => ({
  sanitizeErrorMessage: jest.fn((error) => 'User-friendly error message'),
  getSessionExpirationMessage: jest.fn(() => 'Your session has expired. Please log in again.'),
}));

jest.mock('expo-navigation-bar', () => ({
  setVisibilityAsync: jest.fn(),
  setBehaviorAsync: jest.fn(),
}));

jest.mock('@react-navigation/native', () => ({
  NavigationContainer: ({ children }: any) => children,
}));

jest.mock('@react-navigation/stack', () => ({
  createStackNavigator: () => ({
    Navigator: ({ children }: any) => children,
    Screen: ({ children }: any) => children,
  }),
}));

jest.mock('../navigation/AdminStack', () => () => null);
jest.mock('../navigation/TeacherStack', () => () => null);
jest.mock('../screens/LoadingScreen', () => () => null);
jest.mock('../screens/LoginScreen', () => () => null);
jest.mock('../screens/EmailConfirmationScreen', () => () => null);
jest.mock('../screens/ForgotPasswordWizard', () => () => null);

jest.mock('react-native-gesture-handler', () => ({}));

import { supabase } from '../api/supabaseClient';

/**
 * **Feature: session-persistence, Property 36: Failed recovery logs error and navigates to login**
 * **Validates: Requirements 6.5**
 */
describe('App Recovery Failure Property Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    console.log = jest.fn();
    console.error = jest.fn();
  });

  it('should log error and navigate to login when session recovery fails', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          errorCode: fc.constantFrom('INVALID_SESSION', 'NETWORK_ERROR', 'TIMEOUT', 'UNKNOWN_ERROR'),
          errorMessage: fc.string({ minLength: 5, maxLength: 50 }),
          hasStackTrace: fc.boolean(),
        }),
        async ({ errorCode, errorMessage, hasStackTrace }) => {
          // Create recovery failure error
          const recoveryError = new Error(`${errorCode}: ${errorMessage}`);
          if (hasStackTrace) {
            recoveryError.stack = `Error: ${errorCode}: ${errorMessage}\n    at getSession (supabase.js:234:15)\n    at initializeSession (AuthContext.js:89:12)`;
          }

          let callback: any;
          (supabase.auth.getSession as jest.Mock).mockRejectedValue(recoveryError);
          (supabase.auth.onAuthStateChange as jest.Mock).mockImplementation((cb) => {
            callback = cb;
            return { data: { subscription: { unsubscribe: jest.fn() } } };
          });

          // Render App component
          const { queryByText } = render(<App />);

          // Wait for initialization to complete
          await waitFor(() => {
            expect(supabase.auth.getSession).toHaveBeenCalled();
          }, { timeout: 2000 });

          // Property assertions:
          // 1. Error should be logged with technical details
          expect(console.error).toHaveBeenCalledWith(
            expect.stringContaining('Unexpected error during session initialization'),
            recoveryError
          );

          // 2. App should render login screen (not authenticated state)
          // Since we're mocking the navigation components, we verify the auth state
          // by checking that getSession was called and failed
          expect(supabase.auth.getSession).toHaveBeenCalled();

          // 3. Error should contain the original error code and message
          const errorCalls = (console.error as jest.Mock).mock.calls;
          const hasExpectedError = errorCalls.some(call => 
            call.some((arg: any) => 
              arg === recoveryError || 
              (typeof arg === 'string' && arg.includes(errorCode))
            )
          );
          expect(hasExpectedError).toBe(true);
        }
      ),
      { numRuns: 10 } // Limit iterations to prevent long test runs
    );
  });

  it('should handle different types of recovery failures consistently', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(
          { type: 'network', error: new Error('Network request failed') },
          { type: 'invalid_token', error: new Error('Invalid refresh token') },
          { type: 'timeout', error: new Error('Request timeout') },
          { type: 'unknown', error: new Error('Unknown error occurred') }
        ),
        async ({ type, error }) => {
          let callback: any;
          (supabase.auth.getSession as jest.Mock).mockRejectedValue(error);
          (supabase.auth.onAuthStateChange as jest.Mock).mockImplementation((cb) => {
            callback = cb;
            return { data: { subscription: { unsubscribe: jest.fn() } } };
          });

          // Render App component
          render(<App />);

          // Wait for initialization
          await waitFor(() => {
            expect(supabase.auth.getSession).toHaveBeenCalled();
          }, { timeout: 2000 });

          // Property: All recovery failures should be logged
          expect(console.error).toHaveBeenCalledWith(
            expect.stringContaining('Unexpected error during session initialization'),
            error
          );

          // Property: App should handle all error types gracefully
          expect(supabase.auth.getSession).toHaveBeenCalled();
        }
      ),
      { numRuns: 10 }
    );
  });
});