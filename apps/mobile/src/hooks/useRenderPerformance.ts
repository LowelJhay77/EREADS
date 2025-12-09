/**
 * Hook for monitoring component render performance
 * Automatically logs slow renders to the performance logger
 */

import { useEffect, useRef } from 'react';
import { performanceLogger, PERFORMANCE_THRESHOLDS } from '../utils/performanceLogger';

/**
 * Hook to monitor render performance of a component
 * 
 * @param componentName - Name of the component being monitored
 * @param threshold - Performance threshold in milliseconds (default: 16ms for 60fps)
 * 
 * Usage:
 * ```tsx
 * function MyComponent() {
 *   useRenderPerformance('MyComponent');
 *   // ... component code
 * }
 * ```
 */
export function useRenderPerformance(
  componentName: string,
  threshold: number = PERFORMANCE_THRESHOLDS.RENDER
): void {
  const renderStartTime = useRef<number>(Date.now());
  const renderCount = useRef<number>(0);

  // Track render start time
  renderStartTime.current = Date.now();
  renderCount.current += 1;

  useEffect(() => {
    // Calculate render duration
    const duration = Date.now() - renderStartTime.current;

    // Log if render was slow
    if (duration > threshold) {
      performanceLogger.logRender(componentName, duration);
    }
  });
}

/**
 * Hook to monitor specific operation performance within a component
 * 
 * @returns Object with startTimer and endTimer functions
 * 
 * Usage:
 * ```tsx
 * function MyComponent() {
 *   const { startTimer, endTimer } = useOperationPerformance();
 *   
 *   const handleClick = async () => {
 *     startTimer('data-fetch');
 *     await fetchData();
 *     endTimer('data-fetch', PERFORMANCE_THRESHOLDS.FETCH);
 *   };
 * }
 * ```
 */
export function useOperationPerformance() {
  return {
    startTimer: (operation: string) => {
      performanceLogger.startTimer(operation);
    },
    endTimer: (operation: string, threshold?: number, metadata?: Record<string, any>) => {
      return performanceLogger.endTimer(operation, threshold, metadata);
    },
  };
}
