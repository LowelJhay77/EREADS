/**
 * Property-based test for useDebouncedFetch cache freshness
 * Feature: expo-go-stability-fixes, Property 2: Cache returns fresh data within TTL
 * Validates: Requirements 2.2
 */

import { renderHook, act, waitFor } from '@testing-library/react-native';
import * as fc from 'fast-check';
import { useDebouncedFetch } from '../useDebouncedFetch';
import { memoryMonitor } from '../../utils/memoryMonitor';

describe('useDebouncedFetch - Property 2: Cache returns fresh data within TTL', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    memoryMonitor.reset();
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  /**
   * Property 2: Cache returns fresh data within TTL
   * For any cached data entry, querying within the TTL period should return
   * the cached data without triggering a new fetch
   */
  it('should return cached data within TTL without triggering new fetch', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate TTL between 1000ms and 10000ms
        fc.integer({ min: 1000, max: 10000 }),
        // Generate time elapsed within TTL (0% to 90% of TTL)
        fc.double({ min: 0, max: 0.9 }),
        // Generate test data
        fc.string({ minLength: 1, maxLength: 50 }),
        async (ttl, elapsedRatio, testData) => {
          let fetchCount = 0;
          const mockFetch = jest.fn(async () => {
            fetchCount++;
            return { data: testData };
          });

          const cacheKey = 'test-cache-key';

          const { result } = renderHook(() =>
            useDebouncedFetch(mockFetch, {
              delay: 100,
              cacheKey,
              cacheTTL: ttl,
              enabled: true,
            })
          );

          // First fetch - should hit the API
          act(() => {
            result.current.fetch();
          });

          await act(async () => {
            jest.advanceTimersByTime(100);
          });

          await waitFor(() => {
            expect(result.current.data).toEqual({ data: testData });
          });

          expect(fetchCount).toBe(1);

          // Advance time within TTL
          const timeElapsed = Math.floor(ttl * elapsedRatio);
          await act(async () => {
            // Advance by at least 1ms to ensure timers run
            jest.advanceTimersByTime(Math.max(1, timeElapsed));
          });

          // Second fetch - should use cache
          act(() => {
            result.current.fetch();
          });

          await act(async () => {
            jest.advanceTimersByTime(100);
          });

          // Property: Should still have the same data without additional fetch
          await waitFor(() => {
            expect(result.current.data).toEqual({ data: testData });
          });
          expect(fetchCount).toBe(1); // No new fetch
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should trigger new fetch when cache expires after TTL', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate TTL between 1000ms and 5000ms
        fc.integer({ min: 1000, max: 5000 }),
        // Generate test data
        fc.string({ minLength: 1, maxLength: 50 }),
        fc.string({ minLength: 1, maxLength: 50 }),
        async (ttl, testData1, testData2) => {
          // Ensure different data
          if (testData1 === testData2) {
            testData2 = testData1 + '_updated';
          }

          let fetchCount = 0;
          const mockFetch = jest.fn()
            .mockResolvedValueOnce({ data: testData1 })
            .mockResolvedValueOnce({ data: testData2 });

          const cacheKey = 'test-cache-key';

          const { result } = renderHook(() =>
            useDebouncedFetch(mockFetch, {
              delay: 100,
              cacheKey,
              cacheTTL: ttl,
              enabled: true,
            })
          );

          // First fetch
          act(() => {
            result.current.fetch();
          });

          await act(async () => {
            jest.advanceTimersByTime(100);
          });

          await waitFor(() => {
            expect(result.current.data).toEqual({ data: testData1 });
          });

          // Advance time past TTL
          await act(async () => {
            jest.advanceTimersByTime(ttl + 100);
          });

          // Second fetch - cache should be expired
          act(() => {
            result.current.fetch();
          });

          await act(async () => {
            jest.advanceTimersByTime(100);
          });

          await waitFor(() => {
            expect(result.current.data).toEqual({ data: testData2 });
          });

          // Property: Should have triggered a new fetch after TTL expiration
          expect(mockFetch).toHaveBeenCalledTimes(2);
        }
      ),
      { numRuns: 50 }
    );
  });

  it('should use cache for multiple fetches within TTL window', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate TTL between 2000ms and 8000ms
        fc.integer({ min: 2000, max: 8000 }),
        // Generate number of fetches (2-5)
        fc.integer({ min: 2, max: 5 }),
        // Generate test data
        fc.string({ minLength: 1, maxLength: 50 }),
        async (ttl, numFetches, testData) => {
          let fetchCount = 0;
          const mockFetch = jest.fn(async () => {
            fetchCount++;
            return { data: testData };
          });

          const cacheKey = 'test-cache-key';

          const { result } = renderHook(() =>
            useDebouncedFetch(mockFetch, {
              delay: 100,
              cacheKey,
              cacheTTL: ttl,
              enabled: true,
            })
          );

          // First fetch
          act(() => {
            result.current.fetch();
          });

          await act(async () => {
            jest.advanceTimersByTime(100);
          });

          await waitFor(() => {
            expect(result.current.data).toEqual({ data: testData });
          });

          expect(fetchCount).toBe(1);

          // Make multiple fetches within TTL
          const intervalBetweenFetches = Math.floor(ttl / (numFetches + 1));

          for (let i = 0; i < numFetches - 1; i++) {
            await act(async () => {
              jest.advanceTimersByTime(intervalBetweenFetches);
            });

            act(() => {
              result.current.fetch();
            });

            await act(async () => {
              jest.advanceTimersByTime(100);
            });

            // Property: Should still use cached data
            expect(result.current.data).toEqual({ data: testData });
          }

          // Property: Only one fetch should have occurred
          expect(fetchCount).toBe(1);
        }
      ),
      { numRuns: 50 }
    );
  });

  it('should bypass cache when refetch is called', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate TTL between 2000ms and 8000ms
        fc.integer({ min: 2000, max: 8000 }),
        // Generate test data
        fc.string({ minLength: 1, maxLength: 50 }),
        fc.string({ minLength: 1, maxLength: 50 }),
        async (ttl, testData1, testData2) => {
          // Ensure different data
          if (testData1 === testData2) {
            testData2 = testData1 + '_updated';
          }

          const mockFetch = jest.fn()
            .mockResolvedValueOnce({ data: testData1 })
            .mockResolvedValueOnce({ data: testData2 });

          const cacheKey = 'test-cache-key';

          const { result } = renderHook(() =>
            useDebouncedFetch(mockFetch, {
              delay: 100,
              cacheKey,
              cacheTTL: ttl,
              enabled: true,
            })
          );

          // First fetch
          act(() => {
            result.current.fetch();
          });

          await act(async () => {
            jest.advanceTimersByTime(100);
          });

          await waitFor(() => {
            expect(result.current.data).toEqual({ data: testData1 });
          });

          // Advance time within TTL (cache should still be fresh)
          await act(async () => {
            jest.advanceTimersByTime(ttl / 2);
          });

          // Call refetch - should bypass cache
          act(() => {
            result.current.refetch();
          });

          await waitFor(() => {
            expect(result.current.data).toEqual({ data: testData2 });
          });

          // Property: refetch should bypass cache and trigger new fetch
          expect(mockFetch).toHaveBeenCalledTimes(2);
        }
      ),
      { numRuns: 50 }
    );
  });

  it('should not use cache when cacheKey is not provided', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate number of fetches (2-5)
        fc.integer({ min: 2, max: 5 }),
        // Generate test data
        fc.string({ minLength: 1, maxLength: 50 }),
        async (numFetches, testData) => {
          let fetchCount = 0;
          const mockFetch = jest.fn(async () => {
            fetchCount++;
            return { data: testData };
          });

          const { result } = renderHook(() =>
            useDebouncedFetch(mockFetch, {
              delay: 100,
              // No cacheKey provided
              enabled: true,
            })
          );

          // Make multiple fetches
          for (let i = 0; i < numFetches; i++) {
            act(() => {
              result.current.fetch();
            });

            await act(async () => {
              jest.advanceTimersByTime(100);
            });

            await waitFor(() => {
              expect(result.current.data).toEqual({ data: testData });
            });
          }

          // Property: Without cacheKey, each fetch should trigger the API
          expect(fetchCount).toBe(numFetches);
        }
      ),
      { numRuns: 50 }
    );
  });
});
