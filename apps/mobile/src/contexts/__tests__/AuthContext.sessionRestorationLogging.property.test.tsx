import * as fc from 'fast-check';
import React from 'react';
import { renderHook, waitFor } from '@testing-library/react-native';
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
    isSessionValid: jest.fn(),
    clearSession: jest.fn(),
  },
}));

/**
 * Feature: session-persistence, Property 34: Session restoration is logged with timestamp
 * Validates: Requirements 8.2
 */
describe('Property 34: Session restoration is logged with timestamp', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Mock console.log to capture logs
    jest.spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('logs session restoration with timestamp', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 10 }),
        fc.string({ minLength: 5 }),
        async (accessToken, userId) => {
          const { sessionManager } = require('../../utils/sessionManager');
          
          const mockSession = {
            expires_at: Math.floor(Date.now() / 1000) + 3600, // 1 hour from now
            access_token: accessToken,
            refresh_token: 'refresh-token',
            user: { id: userId, email: `${userId}@example.com` },
          };

          // Mock session restoration from storage
          supabase.auth.getSession.mockResolvedValue({
            data: { session: mockSession },
            error: null,
          });
          
          supabase.auth.onAuthStateChange.mockImplementation((cb: any) => {
            return { data: { subscription: { unsubscribe: jest.fn() } } };
          });

          sessionManager.isSessionValid.mockReturnValue(true);

          const wrapper = ({ children }: { children: React.ReactNode }) => 
            React.createElement(AuthProvider, null, children);
          const { result } = renderHook(() => useAuth(), { wrapper });

          // Wait for session restoration to complete
          await waitFor(() => expect(result.current.isInitialized).toBe(true), { timeout: 2000 });

          // Verify session restoration is logged with timestamp
          await waitFor(() => {
            expect(console.log).toHaveBeenCalledWith(
              '[AuthContext] Session restored from storage',
              expect.any(String) // timestamp
            );
          }, { timeout: 1000 });

          // Verify session is restored
          expect(result.current.session).toBeTruthy();
          expect(result.current.user).toBeTruthy();
          expect(result.current.user?.id).toBe(userId);
        }
      ),
      { numRuns: 5 }
    );
  }, 10000);
});