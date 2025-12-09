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
 * Feature: session-persistence, Property 24: Session expiration clears all auth data
 * Validates: Requirements 3.2
 */
describe('Property 24: Session expiration clears all auth data', () => {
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

  it('clears all auth data when session expires', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 1 }),
        fc.string({ minLength: 1 }),
        fc.string({ minLength: 1 }),
        async (userId, email, accessToken) => {
          const { sessionManager } = require('../../utils/sessionManager');
          
          const mockSession = {
            expires_at: Math.floor(Date.now() / 1000) + 300, // 5 minutes from now
            access_token: accessToken,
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

          // Verify all auth data is cleared
          expect(result.current.session).toBeNull();
          expect(result.current.user).toBeNull();
          expect(result.current.error).toBe(expirationError);
        }
      ),
      { numRuns: 10 }
    );
  });

  it('clears auth data when SIGNED_OUT event is triggered due to expiration', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 1 }),
        fc.string({ minLength: 1 }),
        async (userId, email) => {
          const { sessionManager } = require('../../utils/sessionManager');
          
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

          // Verify all auth data is cleared
          expect(result.current.session).toBeNull();
          expect(result.current.user).toBeNull();
          expect(result.current.error).toBeNull(); // Error should be cleared on sign out
        }
      ),
      { numRuns: 10 }
    );
  });
});