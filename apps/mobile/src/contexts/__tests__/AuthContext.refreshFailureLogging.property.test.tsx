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
  },
}));

/**
 * Feature: session-persistence, Property 23: Failed refresh logs error type and message
 * Validates: Requirements 8.4
 */
describe('Property 23: Failed refresh logs error type and message', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    // Mock console.error to capture logs
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('logs error type and message on refresh failure', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 5 }),
        fc.oneof(
          fc.constant('NetworkError'),
          fc.constant('InvalidTokenError'),
          fc.constant('TimeoutError'),
          fc.constant('UnknownError')
        ),
        async (errorMessage, errorType) => {
          const { sessionManager } = require('../../utils/sessionManager');
          
          const mockSession = {
            expires_at: Math.floor(Date.now() / 1000) + 600, // 10 minutes from now
            access_token: 'test-token',
            refresh_token: 'refresh-token',
            user: { id: 'test-user-id', email: 'test@example.com' },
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

          // Mock refresh failure with specific error type
          const refreshError = new Error(errorMessage);
          refreshError.name = errorType;
          sessionManager.refreshSession.mockRejectedValue(refreshError);

          const wrapper = ({ children }) => React.createElement(AuthProvider, null, children);
          const { result } = renderHook(() => useAuth(), { wrapper });

          await waitFor(() => expect(result.current.isInitialized).toBe(true));

          // Trigger INITIAL_SESSION to start the timer
          act(() => {
            callback('INITIAL_SESSION', mockSession);
          });

          // Fast-forward to trigger refresh
          act(() => {
            jest.advanceTimersByTime(6 * 60 * 1000); // 6 minutes (past the 5-minute buffer)
          });

          // Wait for the refresh failure to be processed
          await waitFor(() => {
            expect(sessionManager.refreshSession).toHaveBeenCalled();
          }, { timeout: 1000 });

          // Verify error type and message are logged
          await waitFor(() => {
            expect(console.error).toHaveBeenCalledWith(
              expect.stringContaining('Refresh failure:'),
              expect.objectContaining({
                name: errorType,
                message: errorMessage
              }),
              expect.any(String) // timestamp
            );
          }, { timeout: 1000 });

          // Verify session is cleared
          expect(result.current.session).toBeNull();
          expect(result.current.user).toBeNull();
          expect(result.current.error).toBe(refreshError);
        }
      ),
      { numRuns: 10 }
    );
  });
});