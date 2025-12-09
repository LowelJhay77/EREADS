import { useState, useEffect, useCallback, useRef } from 'react';
import { useDataCache, DEFAULT_TTL } from './useDataCache';
import { memoryMonitor } from '../utils/memoryMonitor';
import { retryWithBackoff, RetryOptions } from '../utils/retryWithBackoff';

/**
 * Options for debounced fetch hook
 */
export interface DebouncedFetchOptions {
  delay: number;
  cacheKey?: string;
  cacheTTL?: number;
  enabled?: boolean;
  retryOptions?: RetryOptions;
}

/**
 * Debounced fetch hook result
 */
export interface DebouncedFetchHook<T> {
  data: T | null;
  loading: boolean;
  error: Error | null;
  fetch: () => void;
  cancel: () => void;
  refetch: () => void;
}

/**
 * Debounced fetch hook with automatic caching
 * Prevents rapid successive queries and caches results
 * 
 * @param fetchFn - Async function to fetch data
 * @param options - Configuration options
 * @returns Fetch state and control functions
 */
export function useDebouncedFetch<T>(
  fetchFn: () => Promise<T>,
  options: DebouncedFetchOptions
): DebouncedFetchHook<T> {
  const { 
    delay, 
    cacheKey, 
    cacheTTL = DEFAULT_TTL.STUDENTS, 
    enabled = true,
    retryOptions = { maxRetries: 3, initialDelay: 1000 }
  } = options;

  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const cache = useDataCache<T>(cacheTTL);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fetchFnRef = useRef(fetchFn);
  const isMountedRef = useRef(true);

  // Update fetch function ref
  useEffect(() => {
    fetchFnRef.current = fetchFn;
  }, [fetchFn]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      isMountedRef.current = false;
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  /**
   * Execute fetch with caching
   */
  const executeFetch = useCallback(async () => {
    if (!enabled) return;

    const startTime = Date.now();

    try {
      // Check cache first
      if (cacheKey) {
        const cached = cache.getCached(cacheKey);
        if (cached !== null) {
          if (isMountedRef.current) {
            setData(cached);
            setError(null);
          }
          return;
        }
      }

      setLoading(true);
      setError(null);

      // Execute fetch with retry logic
      const result = await retryWithBackoff(
        () => fetchFnRef.current(),
        {
          ...retryOptions,
          onRetry: (error, attempt, delay) => {
            console.log(`[useDebouncedFetch] Retry attempt ${attempt + 1} after ${delay}ms`);
            if (retryOptions.onRetry) {
              retryOptions.onRetry(error, attempt, delay);
            }
          },
        }
      );

      if (isMountedRef.current) {
        setData(result);
        setError(null);

        // Cache the result
        if (cacheKey) {
          cache.setCached(cacheKey, result, cacheTTL);
          
          // Update memory monitor
          memoryMonitor.updateCacheSize(cache.getSize());
        }
      }

      // Log performance
      const duration = Date.now() - startTime;
      memoryMonitor.logPerformanceWarning('Fetch operation', duration, 1000);
    } catch (err) {
      if (isMountedRef.current) {
        setError(err as Error);
        console.error('[useDebouncedFetch] Fetch error:', err);
      }
    } finally {
      if (isMountedRef.current) {
        setLoading(false);
      }
    }
  }, [enabled, cacheKey, cache, cacheTTL]);

  /**
   * Debounced fetch function
   */
  const fetch = useCallback(() => {
    if (!enabled) return;

    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    timeoutRef.current = setTimeout(() => {
      executeFetch();
    }, delay);
  }, [delay, executeFetch, enabled]);

  /**
   * Cancel pending fetch
   */
  const cancel = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  /**
   * Force refetch (bypass cache and debounce)
   */
  const refetch = useCallback(() => {
    if (!enabled) return;

    // Clear cache for this key
    if (cacheKey) {
      cache.clearKey(cacheKey);
    }

    // Cancel any pending debounced fetch
    cancel();

    // Execute immediately
    executeFetch();
  }, [enabled, cacheKey, cache, cancel, executeFetch]);

  return {
    data,
    loading,
    error,
    fetch,
    cancel,
    refetch,
  };
}
