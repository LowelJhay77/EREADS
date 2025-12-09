/**
 * Property-based test for useDebouncedFetch hook
 * Feature: expo-go-stability-fixes, Property 1: Debounce prevents rapid fetches
 * Validates: Requirements 1.2
 */

import { renderHook, act, waitFor } from '@testing-library/react-native';
import * as fc from 'fast-check';
import { useDebouncedFetch } from '../useDebouncedFetch';

// Mock the dependencies
jest.mock('../useDataCache', () => ({
  useDataCache: () => ({
    getCached: jest.fn(() => null),
    setCached: jest.fn(),
    clearCache: jest.fn(),
    clearKey: jest.fn(),
    isFresh: jest.fn(() => false),
    getSize: jest.fn(() => 0),
  }),
  DEFAULT_TTL: {
    STUDENTS: 5 * 60 * 1000,
    DASHBOARD: 2 * 60 * 1000,
    PROFILE: 10 * 60 * 1000,
  },
}));

jest.mock('../../utils/memoryMonitor', () => ({
  memoryMonitor: {
    updateCacheSize: jest.fn(),
    logPerformanceWarning: jest.fn(),
  },
}));

describe('useDebouncedFetch - Property 1: Debounce prevents rapid fetches', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  /**
   * Property 1: Debounce prevents rapid fetches
   * For any sequence of focus events within the debounce window,
   * only one fetch should be triggered after the delay period
   */
  it('should trigger only one fetch for rapid calls within debounce window', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate a delay between 100ms and 1000ms
        fc.integer({ min: 100, max: 1000 }),
        // Generate number of rapid calls (2-10)
        fc.integer({ min: 2, max: 10 }),
        async (delay, numCalls) => {
          let fetchCount = 0;
          const mockFetch = jest.fn(async () => {
            fetchCount++;
            return { data: 'test' };
          });

          const { result } = renderHook(() =>
            useDebouncedFetch(mockFetch, {
              delay,
              enabled: true,
            })
          );

          // Make rapid calls within the debounce window
          for (let i = 0; i < numCalls; i++) {
            act(() => {
              result.current.fetch();
            });
            // Small delay between calls (less than debounce delay)
            await act(async () => {
              jest.advanceTimersByTime(Math.floor(delay / (numCalls + 1)));
            });
          }

          // Fast-forward past the debounce delay
          await act(async () => {
            jest.advanceTimersByTime(delay);
          });

          // Wait for any pending promises
          await waitFor(() => {
            expect(fetchCount).toBeLessThanOrEqual(1);
          });

          // Property: Only one fetch should have been triggered
          expect(fetchCount).toBe(1);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should trigger separate fetches when calls are outside debounce window', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate a delay between 100ms and 500ms
        fc.integer({ min: 100, max: 500 }),
        // Generate number of calls (2-5)
        fc.integer({ min: 2, max: 5 }),
        async (delay, numCalls) => {
          let fetchCount = 0;
          const mockFetch = jest.fn(async () => {
            fetchCount++;
            return { data: 'test' };
          });

          const { result } = renderHook(() =>
            useDebouncedFetch(mockFetch, {
              delay,
              enabled: true,
            })
          );

          // Make calls with sufficient delay between them
          for (let i = 0; i < numCalls; i++) {
            act(() => {
              result.current.fetch();
            });

            // Wait for debounce delay plus a bit more
            await act(async () => {
              jest.advanceTimersByTime(delay + 50);
            });

            // Wait for fetch to complete
            await waitFor(() => {
              expect(fetchCount).toBe(i + 1);
            });
          }

          // Property: Each call outside the window should trigger a fetch
          expect(fetchCount).toBe(numCalls);
        }
      ),
      { numRuns: 50 }
    );
  });

  it('should cancel pending fetch when cancel is called', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate a delay between 200ms and 1000ms
        fc.integer({ min: 200, max: 1000 }),
        async (delay) => {
          let fetchCount = 0;
          const mockFetch = jest.fn(async () => {
            fetchCount++;
            return { data: 'test' };
          });

          const { result } = renderHook(() =>
            useDebouncedFetch(mockFetch, {
              delay,
              enabled: true,
            })
          );

          // Start a fetch
          act(() => {
            result.current.fetch();
          });

          // Cancel before debounce completes
          await act(async () => {
            jest.advanceTimersByTime(delay / 2);
          });

          act(() => {
            result.current.cancel();
          });

          // Fast-forward past the original debounce delay
          await act(async () => {
            jest.advanceTimersByTime(delay);
          });

          // Property: Cancelled fetch should not execute
          expect(fetchCount).toBe(0);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should reset debounce timer on each new call', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate a delay between 200ms and 800ms
        fc.integer({ min: 200, max: 800 }),
        // Generate number of interrupting calls (2-5)
        fc.integer({ min: 2, max: 5 }),
        async (delay, numInterrupts) => {
          let fetchCount = 0;
          const mockFetch = jest.fn(async () => {
            fetchCount++;
            return { data: 'test' };
          });

          const { result } = renderHook(() =>
            useDebouncedFetch(mockFetch, {
              delay,
              enabled: true,
            })
          );

          // Make initial call
          act(() => {
            result.current.fetch();
          });

          // Interrupt with new calls before debounce completes
          for (let i = 0; i < numInterrupts; i++) {
            await act(async () => {
              jest.advanceTimersByTime(Math.floor(delay * 0.8));
            });

            act(() => {
              result.current.fetch();
            });
          }

          // Now wait for the full debounce delay
          await act(async () => {
            jest.advanceTimersByTime(delay);
          });

          // Wait for fetch to complete
          await waitFor(() => {
            expect(fetchCount).toBeGreaterThan(0);
          });

          // Property: Only the last call should trigger a fetch
          expect(fetchCount).toBe(1);
        }
      ),
      { numRuns: 50 }
    );
  });
});
