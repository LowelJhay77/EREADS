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
 * Feature: session-persistence, Property 3: TOKEN_REFRESHED event updates tokens
 * Validates: Requirements 4.3
 */
describe('Property 3: TOKEN_REFRESHED updates tokens', () => {
  it('updates tokens for any TOKEN_REFRESHED event', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 10 }),
        fc.string({ minLength: 10 }),
        async (oldToken, newToken) => {
          jest.clearAllMocks();
          const oldSession = { access_token: oldToken, user: { id: '1' }, expires_at: Date.now() + 3600 };
          const newSession = { access_token: newToken, user: { id: '1' }, expires_at: Date.now() + 7200 };

          let callback: any;
          (supabase.auth.getSession as jest.Mock).mockResolvedValue({ data: { session: oldSession }, error: null });
          (supabase.auth.onAuthStateChange as jest.Mock).mockImplementation((cb) => {
            callback = cb;
            cb('INITIAL_SESSION', oldSession);
            return { data: { subscription: { unsubscribe: jest.fn() } } };
          });

          const { result } = renderHook(() => useAuth(), {
            wrapper: ({ children }) => <AuthProvider>{children}</AuthProvider>,
          });

          await waitFor(() => expect(result.current.session?.access_token).toBe(oldToken));

          callback('TOKEN_REFRESHED', newSession);

          await waitFor(() => expect(result.current.session?.access_token).toBe(newToken));
        }
      ),
      { numRuns: 10 }
    );
  });
});
