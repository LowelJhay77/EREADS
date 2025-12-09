/**
 * Property-based tests for useDataCache hook
 * 
 * **Property 2: Cache returns fresh data within TTL**
 * For any cached data entry, querying within the TTL period
 * should return the cached data without triggering a new fetch
 * 
 * **Validates: Requirements 2.2**
 */

import { renderHook, act } from '@testing-library/react-native';
import { useDataCache, DEFAULT_TTL } from '../useDataCache';

describe('useDataCache - Property 2: Cache returns fresh data within TTL', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  it('should return cached data within TTL period', () => {
    const ttl = 5000; // 5 seconds
    const { result } = renderHook(() => useDataCache<string>(ttl));

    const key = 'test-key';
    const data = 'test-data';

    // Set cached data
    act(() => {
      result.current.setCached(key, data);
    });

    // Immediately retrieve - should return cached data
    const cached = result.current.getCached(key);
    expect(cached).toBe(data);

    // Advance time within TTL
    act(() => {
      jest.advanceTimersByTime(3000); // 3 seconds
    });

    // Should still return cached data
    const stillCached = result.current.getCached(key);
    expect(stillCached).toBe(data);
  });

  it('should return null for expired cache entries', () => {
    const ttl = 5000; // 5 seconds
    const { result } = renderHook(() => useDataCache<string>(ttl));

    const key = 'test-key';
    const data = 'test-data';

    // Set cached data
    act(() => {
      result.current.setCached(key, data);
    });

    // Advance time beyond TTL
    act(() => {
      jest.advanceTimersByTime(6000); // 6 seconds
    });

    // Should return null (expired)
    const expired = result.current.getCached(key);
    expect(expired).toBeNull();
  });

  it('should correctly report freshness status', () => {
    const ttl = 5000;
    const { result } = renderHook(() => useDataCache<string>(ttl));

    const key = 'test-key';
    const data = 'test-data';

    // Set cached data
    act(() => {
      result.current.setCached(key, data);
    });

    // Should be fresh immediately
    expect(result.current.isFresh(key)).toBe(true);

    // Advance time within TTL
    act(() => {
      jest.advanceTimersByTime(3000);
    });

    // Should still be fresh
    expect(result.current.isFresh(key)).toBe(true);

    // Advance time beyond TTL
    act(() => {
      jest.advanceTimersByTime(3000);
    });

    // Should no longer be fresh
    expect(result.current.isFresh(key)).toBe(false);
  });

  it('should support custom TTL per cache entry', () => {
    const defaultTTL = 5000;
    const { result } = renderHook(() => useDataCache<string>(defaultTTL));

    const key1 = 'short-ttl';
    const key2 = 'long-ttl';
    const data = 'test-data';

    // Set with different TTLs
    act(() => {
      result.current.setCached(key1, data, 2000); // 2 seconds
      result.current.setCached(key2, data, 10000); // 10 seconds
    });

    // Advance time to 3 seconds
    act(() => {
      jest.advanceTimersByTime(3000);
    });

    // Short TTL should be expired
    expect(result.current.getCached(key1)).toBeNull();

    // Long TTL should still be fresh
    expect(result.current.getCached(key2)).toBe(data);
  });

  it('should clear all cache entries', () => {
    const { result } = renderHook(() => useDataCache<string>());

    // Set multiple cache entries
    act(() => {
      result.current.setCached('key1', 'data1');
      result.current.setCached('key2', 'data2');
      result.current.setCached('key3', 'data3');
    });

    expect(result.current.getSize()).toBe(3);

    // Clear cache
    act(() => {
      result.current.clearCache();
    });

    expect(result.current.getSize()).toBe(0);
    expect(result.current.getCached('key1')).toBeNull();
    expect(result.current.getCached('key2')).toBeNull();
    expect(result.current.getCached('key3')).toBeNull();
  });

  it('should clear specific cache key', () => {
    const { result } = renderHook(() => useDataCache<string>());

    // Set multiple cache entries
    act(() => {
      result.current.setCached('key1', 'data1');
      result.current.setCached('key2', 'data2');
    });

    // Clear specific key
    act(() => {
      result.current.clearKey('key1');
    });

    expect(result.current.getCached('key1')).toBeNull();
    expect(result.current.getCached('key2')).toBe('data2');
    expect(result.current.getSize()).toBe(1);
  });

  it('should enforce max cache size by evicting oldest entries', () => {
    const maxSize = 3;
    const { result } = renderHook(() => useDataCache<string>(DEFAULT_TTL.STUDENTS, maxSize));

    // Add entries up to max size
    act(() => {
      result.current.setCached('key1', 'data1');
      result.current.setCached('key2', 'data2');
      result.current.setCached('key3', 'data3');
    });

    expect(result.current.getSize()).toBe(3);

    // Add one more entry (should evict oldest)
    act(() => {
      result.current.setCached('key4', 'data4');
    });

    expect(result.current.getSize()).toBe(3);
    expect(result.current.getCached('key1')).toBeNull(); // Oldest evicted
    expect(result.current.getCached('key4')).toBe('data4'); // Newest present
  });

  it('should handle complex data types', () => {
    interface TestData {
      id: number;
      name: string;
      items: string[];
    }

    const { result } = renderHook(() => useDataCache<TestData>());

    const complexData: TestData = {
      id: 1,
      name: 'Test',
      items: ['a', 'b', 'c'],
    };

    act(() => {
      result.current.setCached('complex', complexData);
    });

    const cached = result.current.getCached('complex');
    expect(cached).toEqual(complexData);
  });

  it('should return null for non-existent keys', () => {
    const { result } = renderHook(() => useDataCache<string>());

    const cached = result.current.getCached('non-existent');
    expect(cached).toBeNull();
  });

  it('should report non-existent keys as not fresh', () => {
    const { result } = renderHook(() => useDataCache<string>());

    expect(result.current.isFresh('non-existent')).toBe(false);
  });
});
