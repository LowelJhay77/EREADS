/**
 * Memory monitoring utility for detecting low memory conditions
 * Note: React Native doesn't provide direct memory access APIs
 * This is a simplified implementation that tracks cache sizes and provides warnings
 */

export interface MemoryStats {
  cacheSize: number;
  warningThreshold: number;
  criticalThreshold: number;
  isLowMemory: boolean;
  percentage: number;
}

/**
 * Memory thresholds (in number of cache entries)
 */
export const MEMORY_THRESHOLDS = {
  WARNING: 40, // 80% of max cache size (50)
  CRITICAL: 45, // 90% of max cache size (50)
  CLEAR_TRIGGER: 42, // 85% of max cache size (50)
  MAX_SIZE: 50, // Maximum cache size
};

/**
 * Memory monitor class with threshold detection
 */
class MemoryMonitor {
  private lowMemoryCallbacks: Array<() => void> = [];
  private cacheSize: number = 0;
  private maxSize: number = MEMORY_THRESHOLDS.MAX_SIZE;

  /**
   * Update current cache size and trigger callbacks if needed
   */
  updateCacheSize(size: number): void {
    const wasLowMemory = this.isLowMemory();
    this.cacheSize = size;
    const isNowLowMemory = this.isLowMemory();

    // Trigger callbacks if we just entered low memory state
    if (!wasLowMemory && isNowLowMemory) {
      this.triggerLowMemoryCallbacks();
    }

    // Log warning if we hit warning threshold
    if (size >= MEMORY_THRESHOLDS.WARNING && size < MEMORY_THRESHOLDS.CRITICAL) {
      console.warn(
        `[MemoryMonitor] Warning: Cache size (${size}) approaching limit (${this.maxSize})`
      );
    }

    // Log critical warning if we hit critical threshold
    if (size >= MEMORY_THRESHOLDS.CRITICAL) {
      console.error(
        `[MemoryMonitor] Critical: Cache size (${size}) near limit (${this.maxSize})`
      );
    }
  }

  /**
   * Get current memory stats
   */
  getStats(): MemoryStats {
    return {
      cacheSize: this.cacheSize,
      warningThreshold: MEMORY_THRESHOLDS.WARNING,
      criticalThreshold: MEMORY_THRESHOLDS.CRITICAL,
      isLowMemory: this.isLowMemory(),
      percentage: Math.round((this.cacheSize / this.maxSize) * 100),
    };
  }

  /**
   * Check if memory is low (at or above clear trigger threshold)
   */
  isLowMemory(): boolean {
    return this.cacheSize >= MEMORY_THRESHOLDS.CLEAR_TRIGGER;
  }

  /**
   * Check if cache size exceeds warning threshold
   */
  isWarningLevel(): boolean {
    return this.cacheSize >= MEMORY_THRESHOLDS.WARNING;
  }

  /**
   * Check if cache size exceeds critical threshold
   */
  isCriticalLevel(): boolean {
    return this.cacheSize >= MEMORY_THRESHOLDS.CRITICAL;
  }

  /**
   * Register callback for low memory events
   */
  onLowMemory(callback: () => void): () => void {
    this.lowMemoryCallbacks.push(callback);

    // Return unsubscribe function
    return () => {
      const index = this.lowMemoryCallbacks.indexOf(callback);
      if (index > -1) {
        this.lowMemoryCallbacks.splice(index, 1);
      }
    };
  }

  /**
   * Trigger all low memory callbacks
   */
  private triggerLowMemoryCallbacks(): void {
    console.warn('[MemoryMonitor] Low memory detected, triggering callbacks');
    this.lowMemoryCallbacks.forEach(callback => {
      try {
        callback();
      } catch (error) {
        console.error('[MemoryMonitor] Error in low memory callback:', error);
      }
    });
  }

  /**
   * Log performance warning
   */
  logPerformanceWarning(operation: string, duration: number, threshold: number = 1000): void {
    if (duration > threshold) {
      console.warn(
        `[MemoryMonitor] Performance warning: ${operation} took ${duration}ms (threshold: ${threshold}ms)`
      );
    }
  }

  /**
   * Log memory usage
   */
  logMemoryUsage(): void {
    const stats = this.getStats();
    console.log('[MemoryMonitor] Memory stats:', {
      cacheSize: stats.cacheSize,
      warningThreshold: stats.warningThreshold,
      criticalThreshold: stats.criticalThreshold,
      isLowMemory: stats.isLowMemory,
      percentage: `${stats.percentage}%`,
    });
  }

  /**
   * Reset cache size tracking and clear all callbacks
   */
  reset(): void {
    this.cacheSize = 0;
    this.lowMemoryCallbacks = [];
  }

  /**
   * Set cache size directly (for testing purposes)
   */
  setCacheSize(size: number): void {
    this.updateCacheSize(size);
  }
}

// Export singleton instance
export const memoryMonitor = new MemoryMonitor();
