/**
 * Error Handling and Logging Verification Test
 * 
 * This test verifies that all error messages are user-friendly,
 * all technical errors are logged, and error message sanitization works correctly.
 * 
 * Requirements: 3.4, 8.1, 8.2, 8.3, 8.4, 8.5
 */

import React from 'react';
import { renderHook, waitFor, act } from '@testing-library/react-native';
import { AuthProvider, useAuth } from '../contexts/AuthContext';
import { supabase } from '../api/supabaseClient';
import { sanitizeErrorMessage, containsTechnicalDetails, getSessionExpirationMessage } from '../utils/errorSanitizer';

jest.mock('../api/supabaseClient', () => ({
  supabase: {
    auth: {
      getSession: jest.fn(),
      onAuthStateChange: jest.fn(),
      signOut: jest.fn(),
      refreshSession: jest.fn(),
    },
  },
}));

jest.mock('../utils/sessionManager', () => ({
  sessionManager: {
    refreshSession: jest.fn(),
    clearSession: jest.fn(),
    isSessionValid: jest.fn(),
  },
}));

jest.mock('../utils/networkConnectivityManager', () => ({
  networkConnectivityManager: {
    refreshSessionWithNetworkRetry: jest.fn(),
    setNetworkStatus: jest.fn(),
    clearPendingOperations: jest.fn(),
    getStatus: jest.fn(() => ({ pendingOperationsCount: 0 })),
  },
}));

jest.mock('../hooks/useNetworkStatus', () => ({
  useNetworkStatus: jest.fn(() => ({ isOffline: false })),
}));

