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
 * Feature: session-persistence, Property 25: Session expiration navigates to login
 * Validates: Requirements 3.3
 */
describe('Property 25: Session expiration navigates to login', () => {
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

  it('navigates to login when session expires due to invalid refresh token', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 1 }),
        fc.string({ minLength: 1 }),
        async (userId, email) => {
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

          // Mock session expiration error (invalid refresh token)
          const expirationError = new Error('Invalid refresh token');
          sessionManager.refreshSession.mockRejectedValue(expirationError);
          sessionManager.isSessionValid.mockReturnValue(true);

          const wrapper = ({ children }) => React.createElement(AuthProvider, null, children);
          const { result } = renderHook(() => useAuth(), { wrapper });

          await waitFor(() => expect(result.current.isInitialized).toBe(true));

          // Trigger INITIAL_SESSION to establish session
          act(() => {
            callback('INITIAL_SESSION', mockSession);
          });

          // Verify session is initially set
          expect(result.current.session).toEqual(mockSession);
          expect(result.current.user).toEqual(mockSession.user);

          // Fast-forward to trigger automatic refresh (which will fail due to expiration)
          act(() => {
            jest.advanceTimersByTime(1 * 60 * 1000); // 1 minute (triggers refresh due to 5-minute buffer)
          });

          // Wait for the expiration to be processed
          await waitFor(() => {
            expect(result.current.session).toBeNull();
          }, { timeout: 1000 });

          // Verify navigation state indicates need to go to login
          // When session is null and user is null, the app should navigate to login
          expect(result.current.session).toBeNull();
          expect(result.current.user).toBeNull();
          expect(result.current.isInitialized).toBe(true);
          expect(result.current.isLoading).toBe(false);
        }
      ),
      { numRuns: 10 }
    );
  });

  it('navigates to login when SIGNED_OUT event occurs due to expiration', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 1 }),
        fc.string({ minLength: 1 }),
        async (userId, email) => {
          const mockSession = {
            expires_at: Math.floor(Date.now() / 1000) + 300,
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
          
          const { sessionManager } = require('../../utils/sessionManager');
          sessionManager.isSessionValid.mockReturnValue(true);

          const wrapper = ({ children }) => React.createElement(AuthProvider, null, children);
          const { result } = renderHook(() => useAuth(), { wrapper });

          await waitFor(() => expect(result.current.isInitialized).toBe(true));

          // Establish session
          act(() => {
            callback('INITIAL_SESSION', mockSession);
          });

          // Verify session is set
          expect(result.current.session).toEqual(mockSession);
          expect(result.current.user).toEqual(mockSession.user);

          // Simulate session expiration by triggering SIGNED_OUT event
          act(() => {
            callback('SIGNED_OUT', null);
          });

          // Verify navigation state indicates need to go to login
          // When session is null and user is null after being signed out, app should navigate to login
          expect(result.current.session).toBeNull();
          expect(result.current.user).toBeNull();
          expect(result.current.isInitialized).toBe(true);
          expect(result.current.isLoading).toBe(false);
        }
      ),
      { numRuns: 10 }
    );
  });

  it('navigates to login when session initialization finds expired session', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 1 }),
        fc.string({ minLength: 1 }),
        async (userId, email) => {
          // Mock expired session in storage
          const expiredSession = {
            expires_at: Math.floor(Date.now() / 1000) - 3600, // 1 hour ago (expired)
            access_token: 'expired-token',
            refresh_token: 'expired-refresh-token',
            user: { id: userId, email: email },
          };

          supabase.auth.getSession.mockResolvedValue({
            data: { session: null }, // Supabase returns null for expired sessions
            error: null,
          });
          
          supabase.auth.onAuthStateChange.mockImplementation((cb) => {
            // Simulate INITIAL_SESSION with null (expired session cleared by Supabase)
            setTimeout(() => cb('INITIAL_SESSION', null), 0);
            return { data: { subscription: { unsubscribe: jest.fn() } } };
          });
          
          const { sessionManager } = require('../../utils/sessionManager');
          sessionManager.isSessionValid.mockReturnValue(false); // Expired session

          const wrapper = ({ children }) => React.createElement(AuthProvider, null, children);
          const { result } = renderHook(() => useAuth(), { wrapper });

          await waitFor(() => expect(result.current.isInitialized).toBe(true));

          // Verify navigation state indicates need to go to login
          // When no valid session is found during initialization, app should navigate to login
          expect(result.current.session).toBeNull();
          expect(result.current.user).toBeNull();
          expect(result.current.isInitialized).toBe(true);
          expect(result.current.isLoading).toBe(false);
        }
      ),
      { numRuns: 10 }
    );
  });
});