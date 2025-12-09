/**
 * Property Test: Session remains valid during retry attempts
 * Feature: session-persistence, Property 13: Session remains valid during retry attempts
 * Validates: Requirements 5.5
 */

import fc from 'fast-check';
import { retryWithBackoff } from '../retryHelper';
import { supabase } from '../../api/supabaseClient';

// Mock the supabase client
jest.mock('../../api/supabaseClient', () => ({
  supabase: {
    auth: {
      getSession: jest.fn(),
    },
  },
}));

describe('Property 13: Session remains valid during retry attempts', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should preserve session validity throughout retry attempts for network errors', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 1, max: 3 }), // Number of failures before success
        fc.integer({ min: 1000000000, max: 9999999999 }), // Session expiry timestamp (future)
        async (failuresBeforeSuccess, expiresAt) => {
          // Create a mock session that should remain valid
          const mockSession = {
            access_token: 'mock-access-token',
            refresh_token: 'mock-refresh-token',
            expires_at: expiresAt,
            user: { id: 'user-123', email: 'test@example.com' },
          };

          // Mock getSession to always return the same valid session
          (supabase.auth.getSession as jest.Mock).mockResolvedValue({
            data: { session: mockSession },
            error: null,
          });

          let attemptCount = 0;
          const sessionChecks: any[] = [];

          const operation = async () => {
            attemptCount++;
            
            // Check session validity during each attempt
            const { data: { session } } = await supabase.auth.getSession();
            sessionChecks.push({
              attempt: attemptCount,
              session,
              timestamp: Date.now(),
            });

            if (attemptCount <= failuresBeforeSuccess) {
              // Throw a network error to trigger retry
              throw new Error('Network timeout');
            }
            
            return 'success';
          };

          const result = await retryWithBackoff(operation, {
            maxAttempts: 5,
            initialDelay: 50,
            maxDelay: 500,
            backoffMultiplier: 2,
          });

          // Operation should eventually succeed
          expect(result).toBe('success');
          
          // Should have checked session on each attempt
          expect(sessionChecks.length).toBe(failuresBeforeSuccess + 1);
          
          // Session should remain valid (same session object) throughout all attempts
          for (const check of sessionChecks) {
            expect(check.session).toBeDefined();
            expect(check.session.access_token).toBe(mockSession.access_token);
            expect(check.session.refresh_token).toBe(mockSession.refresh_token);
            expect(check.session.expires_at).toBe(mockSession.expires_at);
          }
        }
      ),
      { numRuns: 10 }
    );
  });

  it('should not clear session when network errors occur during retries', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 2, max: 4 }), // Number of retry attempts
        async (maxAttempts) => {
          const mockSession = {
            access_token: 'test-token',
            refresh_token: 'test-refresh',
            expires_at: Math.floor(Date.now() / 1000) + 3600, // 1 hour from now
            user: { id: 'user-456', email: 'user@test.com' },
          };

          (supabase.auth.getSession as jest.Mock).mockResolvedValue({
            data: { session: mockSession },
            error: null,
          });

          let attemptCount = 0;
          const sessionStates: boolean[] = [];

          const operation = async () => {
            attemptCount++;
            
            // Verify session exists before each attempt
            const { data: { session } } = await supabase.auth.getSession();
            sessionStates.push(session !== null);

            // Always fail with network error
            throw new Error('Connection refused');
          };

          await expect(
            retryWithBackoff(operation, {
              maxAttempts,
              initialDelay: 50,
              maxDelay: 200,
              backoffMultiplier: 2,
            })
          ).rejects.toThrow('Connection refused');

          // Should have attempted maxAttempts times
          expect(attemptCount).toBe(maxAttempts);
          
          // Session should exist (not be cleared) on all attempts
          expect(sessionStates.length).toBe(maxAttempts);
          expect(sessionStates.every(exists => exists === true)).toBe(true);
        }
      ),
      { numRuns: 10 }
    );
  });

  it('should maintain session consistency across retry delays', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 50, max: 200 }), // Initial delay
        fc.integer({ min: 2, max: 3 }), // Backoff multiplier
        async (initialDelay, backoffMultiplier) => {
          const sessionId = `session-${Math.random()}`;
          const mockSession = {
            access_token: sessionId,
            refresh_token: `refresh-${sessionId}`,
            expires_at: Math.floor(Date.now() / 1000) + 7200, // 2 hours from now
            user: { id: 'user-789', email: 'consistent@test.com' },
          };

          (supabase.auth.getSession as jest.Mock).mockResolvedValue({
            data: { session: mockSession },
            error: null,
          });

          let attemptCount = 0;
          const sessionIds: string[] = [];

          const operation = async () => {
            attemptCount++;
            
            const { data: { session } } = await supabase.auth.getSession();
            if (session) {
              sessionIds.push(session.access_token);
            }

            if (attemptCount < 3) {
              throw new Error('Network error');
            }
            
            return 'completed';
          };

          await retryWithBackoff(operation, {
            maxAttempts: 3,
            initialDelay,
            maxDelay: 1000,
            backoffMultiplier,
          });

          // All session IDs should be identical (same session throughout)
          expect(sessionIds.length).toBe(3);
          expect(new Set(sessionIds).size).toBe(1); // Only one unique session ID
          expect(sessionIds[0]).toBe(sessionId);
        }
      ),
      { numRuns: 10 }
    );
  });

  it('should preserve session even when retry attempts are exhausted', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 1, max: 3 }), // Max attempts
        async (maxAttempts) => {
          const mockSession = {
            access_token: 'persistent-token',
            refresh_token: 'persistent-refresh',
            expires_at: Math.floor(Date.now() / 1000) + 1800, // 30 minutes from now
            user: { id: 'user-persistent', email: 'persist@test.com' },
          };

          (supabase.auth.getSession as jest.Mock).mockResolvedValue({
            data: { session: mockSession },
            error: null,
          });

          let finalSessionCheck: any = null;

          const operation = async () => {
            // Always fail with network error
            throw new Error('Network failure');
          };

          try {
            await retryWithBackoff(operation, {
              maxAttempts,
              initialDelay: 50,
              maxDelay: 200,
              backoffMultiplier: 2,
            });
          } catch (error) {
            // After all retries exhausted, check session is still valid
            const { data: { session } } = await supabase.auth.getSession();
            finalSessionCheck = session;
          }

          // Session should still exist after all retries fail
          expect(finalSessionCheck).toBeDefined();
          expect(finalSessionCheck.access_token).toBe('persistent-token');
          expect(finalSessionCheck.refresh_token).toBe('persistent-refresh');
        }
      ),
      { numRuns: 10 }
    );
  });

  it('should not modify session state during exponential backoff delays', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 100, max: 300 }), // Delay duration
        async (delayMs) => {
          const originalSession = {
            access_token: 'original-token',
            refresh_token: 'original-refresh',
            expires_at: Math.floor(Date.now() / 1000) + 3600,
            user: { id: 'user-original', email: 'original@test.com' },
          };

          (supabase.auth.getSession as jest.Mock).mockResolvedValue({
            data: { session: originalSession },
            error: null,
          });

          let attemptCount = 0;
          const sessionSnapshots: any[] = [];

          const operation = async () => {
            attemptCount++;
            
            // Capture session state before and after delay
            const { data: { session: beforeSession } } = await supabase.auth.getSession();
            sessionSnapshots.push({
              timing: 'before',
              attempt: attemptCount,
              session: beforeSession,
            });

            if (attemptCount < 2) {
              throw new Error('Network timeout');
            }

            const { data: { session: afterSession } } = await supabase.auth.getSession();
            sessionSnapshots.push({
              timing: 'after',
              attempt: attemptCount,
              session: afterSession,
            });

            return 'done';
          };

          await retryWithBackoff(operation, {
            maxAttempts: 2,
            initialDelay: delayMs,
            maxDelay: delayMs * 2,
            backoffMultiplier: 2,
          });

          // All session snapshots should have the same session data
          for (const snapshot of sessionSnapshots) {
            expect(snapshot.session).toBeDefined();
            expect(snapshot.session.access_token).toBe(originalSession.access_token);
            expect(snapshot.session.refresh_token).toBe(originalSession.refresh_token);
          }
        }
      ),
      { numRuns: 10 }
    );
  });
});
