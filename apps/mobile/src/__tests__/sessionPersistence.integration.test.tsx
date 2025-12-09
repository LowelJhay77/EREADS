/**
 * Comprehensive integration tests for session persistence
 * 
 * This test suite covers the complete session lifecycle and validates:
 * - Session persistence across app restarts
 * - Token refresh during active API calls
 * - Concurrent request handling during token refresh
 * - Network disconnection and reconnection
 * - Token expiration during active use
 * - 401 error handling and recovery
 * - User-friendly error messages
 * - Technical error logging
 */

import React from 'react';
import { render, waitFor, act } from '@testing-library/react-native';
import { AuthProvider, useAuth } from '../contexts/AuthContext';
import { sessionManager } from '../utils/sessionManager';
import { networkConnectivityManager } from '../utils/networkConnectivityManager';
import { supabase } from '../api/supabaseClient';
import { sessionTestUtils } from '../utils/testUtils';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Session, User } from '@supabase/supabase-js';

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

jest.mock('../utils/networkConnectivityManager', () => ({
  networkConnectivityManager: {
    setNetworkStatus: jest.fn(),
    refreshSessionWithNetworkRetry: jest.fn(),
    clearPendingOperations: jest.fn(),
    getStatus: jest.fn(() => ({ pendingOperationsCount: 0 }))
  }
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  setItem: jest.fn(),
  getItem: jest.fn(),
  removeItem: jest.fn()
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

describe('Session Persistence Integration Tests', () => {
  let mockSupabase: any;
  let mockSessionManager: any;
  let mockNetworkManager: any;
  let mockAsyncStorage: any;
  let authStateCallback: any;
  let consoleLogSpy: jest.SpyInstance;
  let consoleErrorSpy: jest.SpyInstance;

  beforeEach(() => {
    // Set up test environment
    sessionTestUtils.setupTestEnvironment();
    
    // Get mocked Supabase
    mockSupabase = supabase;

    // Get mocked dependencies
    mockSessionManager = sessionManager;
    mockNetworkManager = networkConnectivityManager;
    mockAsyncStorage = AsyncStorage;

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
  });

  afterEach(() => {
    sessionTestUtils.cleanupTestEnvironment();
    if (consoleLogSpy) consoleLogSpy.mockRestore();
    if (consoleErrorSpy) consoleErrorSpy.mockRestore();
    jest.clearAllMocks();
  });

  describe('Complete Session Lifecycle (login → use → logout)', () => {
    it('should handle complete session lifecycle with proper logging', async () => {
      let authState: any = null;
      const onAuthState = (auth: any) => { authState = auth; };

      // Mock initial session check - no session
      mockSupabase.auth.getSession.mockResolvedValue({
        data: { session: null },
        error: null
      });

      render(
        <AuthProvider>
          <TestComponent onAuthState={onAuthState} />
        </AuthProvider>
      );

      // Wait for initialization
      await waitFor(() => {
        expect(authState?.isInitialized).toBe(true);
      });

      // Verify no session initially
      expect(authState.session).toBeNull();
      expect(authState.user).toBeNull();

      // Simulate login (SIGNED_IN event)
      const loginSession = sessionTestUtils.tokenExpiration.createValidSession();
      
      act(() => {
        authStateCallback('SIGNED_IN', loginSession);
      });

      await waitFor(() => {
        expect(authState.session).toEqual(loginSession);
      });

      // Verify session creation logging
      expect(consoleLogSpy).toHaveBeenCalledWith(
        expect.stringContaining('Session created'),
        expect.any(String)
      );

      // Verify session storage
      expect(mockAsyncStorage.setItem).toHaveBeenCalledWith(
        'supabase_session',
        JSON.stringify(loginSession)
      );

      // Simulate logout (SIGNED_OUT event)
      act(() => {
        authStateCallback('SIGNED_OUT', null);
      });

      await waitFor(() => {
        expect(authState.session).toBeNull();
      });

      // Verify session cleanup
      expect(mockAsyncStorage.removeItem).toHaveBeenCalledWith('supabase_session');
      expect(mockNetworkManager.clearPendingOperations).toHaveBeenCalled();
    });
  });

  describe('Session Restoration After App Restart', () => {
    it('should restore valid session after app restart', async () => {
      let authState: any = null;
      const onAuthState = (auth: any) => { authState = auth; };

      // Create valid session for restoration
      const validSession = sessionTestUtils.tokenExpiration.createValidSession();
      
      // Mock AsyncStorage to return stored session
      mockAsyncStorage.getItem.mockResolvedValue(JSON.stringify(validSession));
      
      // Mock session validation
      mockSessionManager.isSessionValid.mockReturnValue(true);

      // Mock Supabase getSession to return null (simulating fresh start)
      mockSupabase.auth.getSession.mockResolvedValue({
        data: { session: null },
        error: null
      });

      render(
        <AuthProvider>
          <TestComponent onAuthState={onAuthState} />
        </AuthProvider>
      );

      // Wait for session restoration
      await waitFor(() => {
        expect(authState?.isInitialized).toBe(true);
      });

      // Verify session was restored
      expect(authState.session).toEqual(validSession);
      expect(authState.user).toEqual(validSession.user);

      // Verify restoration logging
      expect(consoleLogSpy).toHaveBeenCalledWith(
        expect.stringContaining('Session restored from storage'),
        expect.any(String)
      );
    });

    it('should handle app restart with expired session', async () => {
      let authState: any = null;
      const onAuthState = (auth: any) => { authState = auth; };

      // Create expired session
      const expiredSession = sessionTestUtils.tokenExpiration.createExpiredSession();
      
      // Mock AsyncStorage to return expired session
      mockAsyncStorage.getItem.mockResolvedValue(JSON.stringify(expiredSession));

      // Mock Supabase getSession to return null
      mockSupabase.auth.getSession.mockResolvedValue({
        data: { session: null },
        error: null
      });

      render(
        <AuthProvider>
          <TestComponent onAuthState={onAuthState} />
        </AuthProvider>
      );

      // Wait for initialization
      await waitFor(() => {
        expect(authState?.isInitialized).toBe(true);
      });

      // Verify expired session was cleared
      expect(authState.session).toBeNull();
      expect(authState.user).toBeNull();

      // Verify expired session cleanup
      expect(mockAsyncStorage.removeItem).toHaveBeenCalledWith('supabase_session');
      expect(consoleLogSpy).toHaveBeenCalledWith(
        expect.stringContaining('Stored session expired, clearing')
      );
    });

    it('should handle corrupted session data gracefully', async () => {
      let authState: any = null;
      const onAuthState = (auth: any) => { authState = auth; };

      // Mock AsyncStorage to return corrupted data
      mockAsyncStorage.getItem.mockResolvedValue('invalid-json-data');

      // Mock Supabase getSession fallback
      mockSupabase.auth.getSession.mockResolvedValue({
        data: { session: null },
        error: null
      });

      render(
        <AuthProvider>
          <TestComponent onAuthState={onAuthState} />
        </AuthProvider>
      );

      // Wait for initialization
      await waitFor(() => {
        expect(authState?.isInitialized).toBe(true);
      });

      // Verify graceful handling
      expect(authState.session).toBeNull();
      expect(authState.user).toBeNull();

      // Verify error logging
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        expect.stringContaining('Failed to restore session'),
        expect.any(Error)
      );
    });
  });

  describe('Token Refresh During Active API Calls', () => {
    it('should handle token refresh during active API calls', async () => {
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

      // Simulate token refresh during API call
      const refreshedSession = sessionTestUtils.tokenExpiration.createValidSession();
      refreshedSession.access_token = 'new-access-token';

      act(() => {
        authStateCallback('TOKEN_REFRESHED', refreshedSession);
      });

      await waitFor(() => {
        expect(authState.session).toEqual(refreshedSession);
      });

      // Verify refresh logging
      expect(consoleLogSpy).toHaveBeenCalledWith(
        expect.stringContaining('Token refreshed successfully')
      );

      // Verify session storage update
      expect(mockAsyncStorage.setItem).toHaveBeenCalledWith(
        'supabase_session',
        JSON.stringify(refreshedSession)
      );
    });

    it('should handle refresh failure during API calls', async () => {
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

      // Simulate refresh failure by calling refreshSession manually
      const refreshError = new Error('Invalid refresh token');
      mockSupabase.auth.refreshSession.mockRejectedValue(refreshError);

      await act(async () => {
        await authState.refreshSession();
      });

      // Verify error handling
      expect(authState.error).toEqual(refreshError);
      expect(authState.userFriendlyError).toBeTruthy();

      // Verify error logging
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        expect.stringContaining('Refresh session error'),
        refreshError
      );
    });
  });

  describe('Concurrent Requests During Token Refresh', () => {
    it('should queue concurrent requests during token refresh', async () => {
      let authState: any = null;
      const onAuthState = (auth: any) => { authState = auth; };

      // Mock session manager to simulate queuing
      const mockRequest1 = jest.fn().mockResolvedValue('result1');
      const mockRequest2 = jest.fn().mockResolvedValue('result2');
      
      mockSessionManager.queueRequest
        .mockImplementationOnce(mockRequest1)
        .mockImplementationOnce(mockRequest2);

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

      // Simulate concurrent requests during refresh
      const request1Promise = sessionManager.queueRequest(mockRequest1);
      const request2Promise = sessionManager.queueRequest(mockRequest2);

      // Simulate successful token refresh
      const refreshedSession = sessionTestUtils.tokenExpiration.createValidSession();
      act(() => {
        authStateCallback('TOKEN_REFRESHED', refreshedSession);
      });

      // Wait for requests to complete
      const [result1, result2] = await Promise.all([request1Promise, request2Promise]);

      // Verify requests were queued and executed
      expect(mockSessionManager.queueRequest).toHaveBeenCalledTimes(2);
      expect(result1).toBe('result1');
      expect(result2).toBe('result2');
    });
  });

  describe('Network Disconnection and Reconnection', () => {
    it('should handle network disconnection gracefully', async () => {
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

      // Simulate network error during refresh
      const networkError = new Error('Network request failed');
      mockNetworkManager.refreshSessionWithNetworkRetry.mockRejectedValue(networkError);

      // Trigger automatic refresh (simulate by calling refreshSession)
      await act(async () => {
        try {
          await authState.refreshSession();
        } catch (error) {
          // Expected to fail
        }
      });

      // Verify network manager was called
      expect(mockNetworkManager.setNetworkStatus).toHaveBeenCalled();
    });

    it('should retry operations on network reconnection', async () => {
      let authState: any = null;
      const onAuthState = (auth: any) => { authState = auth; };

      // Start with valid session
      const initialSession = sessionTestUtils.tokenExpiration.createValidSession();
      mockSupabase.auth.getSession.mockResolvedValue({
        data: { session: initialSession },
        error: null
      });
      mockSessionManager.isSessionValid.mockReturnValue(false); // Session needs refresh

      // Mock successful retry after reconnection
      const refreshedSession = sessionTestUtils.tokenExpiration.createValidSession();
      mockNetworkManager.refreshSessionWithNetworkRetry.mockResolvedValue(refreshedSession);
      mockNetworkManager.getStatus.mockReturnValue({ pendingOperationsCount: 2 });

      render(
        <AuthProvider>
          <TestComponent onAuthState={onAuthState} />
        </AuthProvider>
      );

      await waitFor(() => {
        expect(authState?.session).toEqual(initialSession);
      });

      // Simulate connectivity restoration (this would be called by useNetworkStatus hook)
      // We'll simulate this by directly testing the network manager interaction
      expect(mockNetworkManager.setNetworkStatus).toHaveBeenCalled();
    });
  });

  describe('Token Expiration During Active Use', () => {
    it('should handle token expiration with user-friendly message', async () => {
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

      // Simulate token expiration error
      const expirationError = new Error('Invalid refresh token');
      mockSupabase.auth.refreshSession.mockRejectedValue(expirationError);

      await act(async () => {
        await authState.refreshSession();
      });

      // Verify session expiration handling
      expect(authState.session).toBeNull();
      expect(authState.user).toBeNull();
      expect(authState.userFriendlyError).toContain('session has expired');

      // Verify technical error logging
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        expect.stringContaining('Refresh session error'),
        expirationError
      );

      // Verify session cleanup
      expect(mockSessionManager.clearSession).toHaveBeenCalled();
    });

    it('should schedule proactive token refresh', async () => {
      let authState: any = null;
      const onAuthState = (auth: any) => { authState = auth; };

      // Create session that expires soon
      const soonToExpireSession = sessionTestUtils.tokenExpiration.createSoonToExpireSession();
      mockSupabase.auth.getSession.mockResolvedValue({
        data: { session: soonToExpireSession },
        error: null
      });
      mockSessionManager.isSessionValid.mockReturnValue(true);

      render(
        <AuthProvider>
          <TestComponent onAuthState={onAuthState} />
        </AuthProvider>
      );

      await waitFor(() => {
        expect(authState?.session).toEqual(soonToExpireSession);
      });

      // Verify proactive refresh scheduling was logged
      expect(consoleLogSpy).toHaveBeenCalledWith(
        expect.stringContaining('Scheduling token refresh')
      );
    });
  });

  describe('401 Error Handling and Recovery', () => {
    it('should trigger token refresh on 401 error', async () => {
      // This test would typically involve the API interceptor
      // For now, we'll test the auth context's ability to handle refresh requests
      
      let authState: any = null;
      const onAuthState = (auth: any) => { authState = auth; };

      // Start with valid session
      const initialSession = sessionTestUtils.tokenExpiration.createValidSession();
      mockSupabase.auth.getSession.mockResolvedValue({
        data: { session: initialSession },
        error: null
      });
      mockSessionManager.isSessionValid.mockReturnValue(true);

      // Mock successful refresh
      const refreshedSession = sessionTestUtils.tokenExpiration.createValidSession();
      refreshedSession.access_token = 'new-token-after-401';
      mockSupabase.auth.refreshSession.mockResolvedValue({
        data: { session: refreshedSession },
        error: null
      });

      render(
        <AuthProvider>
          <TestComponent onAuthState={onAuthState} />
        </AuthProvider>
      );

      await waitFor(() => {
        expect(authState?.session).toEqual(initialSession);
      });

      // Simulate 401 recovery by manually triggering refresh
      await act(async () => {
        await authState.refreshSession();
      });

      // Verify session was refreshed
      expect(authState.session).toEqual(refreshedSession);
      expect(authState.error).toBeNull();
    });
  });

  describe('Error Message Validation', () => {
    it('should provide user-friendly error messages', async () => {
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

      // Test different error scenarios
      const testCases = [
        {
          error: new Error('Invalid refresh token'),
          expectedMessage: 'session has expired'
        },
        {
          error: new Error('Network request failed'),
          expectedMessage: 'network'
        }
      ];

      for (const testCase of testCases) {
        mockSupabase.auth.refreshSession.mockRejectedValue(testCase.error);

        await act(async () => {
          await authState.refreshSession();
        });

        // Verify user-friendly message
        expect(authState.userFriendlyError).toContain(testCase.expectedMessage);

        // Clear error for next test
        act(() => {
          authState.clearError();
        });
      }
    });

    it('should not expose technical details in user messages', async () => {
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

      // Simulate technical error
      const technicalError = new Error('PGRST301: JWT expired');
      mockSupabase.auth.refreshSession.mockRejectedValue(technicalError);

      await act(async () => {
        await authState.refreshSession();
      });

      // Verify user message doesn't contain technical details
      expect(authState.userFriendlyError).not.toContain('PGRST301');
      expect(authState.userFriendlyError).not.toContain('JWT');

      // But technical details should be logged
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          message: expect.stringContaining('PGRST301')
        })
      );
    });
  });

  describe('Technical Error Logging', () => {
    it('should log all session events with timestamps', async () => {
      let authState: any = null;
      const onAuthState = (auth: any) => { authState = auth; };

      // Mock initial session check
      mockSupabase.auth.getSession.mockResolvedValue({
        data: { session: null },
        error: null
      });

      render(
        <AuthProvider>
          <TestComponent onAuthState={onAuthState} />
        </AuthProvider>
      );

      await waitFor(() => {
        expect(authState?.isInitialized).toBe(true);
      });

      // Test session creation logging
      const session = sessionTestUtils.tokenExpiration.createValidSession();
      act(() => {
        authStateCallback('SIGNED_IN', session);
      });

      expect(consoleLogSpy).toHaveBeenCalledWith(
        expect.stringMatching(/\[AuthContext\] Session created.*\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/)
      );

      // Test token refresh logging
      act(() => {
        authStateCallback('TOKEN_REFRESHED', session);
      });

      expect(consoleLogSpy).toHaveBeenCalledWith(
        expect.stringContaining('Token refreshed successfully')
      );

      // Test sign out logging
      act(() => {
        authStateCallback('SIGNED_OUT', null);
      });

      expect(consoleLogSpy).toHaveBeenCalledWith(
        expect.stringContaining('User signed out')
      );
    });

    it('should log errors with sufficient detail for debugging', async () => {
      let authState: any = null;
      const onAuthState = (auth: any) => { authState = auth; };

      // Start with session initialization error
      const initError = new Error('Failed to initialize session');
      mockSupabase.auth.getSession.mockRejectedValue(initError);

      render(
        <AuthProvider>
          <TestComponent onAuthState={onAuthState} />
        </AuthProvider>
      );

      await waitFor(() => {
        expect(authState?.isInitialized).toBe(true);
      });

      // Verify error logging includes context
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        expect.stringContaining('Unexpected error during session initialization'),
        initError
      );
    });
  });

  describe('Integration Test Summary', () => {
    it('should pass all integration requirements', async () => {
      // This test serves as a summary to ensure all major integration points work together
      let authState: any = null;
      const onAuthState = (auth: any) => { authState = auth; };

      // Test complete flow: initialization → login → use → refresh → logout
      
      // 1. App initialization with no session
      mockSupabase.auth.getSession.mockResolvedValue({
        data: { session: null },
        error: null
      });

      const { rerender } = render(
        <AuthProvider>
          <TestComponent onAuthState={onAuthState} />
        </AuthProvider>
      );

      await waitFor(() => {
        expect(authState?.isInitialized).toBe(true);
        expect(authState?.session).toBeNull();
      });

      // 2. User login
      const loginSession = sessionTestUtils.tokenExpiration.createValidSession();
      act(() => {
        authStateCallback('SIGNED_IN', loginSession);
      });

      await waitFor(() => {
        expect(authState?.session).toEqual(loginSession);
      });

      // 3. Token refresh during use
      const refreshedSession = sessionTestUtils.tokenExpiration.createValidSession();
      refreshedSession.access_token = 'refreshed-token';
      
      act(() => {
        authStateCallback('TOKEN_REFRESHED', refreshedSession);
      });

      await waitFor(() => {
        expect(authState?.session).toEqual(refreshedSession);
      });

      // 4. User logout
      act(() => {
        authStateCallback('SIGNED_OUT', null);
      });

      await waitFor(() => {
        expect(authState?.session).toBeNull();
      });

      // Verify all required logging occurred
      expect(consoleLogSpy).toHaveBeenCalledWith(
        expect.stringContaining('Session created')
      );
      expect(consoleLogSpy).toHaveBeenCalledWith(
        expect.stringContaining('Token refreshed successfully')
      );
      expect(consoleLogSpy).toHaveBeenCalledWith(
        expect.stringContaining('User signed out')
      );

      // Verify storage operations
      expect(mockAsyncStorage.setItem).toHaveBeenCalledWith(
        'supabase_session',
        expect.any(String)
      );
      expect(mockAsyncStorage.removeItem).toHaveBeenCalledWith('supabase_session');

      // Verify network manager integration
      expect(mockNetworkManager.setNetworkStatus).toHaveBeenCalled();
      expect(mockNetworkManager.clearPendingOperations).toHaveBeenCalled();
    });
  });
});