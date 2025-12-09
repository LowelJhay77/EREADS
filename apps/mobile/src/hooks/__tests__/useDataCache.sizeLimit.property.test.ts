/**
 * Property-based test for cache size limits
 * Feature: expo-go-stability-fixes, Property 9: Cache respects size limits
 * Validates: Requirements 3.4
 */

import { renderHook, act } from '@testing-library/react-native';
import { useDataCache } from '../useDataCache';
import fc from 'fast-check';

describe('useDataCache - Property 9: Cache respects size limits', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should never exceed max size when adding entries', () => {
    fc.assert(
      fc.property(
        fc.array(fc.tuple(fc.string(), fc.anything()), { minLength: 1, maxLength: 100 }),
        fc.integer({ min: 1, max: 20 }),
        (entries, maxSize) => {
          const { result } = renderHook(() => useDataCache<any>(5000, maxSize));

          // Add all entries
          act(() => {
            entries.forEach(([key, value]) => {
              result.current.setCached(key, value);
            });
          });

          // Cache size should never exceed maxSize
          const actualSize = result.current.getSize();
          expect(actualSize).toBeLessThanOrEqual(maxSize);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should evict oldest entries when cache is full', () => {
    fc.assert(
      fc.property(
        fc.array(fc.string(), { minLength: 10, maxLength: 30 }),
        fc.integer({ min: 3, max: 10 }),
        (keys, maxSize) => {
          // Use unique keys
          const uniqueKeys = Array.from(new Set(keys));
          if (uniqueKeys.length < maxSize + 2) return; // Skip if not enough unique keys

          const { result } = renderHook(() => useDataCache<string>(5000, maxSize));

          // Add entries up to maxSize
          act(() => {
            for (let i = 0; i < maxSize; i++) {
              result.current.setCached(uniqueKeys[i], `value-${i}`);
            }
          });

          // Verify cache is at max size
          expect(result.current.getSize()).toBe(maxSize);

          // Add one more entry
          act(() => {
            result.current.setCached(uniqueKeys[maxSize], `value-${maxSize}`);
          });

          // Cache should still be at max size
          expect(result.current.getSize()).toBe(maxSize);

          // Oldest entry should be evicted (first key should not be in cache)
          const oldestValue = result.current.getCached(uniqueKeys[0]);
          expect(oldestValue).toBeNull();

          // Newest entry should be in cache
          const newestValue = result.current.getCached(uniqueKeys[maxSize]);
          expect(newestValue).toBe(`value-${maxSize}`);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should maintain size limit after multiple operations', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            operation: fc.constantFrom('add', 'get', 'clear'),
            key: fc.string(),
            value: fc.anything(),
          }),
          { minLength: 10, maxLength: 50 }
        ),
        fc.integer({ min: 5, max: 15 }),
        (operations, maxSize) => {
          const { result } = renderHook(() => useDataCache<any>(5000, maxSize));

          act(() => {
            operations.forEach(op => {
              switch (op.operation) {
                case 'add':
                  result.current.setCached(op.key, op.value);
                  break;
                case 'get':
                  result.current.getCached(op.key);
                  break;
                case 'clear':
                  result.current.clearKey(op.key);
                  break;
              }

              // After each operation, size should not exceed maxSize
              expect(result.current.getSize()).toBeLessThanOrEqual(maxSize);
            });
          });
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should respect size limit when updating existing keys', () => {
    fc.assert(
      fc.property(
        fc.array(fc.string(), { minLength: 5, maxLength: 15 }),
        fc.integer({ min: 3, max: 10 }),
        fc.array(fc.anything(), { minLength: 5, maxLength: 15 }),
        (keys, maxSize, values) => {
          const uniqueKeys = Array.from(new Set(keys));
          if (uniqueKeys.length < maxSize) return; // Skip if not enough unique keys

          const { result } = renderHook(() => useDataCache<any>(5000, maxSize));

          // Fill cache to max size
          act(() => {
            for (let i = 0; i < maxSize; i++) {
              result.current.setCached(uniqueKeys[i], values[i % values.length]);
            }
          });

          expect(result.current.getSize()).toBe(maxSize);

          // Update existing keys (should not increase size)
          act(() => {
            for (let i = 0; i < Math.min(maxSize, values.length); i++) {
              result.current.setCached(uniqueKeys[i], values[i]);
            }
          });

          // Size should remain at maxSize
          expect(result.current.getSize()).toBe(maxSize);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should evict multiple entries when needed', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 5, max: 15 }),
        fc.integer({ min: 1, max: 5 }),
        (maxSize, evictCount) => {
          const { result } = renderHook(() => useDataCache<string>(5000, maxSize));

          // Fill cache
          act(() => {
            for (let i = 0; i < maxSize; i++) {
              result.current.setCached(`key-${i}`, `value-${i}`);
            }
          });

          expect(result.current.getSize()).toBe(maxSize);

          // Evict multiple entries
          act(() => {
            result.current.evictOldest(evictCount);
          });

          // Size should be reduced by evictCount
          const expectedSize = Math.max(0, maxSize - evictCount);
          expect(result.current.getSize()).toBe(expectedSize);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle edge case of maxSize = 1', () => {
    fc.assert(
      fc.property(
        fc.array(fc.tuple(fc.string(), fc.anything()), { minLength: 2, maxLength: 10 }),
        (entries) => {
          const uniqueEntries = Array.from(
            new Map(entries.map(([k, v]) => [k, v])).entries()
          );
          if (uniqueEntries.length < 2) return; // Skip if not enough unique entries

          const { result } = renderHook(() => useDataCache<any>(5000, 1));

          // Add multiple entries
          act(() => {
            uniqueEntries.forEach(([key, value]) => {
              result.current.setCached(key, value);
            });
          });

          // Cache should only contain 1 entry (the last one)
          expect(result.current.getSize()).toBe(1);

          // Only the last entry should be retrievable
          const lastEntry = uniqueEntries[uniqueEntries.length - 1];
          const cachedValue = result.current.getCached(lastEntry[0]);
          expect(cachedValue).toBe(lastEntry[1]);
        }
      ),
      { numRuns: 100 }
    );
  });
});
