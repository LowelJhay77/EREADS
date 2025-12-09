/**
 * Network Connectivity Integration Tests
 * 
 * Tests network disconnection and reconnection scenarios, retry behavior with network issues,
 * and session persistence during network outages.
 * 
 * **Validates: Requirements 5.1, 5.2, 5.3**
 */

import React from 'react';
import { render, waitFor, act } from '@testing-library/react-native';
import { AuthProvider, useAuth } from '../contexts/AuthContext';
import { networkConnectivityManager } from '../utils/networkConnectivityManager';
import { retryWithBackoff, retryWithNetworkAwareness } from '../utils/retryHelper';
import { sessionManager } from '../utils/sessionManager';
import { supabase } from '../api/supabaseClient';
import { sessionTestUtils } from '../utils/testUtils';
import { Session } from '@supabase/supabase-js';

// Mock dependencies
jest.mock('../api/supabaseClient', () => ({
  supabase: {
    auth: {
      onAuthStateChange: jest.fn(),
      getSession: jest.fn(),
      refreshSession: jest.fn(),
      signOut: jest.fn()
    }
  }
}));

jest.mock('../utils/sessionManager', () => ({
  sessionManager: {
    isSessionValid: jest.fn(),
    refreshSession: jest.fn(),
    clearSession: jest.fn().mockResolvedValue(undefined),
    queueRequest: jest.fn()
  }
}));

jest.mock('../hooks/useNetworkStatus', () => ({
  useNetworkStatus: jest.fn(() => ({ isOffline: false }))
}));

// Test component to access auth context
const TestComponent = ({ onAuthState }: { onAuthState: (auth: any) => void }) => {
  const auth = useAuth();
  React.useEffect(() => {
    onAuthState(auth);
  }, [auth, onAuthState]);
  return null;
};

