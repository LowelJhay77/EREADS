// Mock the supabase client first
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

// Mock the session manager
jest.mock('../../utils/sessionManager', () => ({
  sessionManager: {
    refreshSession: jest.fn(),
  },
}));

import * as fc from 'fast-check';
import React from 'react';
import { renderHook, waitFor, act } from '@testing-library/react-native';
import { AuthProvider, useAuth } from '../AuthContext';
import { supabase } from '../../api/supabaseClient';
import type { AuthChangeEvent, Session } from '@supabase/supabase-js';

// Get the mocked functions
const mockGetSession = supabase.auth.getSession as jest.MockedFunction<typeof supabase.auth.getSession>;
const mockOnAuthStateChange = supabase.auth.onAuthStateChange as jest.MockedFunction<typeof supabase.auth.onAuthStateChange>;
const mockSignOut = supabase.auth.signOut as jest.MockedFunction<typeof supabase.auth.signOut>;
const mockRefreshSession = supabase.auth.refreshSession as jest.MockedFunction<typeof supabase.auth.refreshSession>;

const mockSessionManagerRefresh = jest.fn();

/**
 * Feature: session-persistence, Property 20: Tokens approaching expiration trigger refresh
 * Validates: Requirements 2.1
 */
describe('Property 20: Tokens approaching expiration trigger refresh', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    
    // Set up default mock implementations
    mockGetSession.mockResolvedValue({
      data: { session: null },
      error: null,
    });
    
    mockOnAuthStateChange.mockImplementation(() => ({
      data: { subscription: { unsubscribe: jest.fn() } }
    }));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('triggers refresh for tokens approaching expiration', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 360, max: 3600 }),
        fc.string({ minLength: 10 }),
        async (expiresInSeconds: number, accessToken: string) => {
          const { sessionManager } = require('../../utils/sessionManager');
          sessionManager.refreshSession = mockSessionManagerRefresh;
          
          const now = Math.floor(Date.now() / 1000);
          const expiresAt = now + expiresInSeconds;
          
          const mockSession: Session = {
            expires_at: expiresAt,
            access_token: accessToken,
            refresh_token: 'refresh-token',
            user: { id: 'test-user-id', email: 'test@example.com' },
          } as Session;

          let callback: ((event: AuthChangeEvent, session: Session | null) => void) | undefined;
          
          mockGetSession.mockResolvedValue({
            data: { session: mockSession },
            error: null,
          });
          
          mockOnAuthStateChange.mockImplementation((cb: (event: AuthChangeEvent, session: Session | null) => void) => {
            callback = cb;
            return { data: { subscription: { unsubscribe: jest.fn() } } };
          });

          mockSessionManagerRefresh.mockResolvedValue(mockSession);

          // Create wrapper function with proper typing
          const wrapper = ({ children }: { children: React.ReactNode }) => 
            React.createElement(AuthProvider, null, children);

          const { result } = renderHook(() => useAuth(), { wrapper });

          await waitFor(() => expect(result.current.isInitialized).toBe(true));

          if (callback) {
            act(() => {
              callback!('INITIAL_SESSION', mockSession);
            });
          }

          const timeUntilExpiry = expiresInSeconds * 1000;
          const refreshBuffer = 5 * 60 * 1000;
          const minDelay = 60 * 1000;
          const expectedDelay = Math.max(timeUntilExpiry - refreshBuffer, minDelay);

          if (expectedDelay > minDelay && expectedDelay < timeUntilExpiry) {
            act(() => {
              jest.advanceTimersByTime(expectedDelay + 100);
            });

            await waitFor(() => {
              expect(mockSessionManagerRefresh).toHaveBeenCalled();
            }, { timeout: 1000 });
          }
        }
      ),
      { numRuns: 10 }
    );
  });
});