/**
 * Performance logging utility for monitoring renders, slow operations, and memory usage
 * Integrates with memory monitor to provide comprehensive performance insights
 */

import { memoryMonitor } from './memoryMonitor';

/**
 * Performance thresholds (in milliseconds)
 */
export const PERFORMANCE_THRESHOLDS = {
  RENDER: 16, // ~60fps target
  SLOW_RENDER: 100, // Noticeable lag
  FETCH: 1000, // Network operations
  NAVIGATION: 300, // Screen transitions
  IMAGE_LOAD: 2000, // Image loading
};

/**
 * Performance log entry
 */
export interface PerformanceLogEntry {
  operation: string;
  duration: number;
  threshold: number;
  timestamp: number;
  metadata?: Record<string, any>;
}

/**
 * Performance logger class
 */
class PerformanceLogger {
  private logs: PerformanceLogEntry[] = [];
  private maxLogs: number = 100;
  private timers: Map<string, number> = new Map();

  /**
   * Start timing an operation
   */
  startTimer(operation: string): void {
    this.timers.set(operation, Date.now());
  }

  /**
   * End timing an operation and log if it exceeds threshold
   */
  endTimer(
    operation: string,
    threshold: number = PERFORMANCE_THRESHOLDS.RENDER,
    metadata?: Record<string, any>
  ): number {
    const startTime = this.timers.get(operation);
    
    if (!startTime) {
      console.warn(`[PerformanceLogger] No start time found for operation: ${operation}`);
      return 0;
    }

    const duration = Date.now() - startTime;
    this.timers.delete(operation);

    // Log if duration exceeds threshold
    if (duration > threshold) {
      this.logSlowOperation(operation, duration, threshold, metadata);
    }

    return duration;
  }

  /**
   * Log a slow operation
   */
  logSlowOperation(
    operation: string,
    duration: number,
    threshold: number,
    metadata?: Record<string, any>
  ): void {
    const entry: PerformanceLogEntry = {
      operation,
      duration,
      threshold,
      timestamp: Date.now(),
      metadata,
    };

    this.logs.push(entry);

    // Trim logs if exceeding max size
    if (this.logs.length > this.maxLogs) {
      this.logs.shift();
    }

    // Log to console
    console.warn(
      `[PerformanceLogger] Slow operation detected: ${operation} took ${duration}ms (threshold: ${threshold}ms)`,
      metadata ? metadata : ''
    );
  }

  /**
   * Monitor render performance
   */
  logRender(componentName: string, duration: number): void {
    if (duration > PERFORMANCE_THRESHOLDS.RENDER) {
      this.logSlowOperation(
        `Render: ${componentName}`,
        duration,
        PERFORMANCE_THRESHOLDS.RENDER,
        { type: 'render', component: componentName }
      );
    }
  }

  /**
   * Monitor navigation performance
   */
  logNavigation(from: string, to: string, duration: number): void {
    if (duration > PERFORMANCE_THRESHOLDS.NAVIGATION) {
      this.logSlowOperation(
        `Navigation: ${from} -> ${to}`,
        duration,
        PERFORMANCE_THRESHOLDS.NAVIGATION,
        { type: 'navigation', from, to }
      );
    }
  }

  /**
   * Monitor fetch performance
   */
  logFetch(endpoint: string, duration: number): void {
    if (duration > PERFORMANCE_THRESHOLDS.FETCH) {
      this.logSlowOperation(
        `Fetch: ${endpoint}`,
        duration,
        PERFORMANCE_THRESHOLDS.FETCH,
        { type: 'fetch', endpoint }
      );
    }
  }

  /**
   * Monitor image load performance
   */
  logImageLoad(uri: string, duration: number): void {
    if (duration > PERFORMANCE_THRESHOLDS.IMAGE_LOAD) {
      this.logSlowOperation(
        `Image Load: ${uri}`,
        duration,
        PERFORMANCE_THRESHOLDS.IMAGE_LOAD,
        { type: 'image', uri }
      );
    }
  }

  /**
   * Log memory usage with current stats
   */
  logMemoryUsage(): void {
    const stats = memoryMonitor.getStats();
    
    console.log('[PerformanceLogger] Memory usage:', {
      cacheSize: stats.cacheSize,
      percentage: `${stats.percentage}%`,
      isLowMemory: stats.isLowMemory,
      warningThreshold: stats.warningThreshold,
      criticalThreshold: stats.criticalThreshold,
    });

    // Log warning if memory is high
    if (stats.isLowMemory) {
      console.warn('[PerformanceLogger] Low memory condition detected');
    }
  }

  /**
   * Get all performance logs
   */
  getLogs(): PerformanceLogEntry[] {
    return [...this.logs];
  }

  /**
   * Get logs filtered by operation type
   */
  getLogsByType(type: string): PerformanceLogEntry[] {
    return this.logs.filter(log => log.metadata?.type === type);
  }

  /**
   * Get summary of performance issues
   */
  getSummary(): {
    totalIssues: number;
    byType: Record<string, number>;
    slowestOperations: PerformanceLogEntry[];
  } {
    const byType: Record<string, number> = {};
    
    this.logs.forEach(log => {
      const type = log.metadata?.type || 'unknown';
      byType[type] = (byType[type] || 0) + 1;
    });

    const slowestOperations = [...this.logs]
      .sort((a, b) => b.duration - a.duration)
      .slice(0, 10);

    return {
      totalIssues: this.logs.length,
      byType,
      slowestOperations,
    };
  }

  /**
   * Clear all logs
   */
  clearLogs(): void {
    this.logs = [];
    this.timers.clear();
  }

  /**
   * Print performance summary to console
   */
  printSummary(): void {
    const summary = this.getSummary();
    
    console.log('[PerformanceLogger] Performance Summary:');
    console.log(`  Total issues: ${summary.totalIssues}`);
    console.log('  By type:', summary.byType);
    
    if (summary.slowestOperations.length > 0) {
      console.log('  Slowest operations:');
      summary.slowestOperations.forEach((log, index) => {
        console.log(`    ${index + 1}. ${log.operation}: ${log.duration}ms`);
      });
    }
  }
}

// Export singleton instance
export const performanceLogger = new PerformanceLogger();
