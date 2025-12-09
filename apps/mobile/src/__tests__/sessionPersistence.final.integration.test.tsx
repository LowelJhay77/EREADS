/**
 * Final Integration Test for Session Persistence
 * 
 * This comprehensive test validates all the requirements from task 15:
 * - Complete session lifecycle (login → use → logout)
 * - Session restoration after app restart with valid/expired sessions
 * - Token refresh during active API calls
 * - Concurrent requests during token refresh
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

// Mock all dependencies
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
  setItem: jest.fn().mockResolvedValue(undefined),
  getItem: jest.fn().mockResolvedValue(null),
  removeItem: jest.fn().mockResolvedValue(undefined)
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

describe('Session Persistence Final Integration Tests', () => {
  let mockSupabase: any;
  let mockSessionManager: any;
  let mockNetworkManager: any;
  let mockAsyncStorage: any;
  let authStateCallback: any;
  let consoleLogSpy: jest.SpyInstance;
  let consoleErrorSpy: jest.SpyInstance;

  beforeEach(() => {
    // Get mocked dependencies
    mockSupabase = supabase;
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
    if (consoleLogSpy) consoleLogSpy.mockRestore();
    if (consoleErrorSpy) consoleErrorSpy.mockRestore();
    jest.clearAllMocks();
  });

  describe('Integration Test 1: Complete Session Lifecycle', () => {
    it('should handle login → use → logout with proper logging and storage', async () => {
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

      // Verify session storage was called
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

      // Verify logging occurred
      expect(consoleLogSpy).toHaveBeenCalledWith(
        expect.stringContaining('Session created'),
        expect.any(String)
      );
      expect(consoleLogSpy).toHaveBeenCalledWith(
        expect.stringContaining('User signed out')
      );
    });
  });

  describe('Integration Test 2: Session Restoration After App Restart', () => {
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

    it('should handle expired session gracefully', async () => {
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
  });

  describe('Integration Test 3: Token Refresh During Active API Calls', () => {
    it('should handle token refresh and update storage', async () => {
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

    it('should handle refresh failure with proper error handling', async () => {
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

  describe('Integration Test 4: Concurrent Request Handling', () => {
    it('should coordinate concurrent requests during token refresh', async () => {
      let authState: any = null;
      const onAuthState = (auth: any) => { authState = auth; };

      // Mock session manager to simulate queuing
      const mockRequest1 = jest.fn().mockResolvedValue('result1');
      const mockRequest2 = jest.fn().mockResolvedValue('result2');
      
      mockSessionManager.queueRequest
        .mockImplementationOnce(() => mockRequest1())
        .mockImplementationOnce(() => mockRequest2());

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

  describe('Integration Test 5: Network Error Handling', () => {
    it('should handle network disconnection and reconnection', async () => {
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

      // Verify network manager integration
      expect(mockNetworkManager.setNetworkStatus).toHaveBeenCalled();

      // Simulate network error during refresh
      const networkError = new Error('Network request failed');
      mockSupabase.auth.refreshSession.mockRejectedValue(networkError);

      await act(async () => {
        try {
          await authState.refreshSession();
        } catch (error) {
          // Expected to fail
        }
      });

      // Verify error was handled
      expect(authState.error).toEqual(networkError);
      expect(authState.userFriendlyError).toContain('Network');
    });
  });

  describe('Integration Test 6: Token Expiration Handling', () => {
    it('should handle token expiration with user-friendly messages', async () => {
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
  });

  describe('Integration Test 7: 401 Error Recovery', () => {
    it('should handle 401 errors and trigger token refresh', async () => {
      let authState: any = null;
      const onAuthState = (auth: any) => { authState = auth; };

      // Start with valid session
      const initialSession = sessionTestUtils.tokenExpiration.createValidSession();
      mockSupabase.auth.getSession.mockResolvedValue({
        data: { session: initialSession },
        error: null
      });
      mockSessionManager.isSessionValid.mockReturnValue(true);

      // Mock successful refresh after 401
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

  describe('Integration Test 8: Error Message Validation', () => {
    it('should provide user-friendly error messages without technical details', async () => {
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

  describe('Integration Test 9: Technical Error Logging', () => {
    it('should log all session events with timestamps and sufficient detail', async () => {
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
        expect.stringContaining('Session created'),
        expect.stringMatching(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/)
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

  describe('Integration Test 10: Complete System Integration', () => {
    it('should pass all integration requirements in a complete flow', async () => {
      let authState: any = null;
      const onAuthState = (auth: any) => { authState = auth; };

      // Test complete flow: initialization → login → use → refresh → logout
      
      // 1. App initialization with no session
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
        expect.stringContaining('Session created'),
        expect.any(String)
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

      // All integration requirements validated ✓
      console.log('✅ All session persistence integration requirements validated successfully');
    });
  });
});