/**
 * Property Test: Invalid token errors do not trigger retry
 * Feature: session-persistence, Property 12: Invalid token errors do not trigger retry
 * Validates: Requirements 5.4
 */

import fc from 'fast-check';
import { retryWithBackoff } from '../retryHelper';

describe('Property 12: Invalid token errors do not trigger retry', () => {
  it('should not retry operations that fail with invalid token errors', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(
          'Invalid refresh token',
          'Invalid token',
          'Token expired',
          'JWT expired',
          'refresh_token_not_found'
        ),
        async (errorMessage) => {
          let attemptCount = 0;

          const operation = async () => {
            attemptCount++;
            const error = new Error(errorMessage);
            throw error;
          };

          await expect(
            retryWithBackoff(operation, {
              maxAttempts: 3,
              initialDelay: 100,
              maxDelay: 1000,
              backoffMultiplier: 2,
            })
          ).rejects.toThrow(errorMessage);

          // Should have attempted only once (no retries)
          expect(attemptCount).toBe(1);
        }
      ),
      { numRuns: 10 }
    );
  });

  it('should not retry operations that fail with 401 status', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 5, maxLength: 50 }), // Random error message
        async (errorMessage) => {
          let attemptCount = 0;

          const operation = async () => {
            attemptCount++;
            const error: any = new Error(errorMessage);
            error.status = 401;
            throw error;
          };

          await expect(
            retryWithBackoff(operation, {
              maxAttempts: 3,
              initialDelay: 100,
              maxDelay: 1000,
              backoffMultiplier: 2,
            })
          ).rejects.toThrow();

          // Should have attempted only once (no retries)
          expect(attemptCount).toBe(1);
        }
      ),
      { numRuns: 10 }
    );
  });

  it('should immediately throw invalid token errors without delay', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(
          'Invalid refresh token',
          'Token expired',
          'JWT expired'
        ),
        async (errorMessage) => {
          const startTime = Date.now();

          const operation = async () => {
            throw new Error(errorMessage);
          };

          await expect(
            retryWithBackoff(operation, {
              maxAttempts: 5,
              initialDelay: 1000, // Long delay to verify no retry happens
              maxDelay: 5000,
              backoffMultiplier: 2,
            })
          ).rejects.toThrow(errorMessage);

          const endTime = Date.now();
          const elapsed = endTime - startTime;

          // Should complete quickly (no retry delay)
          // Allow 200ms for execution overhead
          expect(elapsed).toBeLessThan(200);
        }
      ),
      { numRuns: 10 }
    );
  });

  it('should distinguish between invalid token and network errors', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.boolean(), // true = invalid token, false = network error
        async (isInvalidToken) => {
          let attemptCount = 0;

          const operation = async () => {
            attemptCount++;
            if (isInvalidToken) {
              throw new Error('Invalid refresh token');
            } else {
              throw new Error('Network timeout');
            }
          };

          const promise = retryWithBackoff(operation, {
            maxAttempts: 3,
            initialDelay: 50,
            maxDelay: 200,
            backoffMultiplier: 2,
          });

          await expect(promise).rejects.toThrow();

          if (isInvalidToken) {
            // Invalid token: should attempt only once
            expect(attemptCount).toBe(1);
          } else {
            // Network error: should retry up to maxAttempts
            expect(attemptCount).toBe(3);
          }
        }
      ),
      { numRuns: 10 }
    );
  });

  it('should handle mixed case error messages for invalid tokens', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(
          'INVALID REFRESH TOKEN',
          'Invalid Refresh Token',
          'invalid refresh token',
          'InVaLiD ToKeN'
        ),
        async (errorMessage) => {
          let attemptCount = 0;

          const operation = async () => {
            attemptCount++;
            throw new Error(errorMessage);
          };

          await expect(
            retryWithBackoff(operation, {
              maxAttempts: 3,
              initialDelay: 100,
              maxDelay: 1000,
              backoffMultiplier: 2,
            })
          ).rejects.toThrow();

          // Should not retry regardless of case
          expect(attemptCount).toBe(1);
        }
      ),
      { numRuns: 10 }
    );
  });
});
