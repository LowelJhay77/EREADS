import * as fc from 'fast-check';
import React, { useEffect, useState } from 'react';
import { renderHook, waitFor } from '@testing-library/react-native';
import { AuthProvider, useAuth } from '../AuthContext';
import { supabase } from '../../api/supabaseClient';
import { Session, User as SupabaseUser } from '@supabase/supabase-js';

// Mock the supabase client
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
 * Feature: session-persistence, Property 6: Auth state changes update all dependent components
 * 
 * For any auth state change (sign in, sign out, token refresh), all components
 * that consume the auth context should receive the updated state immediately.
 * This ensures consistent auth state across the entire application.
 * 
 * Validates: Requirements 9.1
 */
describe('Property 6: Auth state changes update all dependent components', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should propagate auth state to multiple consuming components', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(),
        fc.emailAddress(),
        fc.string({ minLength: 20, maxLength: 100 }),
        fc.string({ minLength: 20, maxLength: 100 }),
        fc.integer({ min: Math.floor(Date.now() / 1000) + 3600, max: Math.floor(Date.now() / 1000) + 86400 }),
        async (userId, email, accessToken, refreshToken, expiresAt) => {
          jest.clearAllMocks();

          const mockUser: SupabaseUser = {
            id: userId,
            email,
            aud: 'authenticated',
            role: 'authenticated',
            created_at: new Date().toISOString(),
            app_metadata: {},
            user_metadata: {},
          };

          const mockSession: Session = {
            access_token: accessToken,
            refresh_token: refreshToken,
            expires_in: 3600,
            expires_at: expiresAt,
            token_type: 'bearer',
            user: mockUser,
          };

          let authStateCallback: ((event: string, session: Session | null) => void) | null = null;

          // Start with no session
          (supabase.auth.getSession as jest.Mock).mockResolvedValue({
            data: { session: null },
            error: null,
          });

          (supabase.auth.onAuthStateChange as jest.Mock).mockImplementation((callback) => {
            authStateCallback = callback;
            callback('INITIAL_SESSION', null);
            return {
              data: {
                subscription: {
                  unsubscribe: jest.fn(),
                },
              },
            };
          });

          // Create multiple hooks consuming the same auth context
          const { result: result1 } = renderHook(() => useAuth(), {
            wrapper: ({ children }) => <AuthProvider>{children}</AuthProvider>,
          });

          const { result: result2 } = renderHook(() => useAuth(), {
            wrapper: ({ children }) => <AuthProvider>{children}</AuthProvider>,
          });

          const { result: result3 } = renderHook(() => useAuth(), {
            wrapper: ({ children }) => <AuthProvider>{children}</AuthProvider>,
          });

          // Wait for initialization
          await waitFor(() => {
            expect(result1.current.isInitialized).toBe(true);
            expect(result2.current.isInitialized).toBe(true);
            expect(result3.current.isInitialized).toBe(true);
          });

          // All should start with no session
          expect(result1.current.session).toBeNull();
          expect(result2.current.session).toBeNull();
          expect(result3.current.session).toBeNull();

          // Trigger SIGNED_IN event
          if (authStateCallback) {
            authStateCallback('SIGNED_IN', mockSession);
          }

          // Wait for all components to receive the update
          await waitFor(() => {
            expect(result1.current.session).not.toBeNull();
            expect(result2.current.session).not.toBeNull();
            expect(result3.current.session).not.toBeNull();
          });

          // Property: All components should have the same session data
          expect(result1.current.session?.access_token).toBe(accessToken);
          expect(result2.current.session?.access_token).toBe(accessToken);
          expect(result3.current.session?.access_token).toBe(accessToken);

          expect(result1.current.user?.id).toBe(userId);
          expect(result2.current.user?.id).toBe(userId);
          expect(result3.current.user?.id).toBe(userId);
        }
      ),
      { numRuns: 10 }
    );
  });

  it('should propagate sign out to all components', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(),
        fc.emailAddress(),
        fc.string({ minLength: 20, maxLength: 100 }),
        fc.string({ minLength: 20, maxLength: 100 }),
        fc.integer({ min: Math.floor(Date.now() / 1000) + 3600, max: Math.floor(Date.now() / 1000) + 86400 }),
        async (userId, email, accessToken, refreshToken, expiresAt) => {
          jest.clearAllMocks();

          const mockUser: SupabaseUser = {
            id: userId,
            email,
            aud: 'authenticated',
            role: 'authenticated',
            created_at: new Date().toISOString(),
            app_metadata: {},
            user_metadata: {},
          };

          const mockSession: Session = {
            access_token: accessToken,
            refresh_token: refreshToken,
            expires_in: 3600,
            expires_at: expiresAt,
            token_type: 'bearer',
            user: mockUser,
          };

          let authStateCallback: ((event: string, session: Session | null) => void) | null = null;

          // Start with a session
          (supabase.auth.getSession as jest.Mock).mockResolvedValue({
            data: { session: mockSession },
            error: null,
          });

          (supabase.auth.onAuthStateChange as jest.Mock).mockImplementation((callback) => {
            authStateCallback = callback;
            callback('INITIAL_SESSION', mockSession);
            return {
              data: {
                subscription: {
                  unsubscribe: jest.fn(),
                },
              },
            };
          });

          // Create multiple hooks
          const { result: result1 } = renderHook(() => useAuth(), {
            wrapper: ({ children }) => <AuthProvider>{children}</AuthProvider>,
          });

          const { result: result2 } = renderHook(() => useAuth(), {
            wrapper: ({ children }) => <AuthProvider>{children}</AuthProvider>,
          });

          // Wait for initialization with session
          await waitFor(() => {
            expect(result1.current.isInitialized).toBe(true);
            expect(result2.current.isInitialized).toBe(true);
            expect(result1.current.session).not.toBeNull();
            expect(result2.current.session).not.toBeNull();
          });

          // Trigger SIGNED_OUT event
          if (authStateCallback) {
            authStateCallback('SIGNED_OUT', null);
          }

          // Wait for all components to receive the update
          await waitFor(() => {
            expect(result1.current.session).toBeNull();
            expect(result2.current.session).toBeNull();
          });

          // Property: All components should have null session
          expect(result1.current.session).toBeNull();
          expect(result1.current.user).toBeNull();
          expect(result2.current.session).toBeNull();
          expect(result2.current.user).toBeNull();
        }
      ),
      { numRuns: 10 }
    );
  });

  it('should propagate token refresh to all components', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(),
        fc.emailAddress(),
        fc.string({ minLength: 20, maxLength: 100 }),
        fc.string({ minLength: 20, maxLength: 100 }),
        fc.integer({ min: Math.floor(Date.now() / 1000) + 3600, max: Math.floor(Date.now() / 1000) + 86400 }),
        fc.string({ minLength: 20, maxLength: 100 }),
        fc.string({ minLength: 20, maxLength: 100 }),
        async (userId, email, oldAccessToken, oldRefreshToken, oldExpiresAt, newAccessToken, newRefreshToken) => {
          jest.clearAllMocks();

          const mockUser: SupabaseUser = {
            id: userId,
            email,
            aud: 'authenticated',
            role: 'authenticated',
            created_at: new Date().toISOString(),
            app_metadata: {},
            user_metadata: {},
          };

          const oldSession: Session = {
            access_token: oldAccessToken,
            refresh_token: oldRefreshToken,
            expires_in: 3600,
            expires_at: oldExpiresAt,
            token_type: 'bearer',
            user: mockUser,
          };

          const newSession: Session = {
            access_token: newAccessToken,
            refresh_token: newRefreshToken,
            expires_in: 3600,
            expires_at: oldExpiresAt + 3600,
            token_type: 'bearer',
            user: mockUser,
          };

          let authStateCallback: ((event: string, session: Session | null) => void) | null = null;

          (supabase.auth.getSession as jest.Mock).mockResolvedValue({
            data: { session: oldSession },
            error: null,
          });

          (supabase.auth.onAuthStateChange as jest.Mock).mockImplementation((callback) => {
            authStateCallback = callback;
            callback('INITIAL_SESSION', oldSession);
            return {
              data: {
                subscription: {
                  unsubscribe: jest.fn(),
                },
              },
            };
          });

          // Create multiple hooks
          const { result: result1 } = renderHook(() => useAuth(), {
            wrapper: ({ children }) => <AuthProvider>{children}</AuthProvider>,
          });

          const { result: result2 } = renderHook(() => useAuth(), {
            wrapper: ({ children }) => <AuthProvider>{children}</AuthProvider>,
          });

          await waitFor(() => {
            expect(result1.current.isInitialized).toBe(true);
            expect(result2.current.isInitialized).toBe(true);
          });

          // Verify old tokens
          expect(result1.current.session?.access_token).toBe(oldAccessToken);
          expect(result2.current.session?.access_token).toBe(oldAccessToken);

          // Trigger TOKEN_REFRESHED event
          if (authStateCallback) {
            authStateCallback('TOKEN_REFRESHED', newSession);
          }

          // Wait for all components to receive the update
          await waitFor(() => {
            expect(result1.current.session?.access_token).toBe(newAccessToken);
            expect(result2.current.session?.access_token).toBe(newAccessToken);
          });

          // Property: All components should have the new tokens
          expect(result1.current.session?.access_token).toBe(newAccessToken);
          expect(result1.current.session?.refresh_token).toBe(newRefreshToken);
          expect(result2.current.session?.access_token).toBe(newAccessToken);
          expect(result2.current.session?.refresh_token).toBe(newRefreshToken);
        }
      ),
      { numRuns: 10 }
    );
  });

  it('should maintain consistent state across rapid auth changes', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(),
        fc.emailAddress(),
        fc.string({ minLength: 20, maxLength: 100 }),
        fc.string({ minLength: 20, maxLength: 100 }),
        fc.integer({ min: Math.floor(Date.now() / 1000) + 3600, max: Math.floor(Date.now() / 1000) + 86400 }),
        async (userId, email, accessToken, refreshToken, expiresAt) => {
          jest.clearAllMocks();

          const mockUser: SupabaseUser = {
            id: userId,
            email,
            aud: 'authenticated',
            role: 'authenticated',
            created_at: new Date().toISOString(),
            app_metadata: {},
            user_metadata: {},
          };

          const mockSession: Session = {
            access_token: accessToken,
            refresh_token: refreshToken,
            expires_in: 3600,
            expires_at: expiresAt,
            token_type: 'bearer',
            user: mockUser,
          };

          let authStateCallback: ((event: string, session: Session | null) => void) | null = null;

          (supabase.auth.getSession as jest.Mock).mockResolvedValue({
            data: { session: null },
            error: null,
          });

          (supabase.auth.onAuthStateChange as jest.Mock).mockImplementation((callback) => {
            authStateCallback = callback;
            callback('INITIAL_SESSION', null);
            return {
              data: {
                subscription: {
                  unsubscribe: jest.fn(),
                },
              },
            };
          });

          const { result: result1 } = renderHook(() => useAuth(), {
            wrapper: ({ children }) => <AuthProvider>{children}</AuthProvider>,
          });

          const { result: result2 } = renderHook(() => useAuth(), {
            wrapper: ({ children }) => <AuthProvider>{children}</AuthProvider>,
          });

          await waitFor(() => {
            expect(result1.current.isInitialized).toBe(true);
            expect(result2.current.isInitialized).toBe(true);
          });

          // Rapid sequence of auth events
          if (authStateCallback) {
            authStateCallback('SIGNED_IN', mockSession);
            authStateCallback('TOKEN_REFRESHED', mockSession);
            authStateCallback('USER_UPDATED', mockSession);
          }

          await waitFor(() => {
            expect(result1.current.session).not.toBeNull();
            expect(result2.current.session).not.toBeNull();
          });

          // Property: After rapid changes, all components should have consistent state
          expect(result1.current.session?.access_token).toBe(result2.current.session?.access_token);
          expect(result1.current.user?.id).toBe(result2.current.user?.id);
          expect(result1.current.isLoading).toBe(result2.current.isLoading);
        }
      ),
      { numRuns: 10 }
    );
  });
});
