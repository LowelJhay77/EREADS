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

/**
 * Feature: session-persistence, Property 1: SIGNED_IN event stores tokens
 * Validates: Requirements 4.1
 */
describe('Property 1: SIGNED_IN event stores tokens', () => {
  it('stores session for any SIGNED_IN event', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(),
        fc.emailAddress(),
        async (userId, email) => {
          jest.clearAllMocks();
          const mockSession = {
            access_token: 'token',
            user: { id: userId, email },
            expires_at: Date.now() + 3600,
          };

          let callback: any;
          (supabase.auth.getSession as jest.Mock).mockResolvedValue({ data: { session: null }, error: null });
          (supabase.auth.onAuthStateChange as jest.Mock).mockImplementation((cb) => {
            callback = cb;
            return { data: { subscription: { unsubscribe: jest.fn() } } };
          });

          const { result } = renderHook(() => useAuth(), {
            wrapper: ({ children }) => <AuthProvider>{children}</AuthProvider>,
          });

          await waitFor(() => expect(result.current.isInitialized).toBe(true));

          callback('SIGNED_IN', mockSession);

          await waitFor(() => expect(result.current.session).not.toBeNull());

          expect(result.current.user?.id).toBe(userId);
          expect(result.current.user?.email).toBe(email);
        }
      ),
      { numRuns: 10 }
    );
  });
});
