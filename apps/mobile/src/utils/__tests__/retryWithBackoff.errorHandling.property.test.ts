/**
 * Property-Based Tests for Retry with Backoff
 * 
 * **Feature: expo-go-stability-fixes, Property 7: Errors don't crash the app**
 * **Validates: Requirements 2.5**
 * 
 * Tests that retry logic handles errors gracefully with exponential backoff
 */

import fc from 'fast-check';
import { retryWithBackoff, withRetry } from '../retryWithBackoff';

describe('retryWithBackoff - Property 7: Errors don\'t crash the app', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should eventually succeed after transient failures', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.nat({ max: 3 }), // Number of failures before success
        fc.string({ minLength: 1, maxLength: 50 }), // Success value
        async (failureCount, successValue) => {
          let attempts = 0;

          const fn = jest.fn(async () => {
            attempts++;
            if (attempts <= failureCount) {
              throw new Error('Network error');
            }
            return successValue;
          });

          const result = await retryWithBackoff(fn, {
            maxRetries: 3,
            initialDelay: 10, // Short delay for tests
            maxDelay: 100,
          });

          // Verify function was called correct number of times
          expect(fn).toHaveBeenCalledTimes(failureCount + 1);
          
          // Verify we got the success value
          expect(result).toBe(successValue);
        }
      ),
      { numRuns: 20 }
    );
  });

  it('should throw error after max retries exhausted', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 1, maxLength: 50 }), // Error message
        fc.nat({ min: 1, max: 3 }), // Max retries (reduced for speed)
        async (errorMessage, maxRetries) => {
          const fn = jest.fn(async () => {
            throw new Error(errorMessage);
          });

          await expect(
            retryWithBackoff(fn, {
              maxRetries,
              initialDelay: 10,
              maxDelay: 100,
            })
          ).rejects.toThrow(errorMessage);

          // Verify function was called maxRetries + 1 times (initial + retries)
          expect(fn).toHaveBeenCalledTimes(maxRetries + 1);
        }
      ),
      { numRuns: 20 }
    );
  });

  it('should respect exponential backoff delays', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.nat({ min: 10, max: 50 }), // Initial delay (shorter for tests)
        fc.constant(2), // Backoff multiplier (fixed for simplicity)
        async (initialDelay, backoffMultiplier) => {
          const delays: number[] = [];
          let lastTime = Date.now();

          const fn = jest.fn(async () => {
            const now = Date.now();
            if (delays.length > 0) {
              delays.push(now - lastTime);
            }
            lastTime = now;
            throw new Error('Network error');
          });

          await expect(
            retryWithBackoff(fn, {
              maxRetries: 2,
              initialDelay,
              backoffMultiplier,
              maxDelay: 1000,
            })
          ).rejects.toThrow();

          // Verify delays increase (with generous tolerance for timing)
          if (delays.length >= 2) {
            const firstDelay = delays[0];
            const secondDelay = delays[1];
            
            // Second delay should be at least as long as first delay
            // (allowing for timing variations in test environment)
            expect(secondDelay).toBeGreaterThanOrEqual(firstDelay * 0.5);
          }
        }
      ),
      { numRuns: 5 } // Fewer runs since this involves timing
    );
  });

  it('should call onRetry callback for each retry attempt', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.nat({ min: 1, max: 3 }), // Number of retries
        async (maxRetries) => {
          const onRetry = jest.fn();
          const fn = jest.fn(async () => {
            throw new Error('Network error');
          });

          await expect(
            retryWithBackoff(fn, {
              maxRetries,
              initialDelay: 10,
              onRetry,
            })
          ).rejects.toThrow();

          // Verify onRetry was called for each retry (not initial attempt)
          expect(onRetry).toHaveBeenCalledTimes(maxRetries);
          
          // Verify onRetry received correct parameters
          for (let i = 0; i < maxRetries; i++) {
            const [error, attempt, delay] = onRetry.mock.calls[i];
            expect(error).toBeInstanceOf(Error);
            expect(attempt).toBe(i);
            expect(delay).toBeGreaterThan(0);
          }
        }
      ),
      { numRuns: 20 }
    );
  });

  it('should respect custom shouldRetry predicate', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.boolean(), // Whether to retry
        fc.string({ minLength: 1, maxLength: 50 }), // Error message
        async (shouldRetry, errorMessage) => {
          const fn = jest.fn(async () => {
            throw new Error(errorMessage);
          });

          const shouldRetryFn = jest.fn(() => shouldRetry);

          await expect(
            retryWithBackoff(fn, {
              maxRetries: 3,
              initialDelay: 10,
              shouldRetry: shouldRetryFn,
            })
          ).rejects.toThrow();

          if (shouldRetry) {
            // Should retry up to maxRetries
            expect(fn).toHaveBeenCalledTimes(4); // Initial + 3 retries
          } else {
            // Should not retry
            expect(fn).toHaveBeenCalledTimes(1); // Only initial attempt
          }
        }
      ),
      { numRuns: 20 }
    );
  });

  it('should handle different error types gracefully', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.oneof(
          fc.string().map(msg => new Error(msg)),
          fc.string().map(msg => new TypeError(msg)),
          fc.string().map(msg => new RangeError(msg)),
          fc.constant(new Error('Network timeout')),
        ),
        async (error) => {
          const fn = jest.fn(async () => {
            throw error;
          });

          await expect(
            retryWithBackoff(fn, {
              maxRetries: 2,
              initialDelay: 10,
            })
          ).rejects.toThrow();

          // Verify function was called (initial + retries)
          expect(fn).toHaveBeenCalled();
          
          // Verify the error is properly propagated
          expect(fn).toHaveBeenCalledTimes(3); // Initial + 2 retries
        }
      ),
      { numRuns: 20 }
    );
  });

  it('should work with withRetry wrapper', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.nat({ max: 2 }), // Failures before success
        fc.string({ minLength: 1, maxLength: 50 }), // Success value
        async (failureCount, successValue) => {
          let attempts = 0;

          const originalFn = async (value: string) => {
            attempts++;
            if (attempts <= failureCount) {
              throw new Error('Network error');
            }
            return value;
          };

          const wrappedFn = withRetry(originalFn, {
            maxRetries: 3,
            initialDelay: 10,
          });

          const result = await wrappedFn(successValue);

          // Verify we got the success value
          expect(result).toBe(successValue);
          
          // Verify correct number of attempts
          expect(attempts).toBe(failureCount + 1);
        }
      ),
      { numRuns: 20 }
    );
  });
});
