/**
 * Network Connectivity Scenarios Tests
 * 
 * Focused tests for network disconnection and reconnection scenarios, retry behavior with network issues,
 * and session persistence during network outages.
 * 
 * **Validates: Requirements 5.1, 5.2, 5.3**
 */

import { networkConnectivityManager } from '../utils/networkConnectivityManager';
import { retryWithBackoff, retryWithNetworkAwareness, isNetworkError } from '../utils/retryHelper';
import { sessionTestUtils } from '../utils/testUtils';

describe('Network Connectivity Scenarios Tests', () => {
  beforeEach(() => {
    // Set up test environment
    sessionTestUtils.setupTestEnvironment();
    
    // Reset network connectivity manager to online state
    networkConnectivityManager.setNetworkStatus(true);
    networkConnectivityManager.clearPendingOperations();
  });

  afterEach(() => {
    sessionTestUtils.cleanupTestEnvironment();
    jest.clearAllMocks();
  });

  describe('Network Disconnection and Reconnection', () => {
    it('should handle network disconnection gracefully', async () => {
      // Start online
      expect(networkConnectivityManager.getStatus().isOnline).toBe(true);

      // Simulate network disconnection
      networkConnectivityManager.setNetworkStatus(false);
      
      // Verify offline state
      const offlineStatus = networkConnectivityManager.getStatus();
      expect(offlineStatus.isOnline).toBe(false);
      
      // Verify user feedback for offline state
      const detailedStatus = networkConnectivityManager.getDetailedStatus();
      expect(detailedStatus.userMessage).toContain('No internet connection');
    });

    it('should retry operations when network connectivity is restored', async () => {
      // Start offline
      networkConnectivityManager.setNetworkStatus(false);

      const mockOperation1 = jest.fn().mockResolvedValue('result1');
      const mockOperation2 = jest.fn().mockResolvedValue('result2');

      // Queue operations during disconnection
      const promise1 = networkConnectivityManager.executeWithNetworkRetry(mockOperation1);
      const promise2 = networkConnectivityManager.executeWithNetworkRetry(mockOperation2);

      // Verify operations are queued
      const statusDuringDisconnection = networkConnectivityManager.getStatus();
      expect(statusDuringDisconnection.isOnline).toBe(false);
      expect(statusDuringDisconnection.pendingOperationsCount).toBeGreaterThan(0);

      // Operations should not have been called yet
      expect(mockOperation1).not.toHaveBeenCalled();
      expect(mockOperation2).not.toHaveBeenCalled();

      // Simulate network reconnection
      networkConnectivityManager.setNetworkStatus(true);

      // Wait for operations to complete
      const [result1, result2] = await Promise.all([promise1, promise2]);

      // Verify operations completed successfully
      expect(result1).toBe('result1');
      expect(result2).toBe('result2');
      expect(mockOperation1).toHaveBeenCalled();
      expect(mockOperation2).toHaveBeenCalled();
    });

    it('should provide appropriate user feedback during network state changes', async () => {
      // Test offline state
      networkConnectivityManager.setNetworkStatus(false);
      let status = networkConnectivityManager.getDetailedStatus();
      expect(status.isOnline).toBe(false);
      expect(status.userMessage).toContain('No internet connection');

      // Queue operations and check feedback
      const mockOp = jest.fn().mockResolvedValue('test');
      networkConnectivityManager.executeWithNetworkRetry(mockOp);
      
      status = networkConnectivityManager.getDetailedStatus();
      expect(status.pendingOperationsCount).toBeGreaterThan(0);
      expect(status.userMessage).toContain('waiting for connection');

      // Test online state
      networkConnectivityManager.setNetworkStatus(true);
      
      // Wait for operations to complete
      await mockOp();
      
      status = networkConnectivityManager.getDetailedStatus();
      expect(status.isOnline).toBe(true);
    });

    it('should handle rapid network state changes', async () => {
      const mockOperation = jest.fn().mockResolvedValue('success');

      // Simulate rapid disconnection and reconnection
      networkConnectivityManager.setNetworkStatus(false);
      const operationPromise = networkConnectivityManager.executeWithNetworkRetry(mockOperation);
      
      // Quickly reconnect
      networkConnectivityManager.setNetworkStatus(true);

      // Operation should complete successfully
      const result = await operationPromise;
      expect(result).toBe('success');
      expect(mockOperation).toHaveBeenCalled();
    });
  });

  describe('Retry Behavior with Network Issues', () => {
    it('should retry network operations with exponential backoff', async () => {
      let attemptCount = 0;
      const networkErrors = [
        new Error('Connection timeout'),
        new Error('Network request failed'),
        new Error('ECONNREFUSED')
      ];

      const operation = async () => {
        attemptCount++;
        if (attemptCount <= 2) {
          throw networkErrors[attemptCount - 1];
        }
        return 'success after retries';
      };

      const startTime = Date.now();
      const result = await retryWithBackoff(operation, {
        maxAttempts: 3,
        initialDelay: 100,
        maxDelay: 1000,
        backoffMultiplier: 2
      });
      const endTime = Date.now();

      // Should eventually succeed
      expect(result).toBe('success after retries');
      expect(attemptCount).toBe(3);

      // Should have taken time for delays (at least initial delay)
      expect(endTime - startTime).toBeGreaterThanOrEqual(100);
    });

    it('should not retry non-network errors', async () => {
      let attemptCount = 0;

      const operation = async () => {
        attemptCount++;
        throw new Error('Invalid token'); // Non-network error
      };

      await expect(
        retryWithBackoff(operation, {
          maxAttempts: 3,
          initialDelay: 50,
          maxDelay: 500,
          backoffMultiplier: 2
        })
      ).rejects.toThrow('Invalid token');

      // Should only attempt once (no retries for non-network errors)
      expect(attemptCount).toBe(1);
    });

    it('should respect maximum retry attempts for network errors', async () => {
      let attemptCount = 0;

      const operation = async () => {
        attemptCount++;
        throw new Error('Network timeout'); // Always fail with network error
      };

      await expect(
        retryWithBackoff(operation, {
          maxAttempts: 3,
          initialDelay: 50,
          maxDelay: 200,
          backoffMultiplier: 2
        })
      ).rejects.toThrow('Network timeout');

      // Should attempt exactly maxAttempts times
      expect(attemptCount).toBe(3);
    });

    it('should classify network errors correctly', () => {
      const networkErrors = [
        new Error('Network request failed'),
        new Error('Connection timeout'),
        new Error('ECONNREFUSED'),
        new Error('Failed to fetch'),
        { message: 'ETIMEDOUT' },
        { code: 'ENOTFOUND' }
      ];

      const nonNetworkErrors = [
        new Error('Invalid token'),
        new Error('Unauthorized'),
        new Error('Bad request'),
        { message: 'JWT expired' }
      ];

      // All network errors should be classified as network errors
      networkErrors.forEach(error => {
        expect(isNetworkError(error)).toBe(true);
      });

      // Non-network errors should not be classified as network errors
      nonNetworkErrors.forEach(error => {
        expect(isNetworkError(error)).toBe(false);
      });
    });

    it('should handle network-aware retry with session preservation', async () => {
      let attemptCount = 0;
      const operation = async () => {
        attemptCount++;
        
        if (attemptCount <= 2) {
          throw new Error('Network connection failed');
        }
        return 'success with preserved session';
      };

      const result = await retryWithNetworkAwareness(operation, {
        maxAttempts: 3,
        initialDelay: 50,
        preserveSession: true,
        queueOnOffline: false
      });

      expect(result).toBe('success with preserved session');
      expect(attemptCount).toBe(3);
    });

    it('should queue operations for retry on connectivity restoration', async () => {
      // Start offline
      networkConnectivityManager.setNetworkStatus(false);

      const mockOperation1 = jest.fn().mockResolvedValue('queued-result-1');
      const mockOperation2 = jest.fn().mockResolvedValue('queued-result-2');

      // Queue operations while offline
      const promise1 = networkConnectivityManager.executeWithNetworkRetry(mockOperation1, {
        retryOnNetworkRestore: true
      });
      const promise2 = networkConnectivityManager.executeWithNetworkRetry(mockOperation2, {
        retryOnNetworkRestore: true
      });

      // Verify operations are queued
      const status = networkConnectivityManager.getStatus();
      expect(status.pendingOperationsCount).toBe(2);

      // Operations should not have been called yet
      expect(mockOperation1).not.toHaveBeenCalled();
      expect(mockOperation2).not.toHaveBeenCalled();

      // Restore connectivity
      networkConnectivityManager.setNetworkStatus(true);

      // Wait for operations to complete
      const [result1, result2] = await Promise.all([promise1, promise2]);

      expect(result1).toBe('queued-result-1');
      expect(result2).toBe('queued-result-2');
      expect(mockOperation1).toHaveBeenCalled();
      expect(mockOperation2).toHaveBeenCalled();
    });

    it('should handle operation timeouts during network outages', async () => {
      // Start offline
      networkConnectivityManager.setNetworkStatus(false);

      const mockOperation = jest.fn().mockResolvedValue('should-timeout');

      // Queue operation with short timeout
      const operationPromise = networkConnectivityManager.executeWithNetworkRetry(mockOperation, {
        timeoutMs: 100, // Very short timeout
        retryOnNetworkRestore: true
      });

      // Don't restore connectivity within timeout period
      await expect(operationPromise).rejects.toThrow('timed out');

      // Operation should not have been called due to timeout
      expect(mockOperation).not.toHaveBeenCalled();
    });
  });

  describe('Session Persistence During Network Outages', () => {
    it('should maintain network connectivity manager state during outages', async () => {
      // Start online
      expect(networkConnectivityManager.getStatus().isOnline).toBe(true);

      // Simulate extended network outage
      networkConnectivityManager.setNetworkStatus(false);

      // Verify offline state persists
      for (let i = 0; i < 3; i++) {
        const status = networkConnectivityManager.getStatus();
        expect(status.isOnline).toBe(false);
        
        // Small delay to simulate time passing
        await new Promise(resolve => setTimeout(resolve, 10));
      }

      // Restore connectivity
      networkConnectivityManager.setNetworkStatus(true);
      expect(networkConnectivityManager.getStatus().isOnline).toBe(true);
    });

    it('should handle session refresh retry after network restoration', async () => {
      // Start offline
      networkConnectivityManager.setNetworkStatus(false);

      const mockRefreshOperation = jest.fn().mockResolvedValue({ 
        access_token: 'new-token', 
        refresh_token: 'new-refresh' 
      });

      // Attempt refresh during outage (should be queued)
      const refreshPromise = networkConnectivityManager.executeWithNetworkRetry(mockRefreshOperation);

      // Verify operation is queued
      expect(networkConnectivityManager.getStatus().pendingOperationsCount).toBeGreaterThan(0);

      // Restore network
      networkConnectivityManager.setNetworkStatus(true);

      // Wait for refresh to complete
      const result = await refreshPromise;

      // Should succeed after network restoration
      expect(result.access_token).toBe('new-token');
      expect(mockRefreshOperation).toHaveBeenCalledTimes(1); // Only called once after restoration
    }, 10000);

    it('should handle concurrent operations during network restoration', async () => {
      // Start offline
      networkConnectivityManager.setNetworkStatus(false);

      // Queue multiple operations
      const operations = [];
      for (let i = 0; i < 3; i++) {
        const mockOp = jest.fn().mockResolvedValue(`result-${i}`);
        operations.push({
          fn: mockOp,
          promise: networkConnectivityManager.executeWithNetworkRetry(mockOp)
        });
      }

      // Verify all operations are queued
      expect(networkConnectivityManager.getStatus().pendingOperationsCount).toBe(3);

      // Restore network
      networkConnectivityManager.setNetworkStatus(true);

      // Wait for all operations to complete
      const results = await Promise.all(operations.map(op => op.promise));

      // All operations should complete successfully
      results.forEach((result, index) => {
        expect(result).toBe(`result-${index}`);
        expect(operations[index].fn).toHaveBeenCalled();
      });
    });

    it('should clear pending operations when requested', async () => {
      // Start offline and queue operations
      networkConnectivityManager.setNetworkStatus(false);

      const mockOperation = jest.fn().mockResolvedValue('test');
      const operationPromise = networkConnectivityManager.executeWithNetworkRetry(mockOperation);

      // Verify operation is queued
      expect(networkConnectivityManager.getStatus().pendingOperationsCount).toBeGreaterThan(0);

      // Clear pending operations
      networkConnectivityManager.clearPendingOperations();

      // Verify operations are cleared
      expect(networkConnectivityManager.getStatus().pendingOperationsCount).toBe(0);

      // The queued operation should be rejected
      await expect(operationPromise).rejects.toThrow('Operation cancelled due to session change');
    });
  });

  describe('Network Error Recovery Integration', () => {
    it('should provide comprehensive network status for user feedback', async () => {
      // Test various network states and their user messages
      const testCases = [
        {
          isOnline: true,
          pendingOps: 0,
          expectedMessage: 'Connected'
        },
        {
          isOnline: false,
          pendingOps: 0,
          expectedMessage: 'No internet connection'
        }
      ];

      for (const testCase of testCases) {
        // Set up network state
        networkConnectivityManager.setNetworkStatus(testCase.isOnline);
        
        const status = networkConnectivityManager.getDetailedStatus();
        expect(status.userMessage).toContain(testCase.expectedMessage);
      }
    });

    it('should handle network state transitions correctly', async () => {
      const stateTransitions = [
        { from: true, to: false, description: 'online to offline' },
        { from: false, to: true, description: 'offline to online' },
        { from: true, to: true, description: 'online to online' },
        { from: false, to: false, description: 'offline to offline' }
      ];

      for (const transition of stateTransitions) {
        // Set initial state
        networkConnectivityManager.setNetworkStatus(transition.from);
        expect(networkConnectivityManager.getStatus().isOnline).toBe(transition.from);

        // Transition to new state
        networkConnectivityManager.setNetworkStatus(transition.to);
        expect(networkConnectivityManager.getStatus().isOnline).toBe(transition.to);
      }
    });

    it('should handle network manager integration with session operations', async () => {
      // Test that network manager can be used for session-related operations
      const mockSessionRefresh = jest.fn().mockResolvedValue({
        access_token: 'refreshed-token',
        refresh_token: 'refreshed-refresh'
      });

      // Test online refresh
      networkConnectivityManager.setNetworkStatus(true);
      const onlineResult = await networkConnectivityManager.executeWithNetworkRetry(mockSessionRefresh);
      expect(onlineResult.access_token).toBe('refreshed-token');

      // Test offline queuing
      networkConnectivityManager.setNetworkStatus(false);
      const offlinePromise = networkConnectivityManager.executeWithNetworkRetry(mockSessionRefresh);
      
      // Restore connectivity
      networkConnectivityManager.setNetworkStatus(true);
      const offlineResult = await offlinePromise;
      expect(offlineResult.access_token).toBe('refreshed-token');
    });
  });
});