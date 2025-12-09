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
 * Feature: session-persistence, Property 2: SIGNED_OUT event clears tokens and navigates
 * Validates: Requirements 4.2
 */
describe('Property 2: SIGNED_OUT event clears tokens', () => {
  it('clears session for any SIGNED_OUT event', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(),
        async (userId) => {
          jest.clearAllMocks();
          const mockSession = { access_token: 'token', user: { id: userId }, expires_at: Date.now() + 3600 };

          let callback: any;
          (supabase.auth.getSession as jest.Mock).mockResolvedValue({ data: { session: mockSession }, error: null });
          (supabase.auth.onAuthStateChange as jest.Mock).mockImplementation((cb) => {
            callback = cb;
            cb('INITIAL_SESSION', mockSession);
            return { data: { subscription: { unsubscribe: jest.fn() } } };
          });

          const { result } = renderHook(() => useAuth(), {
            wrapper: ({ children }) => <AuthProvider>{children}</AuthProvider>,
          });

          await waitFor(() => expect(result.current.session).not.toBeNull());

          callback('SIGNED_OUT', null);

          await waitFor(() => expect(result.current.session).toBeNull());
          expect(result.current.user).toBeNull();
        }
      ),
      { numRuns: 10 }
    );
  });
});
