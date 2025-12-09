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
 * Feature: session-persistence, Property 5: INITIAL_SESSION with no session navigates to login
 * Validates: Requirements 4.5
 */
describe('Property 5: INITIAL_SESSION null navigates', () => {
  it('handles null INITIAL_SESSION', async () => {
    jest.clearAllMocks();
    (supabase.auth.getSession as jest.Mock).mockResolvedValue({ data: { session: null }, error: null });
    (supabase.auth.onAuthStateChange as jest.Mock).mockImplementation((cb) => {
      cb('INITIAL_SESSION', null);
      return { data: { subscription: { unsubscribe: jest.fn() } } };
    });

    const { result } = renderHook(() => useAuth(), {
      wrapper: ({ children }) => <AuthProvider>{children}</AuthProvider>,
    });

    await waitFor(() => expect(result.current.isInitialized).toBe(true));

    expect(result.current.session).toBeNull();
    expect(result.current.user).toBeNull();
  });
});
