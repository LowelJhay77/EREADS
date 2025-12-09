/**
 * Property Test: Network errors trigger retry with backoff
 * Feature: session-persistence, Property 11: Network errors trigger retry with backoff
 * Validates: Requirements 5.1
 */

import fc from 'fast-check';
import { retryWithBackoff, sleep } from '../retryHelper';

describe('Property 11: Network errors trigger retry with backoff', () => {
  it('should retry operations that fail with network errors', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 1, max: 3 }), // Number of failures before success
        fc.integer({ min: 100, max: 500 }), // Initial delay
        async (failuresBeforeSuccess, initialDelay) => {
          let attemptCount = 0;
          const networkErrors = [
            new Error('Network request failed'),
            new Error('Connection timeout'),
            new Error('ECONNREFUSED'),
            new Error('Failed to fetch'),
          ];

          const operation = async () => {
            attemptCount++;
            if (attemptCount <= failuresBeforeSuccess) {
              // Throw a random network error
              const errorIndex = attemptCount % networkErrors.length;
              throw networkErrors[errorIndex];
            }
            return 'success';
          };

          const result = await retryWithBackoff(operation, {
            maxAttempts: 5,
            initialDelay,
            maxDelay: 2000,
            backoffMultiplier: 2,
          });

          // Should eventually succeed after retries
          expect(result).toBe('success');
          // Should have attempted the operation failuresBeforeSuccess + 1 times
          expect(attemptCount).toBe(failuresBeforeSuccess + 1);
        }
      ),
      { numRuns: 10 }
    );
  });

  it('should apply exponential backoff between retry attempts', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 100, max: 300 }), // Initial delay
        fc.integer({ min: 2, max: 3 }), // Backoff multiplier
        async (initialDelay, backoffMultiplier) => {
          const attemptTimes: number[] = [];
          let attemptCount = 0;

          const operation = async () => {
            attemptTimes.push(Date.now());
            attemptCount++;
            if (attemptCount < 3) {
              throw new Error('Network timeout');
            }
            return 'success';
          };

          await retryWithBackoff(operation, {
            maxAttempts: 3,
            initialDelay,
            maxDelay: 10000,
            backoffMultiplier,
          });

          // Should have 3 attempts
          expect(attemptTimes.length).toBe(3);

          // Check that delays increase exponentially
          if (attemptTimes.length >= 2) {
            const firstDelay = attemptTimes[1] - attemptTimes[0];
            // First delay should be approximately initialDelay (with some tolerance)
            expect(firstDelay).toBeGreaterThanOrEqual(initialDelay * 0.8);
          }

          if (attemptTimes.length >= 3) {
            const secondDelay = attemptTimes[2] - attemptTimes[1];
            const expectedSecondDelay = initialDelay * backoffMultiplier;
            // Second delay should be approximately initialDelay * backoffMultiplier
            expect(secondDelay).toBeGreaterThanOrEqual(expectedSecondDelay * 0.8);
          }
        }
      ),
      { numRuns: 10 }
    );
  });

  it('should respect maxDelay configuration', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 100, max: 200 }), // Initial delay
        fc.integer({ min: 500, max: 1000 }), // Max delay
        async (initialDelay, maxDelay) => {
          const attemptTimes: number[] = [];
          let attemptCount = 0;

          const operation = async () => {
            attemptTimes.push(Date.now());
            attemptCount++;
            if (attemptCount < 4) {
              throw new Error('Network error');
            }
            return 'success';
          };

          await retryWithBackoff(operation, {
            maxAttempts: 4,
            initialDelay,
            maxDelay,
            backoffMultiplier: 3, // High multiplier to test max delay cap
          });

          // Check that no delay exceeds maxDelay
          for (let i = 1; i < attemptTimes.length; i++) {
            const delay = attemptTimes[i] - attemptTimes[i - 1];
            // Allow some tolerance for execution time
            expect(delay).toBeLessThanOrEqual(maxDelay * 1.5);
          }
        }
      ),
      { numRuns: 10 }
    );
  });

  it('should throw error after maxAttempts is exhausted', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 1, max: 3 }), // Max attempts
        async (maxAttempts) => {
          let attemptCount = 0;

          const operation = async () => {
            attemptCount++;
            throw new Error('Network timeout');
          };

          await expect(
            retryWithBackoff(operation, {
              maxAttempts,
              initialDelay: 50,
              maxDelay: 200,
              backoffMultiplier: 2,
            })
          ).rejects.toThrow('Network timeout');

          // Should have attempted exactly maxAttempts times
          expect(attemptCount).toBe(maxAttempts);
        }
      ),
      { numRuns: 10 }
    );
  });
});
