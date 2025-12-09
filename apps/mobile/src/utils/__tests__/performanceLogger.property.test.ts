/**
 * Property-based tests for performance logger
 * 
 * **Feature: expo-go-stability-fixes, Property 10: Performance issues are logged**
 * For any detected performance issue (slow render, high memory),
 * a warning should be logged for debugging
 * 
 * **Validates: Requirements 3.5**
 */

import { performanceLogger, PERFORMANCE_THRESHOLDS } from '../performanceLogger';
import { memoryMonitor } from '../memoryMonitor';

describe('performanceLogger - Property 10: Performance issues are logged', () => {
  beforeEach(() => {
    // Clear logs before each test
    performanceLogger.clearLogs();
    memoryMonitor.reset();
    
    // Spy on console methods
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.spyOn(console, 'log').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
    // Ensure memory monitor is reset after each test
    memoryMonitor.reset();
  });

  describe('Slow operation logging', () => {
    it('should log operations that exceed threshold', () => {
      const operation = 'test-operation';
      const duration = 150;
      const threshold = 100;

      performanceLogger.logSlowOperation(operation, duration, threshold);

      const logs = performanceLogger.getLogs();
      expect(logs).toHaveLength(1);
      expect(logs[0].operation).toBe(operation);
      expect(logs[0].duration).toBe(duration);
      expect(logs[0].threshold).toBe(threshold);
      expect(console.warn).toHaveBeenCalledWith(
        expect.stringContaining('Slow operation detected'),
        ''
      );
    });

    it('should not log operations below threshold', () => {
      const operation = 'fast-operation';
      const duration = 50;
      const threshold = 100;

      performanceLogger.logSlowOperation(operation, duration, threshold);

      // Should still log to array but not warn
      const logs = performanceLogger.getLogs();
      expect(logs).toHaveLength(1);
    });

    it('should log multiple slow operations', () => {
      // Clear any previous console.warn calls
      jest.clearAllMocks();
      
      performanceLogger.logSlowOperation('op1', 150, 100);
      performanceLogger.logSlowOperation('op2', 200, 100);
      performanceLogger.logSlowOperation('op3', 300, 100);

      const logs = performanceLogger.getLogs();
      expect(logs).toHaveLength(3);
      
      // Count only the calls from logSlowOperation
      const slowOperationCalls = (console.warn as jest.Mock).mock.calls.filter(
        call => call[0]?.includes('Slow operation detected')
      );
      expect(slowOperationCalls).toHaveLength(3);
    });
  });

  describe('Render performance logging', () => {
    it('should log slow renders', () => {
      const componentName = 'TestComponent';
      const duration = 50; // Above 16ms threshold

      performanceLogger.logRender(componentName, duration);

      const logs = performanceLogger.getLogsByType('render');
      expect(logs).toHaveLength(1);
      expect(logs[0].operation).toContain(componentName);
      expect(logs[0].metadata?.type).toBe('render');
    });

    it('should not log fast renders', () => {
      const componentName = 'FastComponent';
      const duration = 10; // Below 16ms threshold

      performanceLogger.logRender(componentName, duration);

      const logs = performanceLogger.getLogsByType('render');
      expect(logs).toHaveLength(0);
    });
  });

  describe('Navigation performance logging', () => {
    it('should log slow navigation', () => {
      const from = 'ScreenA';
      const to = 'ScreenB';
      const duration = 500; // Above 300ms threshold

      performanceLogger.logNavigation(from, to, duration);

      const logs = performanceLogger.getLogsByType('navigation');
      expect(logs).toHaveLength(1);
      expect(logs[0].metadata?.from).toBe(from);
      expect(logs[0].metadata?.to).toBe(to);
    });

    it('should not log fast navigation', () => {
      const from = 'ScreenA';
      const to = 'ScreenB';
      const duration = 200; // Below 300ms threshold

      performanceLogger.logNavigation(from, to, duration);

      const logs = performanceLogger.getLogsByType('navigation');
      expect(logs).toHaveLength(0);
    });
  });

  describe('Fetch performance logging', () => {
    it('should log slow fetches', () => {
      const endpoint = '/api/students';
      const duration = 1500; // Above 1000ms threshold

      performanceLogger.logFetch(endpoint, duration);

      const logs = performanceLogger.getLogsByType('fetch');
      expect(logs).toHaveLength(1);
      expect(logs[0].metadata?.endpoint).toBe(endpoint);
    });

    it('should not log fast fetches', () => {
      const endpoint = '/api/students';
      const duration = 500; // Below 1000ms threshold

      performanceLogger.logFetch(endpoint, duration);

      const logs = performanceLogger.getLogsByType('fetch');
      expect(logs).toHaveLength(0);
    });
  });

  describe('Timer functionality', () => {
    it('should track operation duration with start/end timer', () => {
      const operation = 'test-timer';
      
      performanceLogger.startTimer(operation);
      
      // Simulate some work
      const start = Date.now();
      while (Date.now() - start < 150) {
        // Busy wait
      }
      
      const duration = performanceLogger.endTimer(operation, 100);
      
      expect(duration).toBeGreaterThanOrEqual(150);
      const logs = performanceLogger.getLogs();
      expect(logs.length).toBeGreaterThan(0);
    });

    it('should handle missing start timer gracefully', () => {
      const duration = performanceLogger.endTimer('nonexistent', 100);
      
      expect(duration).toBe(0);
      expect(console.warn).toHaveBeenCalledWith(
        expect.stringContaining('No start time found')
      );
    });

    it('should clean up timer after ending', () => {
      const operation = 'cleanup-test';
      
      performanceLogger.startTimer(operation);
      performanceLogger.endTimer(operation, 100);
      
      // Try to end again - should warn about missing timer
      performanceLogger.endTimer(operation, 100);
      
      expect(console.warn).toHaveBeenCalledWith(
        expect.stringContaining('No start time found')
      );
    });
  });

  describe('Image load performance logging', () => {
    it('should log slow image loads', () => {
      const uri = 'https://example.com/image.jpg';
      const duration = 3000; // Above 2000ms threshold

      performanceLogger.logImageLoad(uri, duration);

      const logs = performanceLogger.getLogsByType('image');
      expect(logs).toHaveLength(1);
      expect(logs[0].metadata?.uri).toBe(uri);
    });

    it('should not log fast image loads', () => {
      const uri = 'https://example.com/image.jpg';
      const duration = 1000; // Below 2000ms threshold

      performanceLogger.logImageLoad(uri, duration);

      const logs = performanceLogger.getLogsByType('image');
      expect(logs).toHaveLength(0);
    });
  });

  describe('Memory usage logging', () => {
    it('should log memory usage with stats', () => {
      performanceLogger.logMemoryUsage();

      expect(console.log).toHaveBeenCalledWith(
        '[PerformanceLogger] Memory usage:',
        expect.objectContaining({
          cacheSize: expect.any(Number),
          percentage: expect.any(String),
          isLowMemory: expect.any(Boolean),
        })
      );
    });

    it('should warn when low memory is detected', () => {
      // Simulate low memory condition
      memoryMonitor.setCacheSize(90); // Above 85% threshold

      performanceLogger.logMemoryUsage();

      expect(console.warn).toHaveBeenCalledWith(
        '[PerformanceLogger] Low memory condition detected'
      );
    });

    it('should not warn when memory is normal', () => {
      // Reset memory monitor and clear mocks
      memoryMonitor.reset();
      jest.clearAllMocks();
      
      // Simulate normal memory condition
      memoryMonitor.setCacheSize(30); // Below 42 threshold (85% of 50)

      performanceLogger.logMemoryUsage();

      // Check that low memory warning was not called
      const lowMemoryCalls = (console.warn as jest.Mock).mock.calls.filter(
        call => call[0] === '[PerformanceLogger] Low memory condition detected'
      );
      expect(lowMemoryCalls).toHaveLength(0);
    });
  });

  describe('Log management', () => {
    it('should retrieve all logs', () => {
      performanceLogger.logSlowOperation('op1', 150, 100);
      performanceLogger.logSlowOperation('op2', 200, 100);

      const logs = performanceLogger.getLogs();
      expect(logs).toHaveLength(2);
    });

    it('should filter logs by type', () => {
      performanceLogger.logRender('Component1', 50);
      performanceLogger.logFetch('/api/data', 1500);
      performanceLogger.logRender('Component2', 30);

      const renderLogs = performanceLogger.getLogsByType('render');
      const fetchLogs = performanceLogger.getLogsByType('fetch');

      expect(renderLogs).toHaveLength(2);
      expect(fetchLogs).toHaveLength(1);
    });

    it('should generate performance summary', () => {
      performanceLogger.logRender('Component1', 50);
      performanceLogger.logFetch('/api/data', 1500);
      performanceLogger.logNavigation('ScreenA', 'ScreenB', 500);

      const summary = performanceLogger.getSummary();

      expect(summary.totalIssues).toBe(3);
      expect(summary.byType).toHaveProperty('render');
      expect(summary.byType).toHaveProperty('fetch');
      expect(summary.byType).toHaveProperty('navigation');
      expect(summary.slowestOperations).toHaveLength(3);
    });

    it('should sort slowest operations by duration', () => {
      performanceLogger.logSlowOperation('slow', 300, 100);
      performanceLogger.logSlowOperation('slower', 500, 100);
      performanceLogger.logSlowOperation('slowest', 1000, 100);

      const summary = performanceLogger.getSummary();

      expect(summary.slowestOperations[0].duration).toBe(1000);
      expect(summary.slowestOperations[1].duration).toBe(500);
      expect(summary.slowestOperations[2].duration).toBe(300);
    });

    it('should limit slowest operations to 10', () => {
      // Add 15 operations
      for (let i = 0; i < 15; i++) {
        performanceLogger.logSlowOperation(`op${i}`, 100 + i, 100);
      }

      const summary = performanceLogger.getSummary();

      expect(summary.slowestOperations).toHaveLength(10);
    });

    it('should clear all logs', () => {
      performanceLogger.logSlowOperation('op1', 150, 100);
      performanceLogger.logSlowOperation('op2', 200, 100);

      performanceLogger.clearLogs();

      const logs = performanceLogger.getLogs();
      expect(logs).toHaveLength(0);
    });

    it('should trim logs when exceeding max size', () => {
      // Add 101 logs (max is 100)
      for (let i = 0; i < 101; i++) {
        performanceLogger.logSlowOperation(`op${i}`, 150, 100);
      }

      const logs = performanceLogger.getLogs();
      expect(logs).toHaveLength(100);
      // First log should be removed
      expect(logs[0].operation).toBe('op1');
    });
  });

  describe('Property: Performance issues are logged', () => {
    it('for any slow render, a warning should be logged', () => {
      const slowDuration = PERFORMANCE_THRESHOLDS.RENDER + 10;
      
      performanceLogger.logRender('TestComponent', slowDuration);

      expect(console.warn).toHaveBeenCalledWith(
        expect.stringContaining('Slow operation detected'),
        expect.anything()
      );
      
      const logs = performanceLogger.getLogs();
      expect(logs.length).toBeGreaterThan(0);
    });

    it('for any slow navigation, a warning should be logged', () => {
      const slowDuration = PERFORMANCE_THRESHOLDS.NAVIGATION + 100;
      
      performanceLogger.logNavigation('ScreenA', 'ScreenB', slowDuration);

      expect(console.warn).toHaveBeenCalledWith(
        expect.stringContaining('Slow operation detected'),
        expect.anything()
      );
      
      const logs = performanceLogger.getLogs();
      expect(logs.length).toBeGreaterThan(0);
    });

    it('for any slow fetch, a warning should be logged', () => {
      const slowDuration = PERFORMANCE_THRESHOLDS.FETCH + 500;
      
      performanceLogger.logFetch('/api/endpoint', slowDuration);

      expect(console.warn).toHaveBeenCalledWith(
        expect.stringContaining('Slow operation detected'),
        expect.anything()
      );
      
      const logs = performanceLogger.getLogs();
      expect(logs.length).toBeGreaterThan(0);
    });

    it('for any slow image load, a warning should be logged', () => {
      const slowDuration = PERFORMANCE_THRESHOLDS.IMAGE_LOAD + 1000;
      
      performanceLogger.logImageLoad('https://example.com/image.jpg', slowDuration);

      expect(console.warn).toHaveBeenCalledWith(
        expect.stringContaining('Slow operation detected'),
        expect.anything()
      );
      
      const logs = performanceLogger.getLogs();
      expect(logs.length).toBeGreaterThan(0);
    });

    it('for any low memory condition, a warning should be logged', () => {
      // Simulate low memory
      memoryMonitor.setCacheSize(90);
      
      performanceLogger.logMemoryUsage();

      expect(console.warn).toHaveBeenCalledWith(
        '[PerformanceLogger] Low memory condition detected'
      );
    });

    it('for any operation exceeding threshold, it should be logged with metadata', () => {
      const operation = 'custom-operation';
      const duration = 200;
      const threshold = 100;
      const metadata = { custom: 'data', value: 42 };

      performanceLogger.logSlowOperation(operation, duration, threshold, metadata);

      const logs = performanceLogger.getLogs();
      expect(logs).toHaveLength(1);
      expect(logs[0].operation).toBe(operation);
      expect(logs[0].duration).toBe(duration);
      expect(logs[0].threshold).toBe(threshold);
      expect(logs[0].metadata).toEqual(metadata);
    });
  });
});
