import { useRef, useCallback, useEffect } from 'react';
import { memoryMonitor } from '../utils/memoryMonitor';

/**
 * Cache entry with data, timestamp, and TTL
 */
interface CacheEntry<T> {
  data: T;
  timestamp: number;
  ttl: number;
}

/**
 * Data cache hook interface
 */
export interface DataCacheHook<T> {
  getCached: (key: string) => T | null;
  setCached: (key: string, data: T, ttl?: number) => void;
  clearCache: () => void;
  clearKey: (key: string) => void;
  isFresh: (key: string) => boolean;
  getSize: () => number;
  evictOldest: (count?: number) => void;
}

/**
 * Default TTL values (in milliseconds)
 */
export const DEFAULT_TTL = {
  STUDENTS: 5 * 60 * 1000, // 5 minutes
  DASHBOARD: 2 * 60 * 1000, // 2 minutes
  PROFILE: 10 * 60 * 1000, // 10 minutes
};

/**
 * Data cache hook with TTL support and automatic memory management
 * Stores fetched data with expiration times to avoid redundant queries
 * Integrates with memory monitor for automatic cache clearing on low memory
 * 
 * @param defaultTTL - Default time-to-live in milliseconds (default: 5 minutes)
 * @param maxSize - Maximum number of cache entries (default: 50)
 * @returns Cache management functions
 */
export function useDataCache<T>(
  defaultTTL: number = DEFAULT_TTL.STUDENTS,
  maxSize: number = 50
): DataCacheHook<T> {
  const cacheRef = useRef<Map<string, CacheEntry<T>>>(new Map());

  /**
   * Update memory monitor with current cache size
   */
  const updateMemoryMonitor = useCallback(() => {
    memoryMonitor.updateCacheSize(cacheRef.current.size);
  }, []);

  /**
   * Evict oldest cache entries
   */
  const evictOldest = useCallback((count: number = 1): void => {
    const entries = Array.from(cacheRef.current.entries());
    
    // Sort by timestamp (oldest first)
    entries.sort((a, b) => a[1].timestamp - b[1].timestamp);
    
    // Remove oldest entries
    for (let i = 0; i < Math.min(count, entries.length); i++) {
      cacheRef.current.delete(entries[i][0]);
    }
    
    updateMemoryMonitor();
  }, [updateMemoryMonitor]);

  /**
   * Clear expired entries
   */
  const clearExpired = useCallback((): void => {
    const now = Date.now();
    const keysToDelete: string[] = [];
    
    cacheRef.current.forEach((entry, key) => {
      const age = now - entry.timestamp;
      if (age > entry.ttl) {
        keysToDelete.push(key);
      }
    });
    
    keysToDelete.forEach(key => cacheRef.current.delete(key));
    
    if (keysToDelete.length > 0) {
      updateMemoryMonitor();
    }
  }, [updateMemoryMonitor]);

  /**
   * Get cached data if it exists and is fresh
   */
  const getCached = useCallback((key: string): T | null => {
    const entry = cacheRef.current.get(key);
    
    if (!entry) {
      return null;
    }

    const now = Date.now();
    const age = now - entry.timestamp;

    // Check if cache entry is still fresh
    if (age > entry.ttl) {
      cacheRef.current.delete(key);
      updateMemoryMonitor();
      return null;
    }

    return entry.data;
  }, [updateMemoryMonitor]);

  /**
   * Set cached data with optional TTL
   * Enforces max size limit with LRU eviction policy
   */
  const setCached = useCallback((key: string, data: T, ttl?: number): void => {
    // Clear expired entries first
    clearExpired();
    
    // Enforce max size by evicting oldest entries
    if (cacheRef.current.size >= maxSize && !cacheRef.current.has(key)) {
      evictOldest(1);
    }

    cacheRef.current.set(key, {
      data,
      timestamp: Date.now(),
      ttl: ttl || defaultTTL,
    });
    
    updateMemoryMonitor();
  }, [defaultTTL, maxSize, clearExpired, evictOldest, updateMemoryMonitor]);

  /**
   * Clear all cache entries
   */
  const clearCache = useCallback((): void => {
    cacheRef.current.clear();
    updateMemoryMonitor();
  }, [updateMemoryMonitor]);

  /**
   * Clear specific cache key
   */
  const clearKey = useCallback((key: string): void => {
    cacheRef.current.delete(key);
    updateMemoryMonitor();
  }, [updateMemoryMonitor]);

  /**
   * Check if cache entry is fresh
   */
  const isFresh = useCallback((key: string): boolean => {
    const entry = cacheRef.current.get(key);
    
    if (!entry) {
      return false;
    }

    const now = Date.now();
    const age = now - entry.timestamp;

    return age <= entry.ttl;
  }, []);

  /**
   * Get current cache size
   */
  const getSize = useCallback((): number => {
    return cacheRef.current.size;
  }, []);

  /**
   * Set up automatic cache clearing on low memory
   */
  useEffect(() => {
    const unsubscribe = memoryMonitor.onLowMemory(() => {
      console.log('[useDataCache] Low memory detected, clearing cache');
      clearCache();
    });

    // Initial memory monitor update
    updateMemoryMonitor();

    return unsubscribe;
  }, [clearCache, updateMemoryMonitor]);

  return {
    getCached,
    setCached,
    clearCache,
    clearKey,
    isFresh,
    getSize,
    evictOldest,
  };
}
