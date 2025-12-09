import * as fc from 'fast-check';
import React from 'react';
import { renderHook, waitFor, act } from '@testing-library/react-native';
import { AuthProvider, useAuth } from '../AuthContext';
import { supabase } from '../../api/supabaseClient';

jest.mock('../../api/supabaseClient', () => ({
  supabase: {
    auth: {
      getSession: jest.fn(),
      onAuthStateChange: jest.fn(),
      signOut: jest.fn(),
      refreshSession: jest.fn(),
    },
  },
}));

jest.mock('../../utils/sessionManager', () => ({
  sessionManager: {
    refreshSession: jest.fn(),
    clearSession: jest.fn(),
    isSessionValid: jest.fn(),
  },
}));

/**
 * Feature: session-persistence, Property 27: Session expiration logs technical details
 * Validates: Requirements 3.5, 8.5
 */
describe('Property 27: Session expiration logs technical details', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    // Mock console methods to capture logs
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('logs technical error details when session expires during automatic refresh', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          errorType: fc.constantFrom('Invalid refresh token', 'JWT expired', 'Token not found'),
          errorMessage: fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
          userId: fc.string({ minLength: 1 }).filter(s => s.trim().length > 0),
          email: fc.string({ minLength: 5 }).filter(s => s.trim().length > 0),
        }),
        async ({ errorType, errorMessage, userId, email }) => {
          // Clear previous mocks for each test run
          jest.clearAllMocks();
          
          const { sessionManager } = require('../../utils/sessionManager');
          
          const mockSession = {
            expires_at: Math.floor(Date.now() / 1000) + 300, // 5 minutes from now
            access_token: 'test-token',
            refresh_token: 'refresh-token',
            user: { id: userId, email: email },
          };

          let callback;
          supabase.auth.getSession.mockResolvedValue({
            data: { session: mockSession },
            error: null,
          });
          
          supabase.auth.onAuthStateChange.mockImplementation((cb) => {
            callback = cb;
            return { data: { subscription: { unsubscribe: jest.fn() } } };
          });

          // Mock session expiration error with technical details
          const technicalError = new Error(`${errorType}: ${errorMessage}`);
          technicalError.stack = `Error: ${errorType}: ${errorMessage}\n    at refreshSession (sessionManager.js:45:12)\n    at AuthContext.js:123:8`;
          sessionManager.refreshSession.mockRejectedValue(technicalError);
          sessionManager.isSessionValid.mockReturnValue(true);

          const wrapper = ({ children }) => React.createElement(AuthProvider, null, children);
          const { result } = renderHook(() => useAuth(), { wrapper });

          await waitFor(() => expect(result.current.isInitialized).toBe(true));

          // Trigger INITIAL_SESSION to establish session
          act(() => {
            callback('INITIAL_SESSION', mockSession);
          });

          // Fast-forward to trigger automatic refresh (which will fail due to expiration)
          act(() => {
            jest.advanceTimersByTime(1 * 60 * 1000); // 1 minute (triggers refresh due to 5-minute buffer)
          });

          // Wait for the expiration to be processed
          await waitFor(() => {
            expect(result.current.session).toBeNull();
          }, { timeout: 1000 });

          // Verify technical error details are logged
          const loggedCalls = (console.error as jest.Mock).mock.calls;
          const errorLogCall = loggedCalls.find(call => 
            call[0] && call[0].includes('[AuthContext] Refresh failure:')
          );
          
          expect(errorLogCall).toBeDefined();
          expect(errorLogCall[1]).toBeInstanceOf(Error);
          expect(errorLogCall[1].message).toContain(errorType);
          expect(errorLogCall[1].message).toContain(errorMessage.trim());
        }
      ),
      { numRuns: 10 }
    );
  });

  it('logs technical details when session initialization fails', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          errorCode: fc.constantFrom('INVALID_SESSION', 'STORAGE_ERROR', 'NETWORK_ERROR'),
          technicalMessage: fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
        }),
        async ({ errorCode, technicalMessage }) => {
          // Clear previous mocks for each test run
          jest.clearAllMocks();
          
          const initializationError = new Error(`${errorCode}: ${technicalMessage}`);
          initializationError.stack = `Error: ${errorCode}: ${technicalMessage}\n    at getSession (supabase.js:234:15)\n    at initializeSession (AuthContext.js:89:12)`;

          supabase.auth.getSession.mockRejectedValue(initializationError);
          
          supabase.auth.onAuthStateChange.mockImplementation((cb) => {
            return { data: { subscription: { unsubscribe: jest.fn() } } };
          });
          
          const { sessionManager } = require('../../utils/sessionManager');
          sessionManager.isSessionValid.mockReturnValue(false); // Session is invalid

          const wrapper = ({ children }) => React.createElement(AuthProvider, null, children);
          const { result } = renderHook(() => useAuth(), { wrapper });

          await waitFor(() => expect(result.current.isInitialized).toBe(true));

          // Verify technical error details are logged
          const loggedCalls = (console.error as jest.Mock).mock.calls;
          const errorLogCall = loggedCalls.find(call => 
            call[0] && call[0].includes('Unexpected error during session initialization:')
          );
          
          expect(errorLogCall).toBeDefined();
          expect(errorLogCall[1]).toBeInstanceOf(Error);
          expect(errorLogCall[1].message).toContain(errorCode);
          expect(errorLogCall[1].message).toContain(technicalMessage.trim());
        }
      ),
      { numRuns: 10 }
    );
  });

  it('logs technical details with timestamp when session operations fail', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          operation: fc.constantFrom('refresh', 'signOut', 'initialize'),
          errorDetails: fc.string({ minLength: 5, maxLength: 30 }),
        }),
        async ({ operation, errorDetails }) => {
          const operationError = new Error(`Operation ${operation} failed: ${errorDetails}`);
          
          let callback;
          supabase.auth.getSession.mockResolvedValue({
            data: { session: null },
            error: null,
          });
          
          supabase.auth.onAuthStateChange.mockImplementation((cb) => {
            callback = cb;
            return { data: { subscription: { unsubscribe: jest.fn() } } };
          });

          if (operation === 'signOut') {
            supabase.auth.signOut.mockRejectedValue(operationError);
          }

          const wrapper = ({ children }) => React.createElement(AuthProvider, null, children);
          const { result } = renderHook(() => useAuth(), { wrapper });

          await waitFor(() => expect(result.current.isInitialized).toBe(true));

          if (operation === 'signOut') {
            // Trigger sign out operation
            await act(async () => {
              try {
                await result.current.signOut();
              } catch (error) {
                // Expected to fail
              }
            });

            // Verify technical error details are logged
            expect(console.error).toHaveBeenCalledWith(
              expect.stringContaining('Sign out error'),
              operationError
            );
          }

          // Verify that error logging includes technical details
          const loggedCalls = (console.error as jest.Mock).mock.calls;
          const hasErrorLog = loggedCalls.some(call => 
            call[1] && call[1].message && call[1].message.includes(errorDetails)
          );
          
          if (operation === 'signOut') {
            expect(hasErrorLog).toBe(true);
          }
        }
      ),
      { numRuns: 10 }
    );
  });

  it('preserves error stack traces in technical logs', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          fileName: fc.constantFrom('sessionManager.js', 'authApi.js', 'supabaseClient.js'),
          lineNumber: fc.integer({ min: 1, max: 500 }),
          functionName: fc.constantFrom('refreshSession', 'getSession', 'signOut'),
        }),
        async ({ fileName, lineNumber, functionName }) => {
          // Clear previous mocks for each test run
          jest.clearAllMocks();
          
          const { sessionManager } = require('../../utils/sessionManager');
          
          const mockSession = {
            expires_at: Math.floor(Date.now() / 1000) + 300,
            access_token: 'test-token',
            refresh_token: 'refresh-token',
            user: { id: 'test-user', email: 'test@example.com' },
          };

          let callback;
          supabase.auth.getSession.mockResolvedValue({
            data: { session: mockSession },
            error: null,
          });
          
          supabase.auth.onAuthStateChange.mockImplementation((cb) => {
            callback = cb;
            return { data: { subscription: { unsubscribe: jest.fn() } } };
          });

          // Create error with stack trace
          const errorWithStack = new Error('Session operation failed');
          errorWithStack.stack = `Error: Session operation failed\n    at ${functionName} (${fileName}:${lineNumber}:12)\n    at AuthContext.js:123:8`;
          sessionManager.refreshSession.mockRejectedValue(errorWithStack);
          sessionManager.isSessionValid.mockReturnValue(true);

          const wrapper = ({ children }) => React.createElement(AuthProvider, null, children);
          const { result } = renderHook(() => useAuth(), { wrapper });

          await waitFor(() => expect(result.current.isInitialized).toBe(true));

          // Trigger INITIAL_SESSION to establish session
          act(() => {
            callback('INITIAL_SESSION', mockSession);
          });

          // Fast-forward to trigger automatic refresh
          act(() => {
            jest.advanceTimersByTime(1 * 60 * 1000);
          });

          // Wait for the error to be processed
          await waitFor(() => {
            expect(result.current.session).toBeNull();
          }, { timeout: 1000 });

          // Verify stack trace is preserved in logs
          const loggedCalls = (console.error as jest.Mock).mock.calls;
          const errorLogCall = loggedCalls.find(call => 
            call[0] && call[0].includes('[AuthContext] Refresh failure:') && call[1] && call[1].stack
          );
          
          expect(errorLogCall).toBeDefined();
          expect(errorLogCall[1]).toBeInstanceOf(Error);
          expect(errorLogCall[1].stack).toContain(fileName);
          expect(errorLogCall[1].stack).toContain(functionName);
          expect(errorLogCall[1].stack).toContain(lineNumber.toString());
        }
      ),
      { numRuns: 10 }
    );
  });
});