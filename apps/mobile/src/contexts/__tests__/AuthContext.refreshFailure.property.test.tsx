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
 * Feature: session-persistence, Property 21: Refresh failure logs error and navigates to login
 * Validates: Requirements 2.3
 */
describe('Property 21: Refresh failure logs error and navigates to login', () => {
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

  it('logs error and clears session on refresh failure', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 5 }),
        async (errorMessage) => {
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

          // Mock refresh failure
          const refreshError = new Error(errorMessage);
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
            expect(console.error).toHaveBeenCalledWith(
              expect.stringContaining('Automatic token refresh failed'),
              refreshError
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