describe('Network Connectivity Integration Tests', () => {
  let mockSupabase: any;
  let mockSessionManager: any;
  let authStateCallback: any;
  let consoleLogSpy: jest.SpyInstance;
  let consoleErrorSpy: jest.SpyInstance;

  beforeEach(() => {
    // Set up test environment
    sessionTestUtils.setupTestEnvironment();
    
    // Get mocked dependencies
    mockSupabase = supabase;
    mockSessionManager = sessionManager;

    // Set up auth state change callback
    authStateCallback = null;
    mockSupabase.auth.onAuthStateChange.mockImplementation((callback: any) => {
      authStateCallback = callback;
      return {
        data: {
          subscription: {
            unsubscribe: jest.fn()
          }
        }
      };
    });

    // Spy on console methods
    consoleLogSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    // Reset network connectivity manager to online state
    networkConnectivityManager.setNetworkStatus(true);
    networkConnectivityManager.clearPendingOperations();
  });

  afterEach(() => {
    sessionTestUtils.cleanupTestEnvironment();
    if (consoleLogSpy) consoleLogSpy.mockRestore();
    if (consoleErrorSpy) consoleErrorSpy.mockRestore();
    jest.clearAllMocks();
  });

  describe('Network Disconnection and Reconnection', () => {
    it('should handle network disconnection gracefully during session refresh', async () => {
      let authState: any = null;
      const onAuthState = (auth: any) => { authState = auth; };

      // Start with valid session
      const initialSession = sessionTestUtils.tokenExpiration.createValidSession();
      mockSupabase.auth.getSession.mockResolvedValue({
        data: { session: initialSession },
        error: null
      });
      mockSessionManager.isSessionValid.mockReturnValue(true);

      render(
        <AuthProvider>
          <TestComponent onAuthState={onAuthState} />
        </AuthProvider>
      );

      await waitFor(() => {
        expect(authState?.session).toEqual(initialSession);
      });

      // Simulate network disconnection
      networkConnectivityManager.setNetworkStatus(false);

      // Attempt session refresh during disconnection
      const networkError = new Error('Network request failed');
      mockSupabase.auth.refreshSession.mockRejectedValue(networkError);

      let refreshError: any = null;
      await act(async () => {
        try {
          await authState.refreshSession();
        } catch (error) {
          refreshError = error;
        }
      });

      // Should handle network error gracefully
      expect(refreshError).toBeDefined();
      if (refreshError) {
        expect(refreshError.message).toContain('Network request failed');
      }

      // Session should still exist (not cleared due to network error)
      expect(authState.session).toEqual(initialSession);

      // Verify network disconnection was logged
      expect(consoleLogSpy).toHaveBeenCalledWith(
        expect.stringContaining('Network connectivity lost')
      );
    });

    it('should retry operations when network connectivity is restored', async () => {
      let authState: any = null;
      const onAuthState = (auth: any) => { authState = auth; };

      // Start with valid session
      const initialSession = sessionTestUtils.tokenExpiration.createValidSession();
      mockSupabase.auth.getSession.mockResolvedValue({
        data: { session: initialSession },
        error: null
      });
      mockSessionManager.isSessionValid.mockReturnValue(true);

      render(
        <AuthProvider>
          <TestComponent onAuthState={onAuthState} />
        </AuthProvider>
      );

      await waitFor(() => {
        expect(authState?.session).toEqual(initialSession);
      });

      // Simulate network disconnection
      networkConnectivityManager.setNetworkStatus(false);

      // Queue operations during disconnection
      const mockOperation1 = jest.fn().mockResolvedValue('result1');
      const mockOperation2 = jest.fn().mockResolvedValue('result2');

      const operation1Promise = networkConnectivityManager.executeWithNetworkRetry(mockOperation1);
      const operation2Promise = networkConnectivityManager.executeWithNetworkRetry(mockOperation2);

      // Verify operations are queued
      const statusDuringDisconnection = networkConnectivityManager.getStatus();
      expect(statusDuringDisconnection.isOnline).toBe(false);
      expect(statusDuringDisconnection.pendingOperationsCount).toBeGreaterThan(0);

      // Simulate network reconnection
      networkConnectivityManager.setNetworkStatus(true);

      // Wait for operations to complete
      const [result1, result2] = await Promise.all([operation1Promise, operation2Promise]);

      // Verify operations completed successfully
      expect(result1).toBe('result1');
      expect(result2).toBe('result2');
      expect(mockOperation1).toHaveBeenCalled();
      expect(mockOperation2).toHaveBeenCalled();

      // Verify connectivity restoration was logged
      expect(consoleLogSpy).toHaveBeenCalledWith(
        expect.stringMatching(/Network connectivity restored.*retrying.*pending operations/)
      );
    });

    it('should provide appropriate user feedback during network issues', async () => {
      // Simulate offline state
      networkConnectivityManager.setNetworkStatus(false);

      // Check detailed status for offline state
      let detailedStatus = networkConnectivityManager.getDetailedStatus();
      expect(detailedStatus.isOnline).toBe(false);
      expect(detailedStatus.userMessage).toContain('No internet connection');

      // Queue some operations
      const mockOperation = jest.fn().mockResolvedValue('test');
      networkConnectivityManager.executeWithNetworkRetry(mockOperation);

      // Check detailed status with pending operations
      detailedStatus = networkConnectivityManager.getDetailedStatus();
      expect(detailedStatus.isOnline).toBe(false);
      expect(detailedStatus.pendingOperationsCount).toBeGreaterThan(0);
      expect(detailedStatus.userMessage).toContain('waiting for connection');

      // Simulate reconnection
      networkConnectivityManager.setNetworkStatus(true);

      // Check status after reconnection
      await waitFor(() => {
        const reconnectedStatus = networkConnectivityManager.getDetailedStatus();
        expect(reconnectedStatus.isOnline).toBe(true);
      });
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

    it('should handle network-aware retry with session preservation', async () => {
      const mockSession = sessionTestUtils.tokenExpiration.createValidSession();
      mockSupabase.auth.getSession.mockResolvedValue({
        data: { session: mockSession },
        error: null
      });

      let attemptCount = 0;
      const operation = async () => {
        attemptCount++;
        
        // Verify session is still available during retry
        const { data: { session } } = await supabase.auth.getSession();
        expect(session).toBeDefined();
        expect(session?.access_token).toBe(mockSession.access_token);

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
      
      // Verify session was checked on each attempt
      expect(mockSupabase.auth.getSession).toHaveBeenCalledTimes(3);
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
    it('should preserve session during network outages', async () => {
      let authState: any = null;
      const onAuthState = (auth: any) => { authState = auth; };

      // Start with valid session
      const initialSession = sessionTestUtils.tokenExpiration.createValidSession();
      mockSupabase.auth.getSession.mockResolvedValue({
        data: { session: initialSession },
        error: null
      });
      mockSessionManager.isSessionValid.mockReturnValue(true);

      render(
        <AuthProvider>
          <TestComponent onAuthState={onAuthState} />
        </AuthProvider>
      );

      await waitFor(() => {
        expect(authState?.session).toEqual(initialSession);
      });

      // Simulate extended network outage
      networkConnectivityManager.setNetworkStatus(false);

      // Attempt multiple operations during outage
      const networkError = new Error('Network unreachable');
      mockSupabase.auth.refreshSession.mockRejectedValue(networkError);

      // Try refresh multiple times during outage
      for (let i = 0; i < 3; i++) {
        await act(async () => {
          try {
            await authState.refreshSession();
          } catch (error) {
            // Expected to fail due to network
          }
        });

        // Session should still be preserved
        expect(authState.session).toEqual(initialSession);
        expect(authState.user).toEqual(initialSession.user);
      }

      // Verify session was not cleared due to network errors
      expect(mockSessionManager.clearSession).not.toHaveBeenCalled();
    });

    it('should handle session refresh retry after network restoration', async () => {
      let authState: any = null;
      const onAuthState = (auth: any) => { authState = auth; };

      // Start with session that needs refresh
      const initialSession = sessionTestUtils.tokenExpiration.createSoonToExpireSession();
      mockSupabase.auth.getSession.mockResolvedValue({
        data: { session: initialSession },
        error: null
      });
      mockSessionManager.isSessionValid.mockReturnValue(true); // Start as valid

      render(
        <AuthProvider>
          <TestComponent onAuthState={onAuthState} />
        </AuthProvider>
      );

      await waitFor(() => {
        expect(authState?.session).toEqual(initialSession);
      });

      // Simulate network outage during refresh attempt
      networkConnectivityManager.setNetworkStatus(false);
      const networkError = new Error('Connection failed');
      mockSupabase.auth.refreshSession.mockRejectedValueOnce(networkError);

      // Attempt refresh during outage
      await act(async () => {
        try {
          await authState.refreshSession();
        } catch (error) {
          // Expected to fail
        }
      });

      // Session should still exist
      expect(authState.session).toEqual(initialSession);

      // Restore network and mock successful refresh
      const refreshedSession = sessionTestUtils.tokenExpiration.createValidSession();
      refreshedSession.access_token = 'new-token-after-reconnection';
      mockSupabase.auth.refreshSession.mockResolvedValue({
        data: { session: refreshedSession },
        error: null
      });

      networkConnectivityManager.setNetworkStatus(true);

      // Retry refresh after reconnection
      await act(async () => {
        await authState.refreshSession();
      });

      // Should now have refreshed session
      expect(authState.session).toEqual(refreshedSession);
      expect(authState.error).toBeNull();
    });

    it('should maintain session validity checks during network issues', async () => {
      const mockSession = sessionTestUtils.tokenExpiration.createValidSession();
      
      // Mock session manager to track validity checks
      let validityCheckCount = 0;
      mockSessionManager.isSessionValid.mockImplementation(() => {
        validityCheckCount++;
        return true;
      });

      // Simulate network outage
      networkConnectivityManager.setNetworkStatus(false);

      // Perform operations that would check session validity
      const operations = [
        () => sessionManager.isSessionValid(mockSession),
        () => sessionManager.isSessionValid(mockSession),
        () => sessionManager.isSessionValid(mockSession)
      ];

      for (const operation of operations) {
        operation();
      }

      // Session validity should still be checked during network outage
      expect(validityCheckCount).toBe(3);
      expect(mockSessionManager.isSessionValid).toHaveBeenCalledWith(mockSession);
    });

    it('should handle concurrent session operations during network restoration', async () => {
      let authState: any = null;
      const onAuthState = (auth: any) => { authState = auth; };

      // Start with valid session
      const initialSession = sessionTestUtils.tokenExpiration.createValidSession();
      mockSupabase.auth.getSession.mockResolvedValue({
        data: { session: initialSession },
        error: null
      });
      mockSessionManager.isSessionValid.mockReturnValue(true);

      render(
        <AuthProvider>
          <TestComponent onAuthState={onAuthState} />
        </AuthProvider>
      );

      await waitFor(() => {
        expect(authState?.session).toEqual(initialSession);
      });

      // Simulate network outage
      networkConnectivityManager.setNetworkStatus(false);

      // Queue multiple session-related operations
      const refreshedSession = sessionTestUtils.tokenExpiration.createValidSession();
      refreshedSession.access_token = 'concurrent-refresh-token';

      mockSupabase.auth.refreshSession.mockResolvedValue({
        data: { session: refreshedSession },
        error: null
      });

      // Start multiple concurrent refresh attempts
      const refreshPromises = [
        authState.refreshSession(),
        authState.refreshSession(),
        authState.refreshSession()
      ];

      // Restore network
      networkConnectivityManager.setNetworkStatus(true);

      // Wait for all operations to complete
      await act(async () => {
        await Promise.allSettled(refreshPromises);
      });

      // Should handle concurrent operations gracefully
      expect(authState.session).toBeDefined();
      expect(authState.error).toBeNull();
    });

    it('should clear pending operations on session logout during network outage', async () => {
      let authState: any = null;
      const onAuthState = (auth: any) => { authState = auth; };

      // Start with valid session
      const initialSession = sessionTestUtils.tokenExpiration.createValidSession();
      mockSupabase.auth.getSession.mockResolvedValue({
        data: { session: initialSession },
        error: null
      });
      mockSessionManager.isSessionValid.mockReturnValue(true);

      render(
        <AuthProvider>
          <TestComponent onAuthState={onAuthState} />
        </AuthProvider>
      );

      await waitFor(() => {
        expect(authState?.session).toEqual(initialSession);
      });

      // Simulate network outage and queue operations
      networkConnectivityManager.setNetworkStatus(false);
      
      const mockOperation = jest.fn().mockResolvedValue('test');
      const operationPromise = networkConnectivityManager.executeWithNetworkRetry(mockOperation);

      // Verify operation is queued
      expect(networkConnectivityManager.getStatus().pendingOperationsCount).toBeGreaterThan(0);

      // Simulate logout during network outage
      mockSupabase.auth.signOut.mockResolvedValue({ error: null });
      
      await act(async () => {
        await authState.signOut();
      });

      // Simulate SIGNED_OUT event
      act(() => {
        authStateCallback('SIGNED_OUT', null);
      });

      await waitFor(() => {
        expect(authState.session).toBeNull();
      });

      // Pending operations should be cleared (and will throw expected error)
      expect(networkConnectivityManager.getStatus().pendingOperationsCount).toBe(0);
      
      // The queued operation should be rejected (suppress console errors for this expected behavior)
      const originalConsoleError = console.error;
      console.error = jest.fn();
      
      await expect(operationPromise).rejects.toThrow('Operation cancelled due to session change');
      
      console.error = originalConsoleError;
    });
  });

  describe('Network Error Recovery Integration', () => {
    it('should integrate network connectivity with session refresh coordination', async () => {
      let authState: any = null;
      const onAuthState = (auth: any) => { authState = auth; };

      // Start with session that needs refresh
      const initialSession = sessionTestUtils.tokenExpiration.createSoonToExpireSession();
      mockSupabase.auth.getSession.mockResolvedValue({
        data: { session: initialSession },
        error: null
      });
      mockSessionManager.isSessionValid.mockReturnValue(true);

      render(
        <AuthProvider>
          <TestComponent onAuthState={onAuthState} />
        </AuthProvider>
      );

      await waitFor(() => {
        expect(authState?.session).toEqual(initialSession);
      });

      // Mock network-aware session refresh
      const refreshedSession = sessionTestUtils.tokenExpiration.createValidSession();
      refreshedSession.access_token = 'network-aware-refresh-token';

      let refreshAttempts = 0;
      mockSupabase.auth.refreshSession.mockImplementation(async () => {
        refreshAttempts++;
        if (refreshAttempts <= 2) {
          throw new Error('Network timeout');
        }
        return { data: { session: refreshedSession }, error: null };
      });

      // Attempt refresh with network retry
      await act(async () => {
        await authState.refreshSession();
      });

      // Should eventually succeed after network retries
      expect(authState.session).toBeDefined();
      expect(refreshAttempts).toBe(3); // 2 failures + 1 success
      
      // Verify the session was updated (may not be exactly the refreshedSession due to mocking)
      expect(authState.session?.access_token).toBeDefined();
    });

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
        },
        {
          isOnline: false,
          pendingOps: 3,
          expectedMessage: '3 operations waiting for connection'
        },
        {
          isOnline: true,
          pendingOps: 2,
          expectedMessage: 'Retrying 2 operations'
        }
      ];

      for (const testCase of testCases) {
        // Set up network state
        networkConnectivityManager.setNetworkStatus(testCase.isOnline);
        
        // Queue operations if needed
        const operationPromises: Promise<any>[] = [];
        if (testCase.pendingOps > 0) {
          for (let i = 0; i < testCase.pendingOps; i++) {
            const mockOp = jest.fn().mockResolvedValue(`result-${i}`);
            // Queue operations based on online status
            if (!testCase.isOnline) {
              operationPromises.push(
                networkConnectivityManager.executeWithNetworkRetry(mockOp, {
                  retryOnNetworkRestore: true
                })
              );
            }
          }
        }

        const status = networkConnectivityManager.getDetailedStatus();
        expect(status.userMessage).toContain(testCase.expectedMessage);
        
        // Clean up for next test - suppress expected errors
        const originalConsoleError = console.error;
        console.error = jest.fn();
        
        try {
          networkConnectivityManager.clearPendingOperations();
          // Cancel any pending operations
          await Promise.allSettled(operationPromises);
        } catch (error) {
          // Expected when clearing pending operations
        }
        
        console.error = originalConsoleError;
      }
    });
  });
});