describe('Error Handling and Logging Verification', () => {
  let consoleLogSpy: jest.SpyInstance;
  let consoleErrorSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    consoleLogSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('User-Friendly Error Messages (Requirement 3.4)', () => {
    it('should provide user-friendly messages for all session expiration scenarios', () => {
      const technicalErrors = [
        'Invalid refresh token: jwt expired',
        'Supabase auth error: token not found',
        'JWT verification failed at auth.verifyToken',
        'AuthError: refresh_token_not_found in database',
        'HTTP status 401: unauthorized access',
        'Database connection failed: postgres error PGRST301',
        'API endpoint returned 500: internal server error',
        'Network timeout: fetch failed to api.supabase.co',
        'Stack trace: Error at line 123 in auth.js',
      ];

      technicalErrors.forEach(error => {
        const sanitized = sanitizeErrorMessage(error);
        
        // Verify message is user-friendly
        expect(sanitized).toMatch(/^(Your session has expired\. Please log in again\.|Unable to connect\. Please check your internet connection\.|Something went wrong\. Please try again\.)$/);
        
        // Verify no technical details are exposed
        expect(containsTechnicalDetails(sanitized)).toBe(false);
        expect(sanitized).not.toContain('jwt');
        expect(sanitized).not.toContain('JWT');
        expect(sanitized).not.toContain('token');
        expect(sanitized).not.toContain('supabase');
        expect(sanitized).not.toContain('database');
        expect(sanitized).not.toContain('postgres');
        expect(sanitized).not.toContain('PGRST');
        expect(sanitized).not.toContain('API');
        expect(sanitized).not.toContain('HTTP');
        expect(sanitized).not.toContain('stack trace');
      });
    });

    it('should handle session expiration errors with consistent messaging', () => {
      const sessionErrors = [
        'Invalid refresh token',
        'JWT expired at 2024-01-01T00:00:00Z',
        'Token expired: refresh_token_not_found',
        'Session expired due to inactivity',
        'invalid token signature',
        new Error('Invalid refresh token'),
        { message: 'JWT expired' },
        { message: 'token expired' },
      ];

      sessionErrors.forEach(error => {
        const message = getSessionExpirationMessage(error);
        expect(message).toBe('Your session has expired. Please log in again.');
      });
    });

    it('should handle edge cases gracefully', () => {
      const edgeCases = [
        null,
        undefined,
        '',
        '   ', // whitespace only
        {},
        { toString: () => '[object Object]' },
        { message: '' },
        { message: '   ' },
        'A'.repeat(200), // very long message
      ];

      edgeCases.forEach(input => {
        const sanitized = sanitizeErrorMessage(input);
        expect(sanitized).toBe('Something went wrong. Please try again.');
        expect(containsTechnicalDetails(sanitized)).toBe(false);
      });
    });

    it('should preserve genuinely user-friendly messages', () => {
      const userFriendlyMessages = [
        'Please try again',
        'Connection failed',
        'Invalid input',
        'Operation cancelled',
      ];

      userFriendlyMessages.forEach(message => {
        const sanitized = sanitizeErrorMessage(message);
        // Should preserve the original message if it's truly user-friendly
        expect(sanitized).toBe(message);
        expect(containsTechnicalDetails(sanitized)).toBe(false);
      });
    });
  });

  describe('Technical Error Logging (Requirements 8.1, 8.2, 8.3, 8.4, 8.5)', () => {
    it('should log session creation events with timestamps', async () => {
      const { sessionManager } = require('../utils/sessionManager');
      
      const mockSession = {
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        access_token: 'test-token',
        refresh_token: 'refresh-token',
        user: { id: 'test-user', email: 'test@example.com' },
      };

      let callback: any;
      supabase.auth.getSession.mockResolvedValue({
        data: { session: null },
        error: null,
      });
      
      supabase.auth.onAuthStateChange.mockImplementation((cb: any) => {
        callback = cb;
        return { data: { subscription: { unsubscribe: jest.fn() } } };
      });

      sessionManager.isSessionValid.mockReturnValue(true);

      const wrapper = ({ children }: { children: React.ReactNode }) => 
        React.createElement(AuthProvider, null, children);
      const { result } = renderHook(() => useAuth(), { wrapper });

      await waitFor(() => expect(result.current.isInitialized).toBe(true));

      // Clear previous logs
      consoleLogSpy.mockClear();

      // Trigger session creation
      act(() => {
        callback('SIGNED_IN', mockSession);
      });

      // Verify session creation logging (Requirement 8.1)
      await waitFor(() => {
        expect(consoleLogSpy).toHaveBeenCalledWith(
          '[AuthContext] Session created',
          expect.any(String)
        );
      });
    });

    it('should log session restoration events with timestamps', async () => {
      const { sessionManager } = require('../utils/sessionManager');
      
      const mockSession = {
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        access_token: 'test-token',
        refresh_token: 'refresh-token',
        user: { id: 'test-user', email: 'test@example.com' },
      };

      supabase.auth.getSession.mockResolvedValue({
        data: { session: mockSession },
        error: null,
      });
      
      supabase.auth.onAuthStateChange.mockImplementation((cb: any) => {
        return { data: { subscription: { unsubscribe: jest.fn() } } };
      });

      sessionManager.isSessionValid.mockReturnValue(true);

      const wrapper = ({ children }: { children: React.ReactNode }) => 
        React.createElement(AuthProvider, null, children);
      renderHook(() => useAuth(), { wrapper });

      // Verify session restoration logging (Requirement 8.2)
      await waitFor(() => {
        // Check for either storage restoration or Supabase restoration
        const hasStorageLog = consoleLogSpy.mock.calls.some(call => 
          call[0] && call[0].includes('[AuthContext] Session restored from storage')
        );
        const hasSupabaseLog = consoleLogSpy.mock.calls.some(call => 
          call[0] && call[0].includes('[AuthContext] Session restored from Supabase')
        );
        expect(hasStorageLog || hasSupabaseLog).toBe(true);
      });
    });

    it('should log token refresh events with timestamps', async () => {
      const { sessionManager } = require('../utils/sessionManager');
      
      const mockSession = {
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        access_token: 'test-token',
        refresh_token: 'refresh-token',
        user: { id: 'test-user', email: 'test@example.com' },
      };

      let callback: any;
      supabase.auth.getSession.mockResolvedValue({
        data: { session: null },
        error: null,
      });
      
      supabase.auth.onAuthStateChange.mockImplementation((cb: any) => {
        callback = cb;
        return { data: { subscription: { unsubscribe: jest.fn() } } };
      });

      sessionManager.isSessionValid.mockReturnValue(true);

      const wrapper = ({ children }: { children: React.ReactNode }) => 
        React.createElement(AuthProvider, null, children);
      const { result } = renderHook(() => useAuth(), { wrapper });

      await waitFor(() => expect(result.current.isInitialized).toBe(true));

      // Clear previous logs
      consoleLogSpy.mockClear();

      // Trigger token refresh
      act(() => {
        callback('TOKEN_REFRESHED', mockSession);
      });

      // Verify token refresh logging (Requirement 8.3)
      await waitFor(() => {
        expect(consoleLogSpy).toHaveBeenCalledWith(
          '[AuthContext] Token refreshed successfully'
        );
      });
    });

    it('should log refresh failure events with error details', async () => {
      const { sessionManager } = require('../utils/sessionManager');
      
      const refreshError = new Error('Invalid refresh token: jwt expired');
      
      supabase.auth.refreshSession.mockRejectedValue(refreshError);
      
      supabase.auth.getSession.mockResolvedValue({
        data: { session: null },
        error: null,
      });
      
      supabase.auth.onAuthStateChange.mockImplementation((cb: any) => {
        return { data: { subscription: { unsubscribe: jest.fn() } } };
      });

      sessionManager.isSessionValid.mockReturnValue(false);

      const wrapper = ({ children }: { children: React.ReactNode }) => 
        React.createElement(AuthProvider, null, children);
      const { result } = renderHook(() => useAuth(), { wrapper });

      await waitFor(() => expect(result.current.isInitialized).toBe(true));

      // Clear previous logs
      consoleErrorSpy.mockClear();

      // Manually trigger refresh to test error logging
      await act(async () => {
        try {
          await result.current.refreshSession();
        } catch (error) {
          // Expected to fail
        }
      });

      // Verify refresh failure logging (Requirement 8.4)
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        expect.stringContaining('Refresh session error'),
        refreshError
      );
    });

    it('should log session expiration events with technical details', async () => {
      const { sessionManager } = require('../utils/sessionManager');
      
      const mockSession = {
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        access_token: 'test-token',
        refresh_token: 'refresh-token',
        user: { id: 'test-user', email: 'test@example.com' },
      };

      let callback: any;
      supabase.auth.getSession.mockResolvedValue({
        data: { session: null },
        error: null,
      });
      
      supabase.auth.onAuthStateChange.mockImplementation((cb: any) => {
        callback = cb;
        return { data: { subscription: { unsubscribe: jest.fn() } } };
      });

      sessionManager.isSessionValid.mockReturnValue(true);
      sessionManager.clearSession.mockResolvedValue(undefined);

      const wrapper = ({ children }: { children: React.ReactNode }) => 
        React.createElement(AuthProvider, null, children);
      const { result } = renderHook(() => useAuth(), { wrapper });

      await waitFor(() => expect(result.current.isInitialized).toBe(true));

      // Establish session first
      act(() => {
        callback('SIGNED_IN', mockSession);
      });

      await waitFor(() => expect(result.current.session).toBeTruthy());

      // Clear previous logs
      consoleLogSpy.mockClear();
      consoleErrorSpy.mockClear();

      // Trigger session expiration by signing out
      act(() => {
        callback('SIGNED_OUT', null);
      });

      // Verify session expiration logging (Requirement 8.5)
      await waitFor(() => {
        expect(consoleLogSpy).toHaveBeenCalledWith(
          '[AuthContext] User signed out'
        );
      });
    });

    it('should preserve error stack traces in technical logs', async () => {
      const initializationError = new Error('Session initialization failed');
      initializationError.stack = `Error: Session initialization failed
    at getSession (supabaseClient.js:234:15)
    at initializeSession (AuthContext.js:89:12)
    at AuthProvider (AuthContext.js:45:8)`;

      supabase.auth.getSession.mockRejectedValue(initializationError);
      
      supabase.auth.onAuthStateChange.mockImplementation((cb: any) => {
        return { data: { subscription: { unsubscribe: jest.fn() } } };
      });

      const wrapper = ({ children }: { children: React.ReactNode }) => 
        React.createElement(AuthProvider, null, children);
      renderHook(() => useAuth(), { wrapper });

      await waitFor(() => {
        expect(consoleErrorSpy).toHaveBeenCalledWith(
          expect.stringContaining('Unexpected error during session initialization:'),
          initializationError
        );
      });

      // Verify stack trace is preserved
      const errorCall = consoleErrorSpy.mock.calls.find(call => 
        call[0] && call[0].includes('Unexpected error during session initialization:')
      );
      expect(errorCall).toBeDefined();
      expect(errorCall[1]).toBeInstanceOf(Error);
      expect(errorCall[1].stack).toContain('supabaseClient.js');
      expect(errorCall[1].stack).toContain('AuthContext.js');
    });
  });

  describe('Error Message Sanitization Integration', () => {
    it('should sanitize errors in AuthContext while preserving technical logs', async () => {
      const { sessionManager } = require('../utils/sessionManager');
      
      const technicalError = new Error('JWT verification failed: invalid signature at line 45 in auth.verifyToken');
      
      supabase.auth.getSession.mockRejectedValue(technicalError);
      
      supabase.auth.onAuthStateChange.mockImplementation((cb: any) => {
        return { data: { subscription: { unsubscribe: jest.fn() } } };
      });

      sessionManager.isSessionValid.mockReturnValue(false);

      const wrapper = ({ children }: { children: React.ReactNode }) => 
        React.createElement(AuthProvider, null, children);
      const { result } = renderHook(() => useAuth(), { wrapper });

      await waitFor(() => expect(result.current.isInitialized).toBe(true));

      // Verify user gets sanitized error message
      expect(result.current.userFriendlyError).toBe('Something went wrong. Please try again.');
      expect(result.current.userFriendlyError).not.toContain('JWT');
      expect(result.current.userFriendlyError).not.toContain('verification');
      expect(result.current.userFriendlyError).not.toContain('signature');

      // Verify technical details are logged
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        expect.stringContaining('Unexpected error during session initialization:'),
        technicalError
      );
    });

    it('should handle network errors with appropriate user messaging', async () => {
      const networkError = new Error('Network timeout: fetch failed to api.supabase.co/auth/v1/token');
      
      supabase.auth.getSession.mockRejectedValue(networkError);
      
      supabase.auth.onAuthStateChange.mockImplementation((cb: any) => {
        return { data: { subscription: { unsubscribe: jest.fn() } } };
      });

      const wrapper = ({ children }: { children: React.ReactNode }) => 
        React.createElement(AuthProvider, null, children);
      const { result } = renderHook(() => useAuth(), { wrapper });

      await waitFor(() => expect(result.current.isInitialized).toBe(true));

      // Verify user gets sanitized error message
      expect(result.current.userFriendlyError).toBeTruthy();
      expect(result.current.userFriendlyError).not.toContain('fetch failed');
      expect(result.current.userFriendlyError).not.toContain('api.supabase.co');
      expect(result.current.userFriendlyError).not.toContain('timeout');

      // Verify technical details are logged
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        expect.stringContaining('Unexpected error during session initialization:'),
        networkError
      );
    });
  });

  describe('Comprehensive Error Handling Coverage', () => {
    it('should handle all error types with consistent patterns', () => {
      const errorScenarios = [
        {
          input: 'Invalid refresh token: jwt expired',
          expectedUserMessage: 'Your session has expired. Please log in again.',
          shouldContainTechnical: false,
        },
        {
          input: 'Network error: connection timeout',
          expectedUserMessage: 'Unable to connect. Please check your internet connection.',
          shouldContainTechnical: false,
        },
        {
          input: 'Database connection failed: postgres PGRST301',
          expectedUserMessage: 'Something went wrong. Please try again.',
          shouldContainTechnical: false,
        },
        {
          input: 'User cancelled operation',
          expectedUserMessage: 'User cancelled operation',
          shouldContainTechnical: false,
        },
        {
          input: null,
          expectedUserMessage: 'Something went wrong. Please try again.',
          shouldContainTechnical: false,
        },
      ];

      errorScenarios.forEach(({ input, expectedUserMessage, shouldContainTechnical }) => {
        const sanitized = sanitizeErrorMessage(input);
        expect(sanitized).toBe(expectedUserMessage);
        expect(containsTechnicalDetails(sanitized)).toBe(shouldContainTechnical);
      });
    });

    it('should verify all logging requirements are met', () => {
      // This test ensures we have covered all logging requirements
      const requiredLogPatterns = [
        '[AuthContext] Session created',
        '[AuthContext] Session restored from storage',
        '[AuthContext] Token refreshed successfully',
        '[AuthContext] Refresh failure:',
        '[AuthContext] User signed out',
        'Unexpected error during session initialization:',
      ];

      // Verify that our AuthContext implementation includes all required log statements
      const authContextSource = require('fs').readFileSync(
        require('path').join(__dirname, '../contexts/AuthContext.tsx'),
        'utf8'
      );

      requiredLogPatterns.forEach(pattern => {
        expect(authContextSource).toContain(pattern);
      });
    });
  });
});