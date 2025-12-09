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
 * Feature: session-persistence, Property 22: Successful refresh is logged with timestamp
 * Validates: Requirements 8.3
 */
describe('Property 22: Successful refresh is logged with timestamp', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    // Mock console.log to capture logs
    jest.spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('logs successful refresh with timestamp', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 10 }),
        async (accessToken) => {
          const { sessionManager } = require('../../utils/sessionManager');
          
          const mockSession = {
            expires_at: Math.floor(Date.now() / 1000) + 600, // 10 minutes from now
            access_token: accessToken,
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

          // Mock successful refresh
          sessionManager.refreshSession.mockResolvedValue(mockSession);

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

          // Wait for the refresh to be processed
          await waitFor(() => {
            expect(sessionManager.refreshSession).toHaveBeenCalled();
          }, { timeout: 1000 });

          // Verify successful refresh is logged with timestamp
          await waitFor(() => {
            expect(console.log).toHaveBeenCalledWith(
              expect.stringContaining('Token refreshed successfully'),
              expect.any(String) // timestamp
            );
          }, { timeout: 1000 });

          // Verify session is updated
          expect(result.current.session).toBeTruthy();
          expect(result.current.user).toBeTruthy();
          expect(result.current.error).toBeNull();
        }
      ),
      { numRuns: 10 }
    );
  });
});