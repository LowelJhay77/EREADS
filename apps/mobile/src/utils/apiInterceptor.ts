/**
 * API Interceptor for 401 Error Handling with Token Refresh and Network Awareness
 * 
 * This module provides an interceptor that automatically handles 401 errors
 * by triggering token refresh and retrying the original request. It also
 * integrates with network connectivity monitoring for better error handling.
 */

import { sessionManager } from './sessionManager';
import { networkConnectivityManager } from './networkConnectivityManager';
import { isNetworkError } from './retryHelper';
import { supabase } from '../api/supabaseClient';

// Navigation will be injected by the app
let navigationHandler: (() => void) | null = null;

/**
 * Set the navigation handler for when token refresh fails
 * This should be called during app initialization
 */
export function setNavigationHandler(handler: () => void) {
  navigationHandler = handler;
}

/**
 * Navigate to login screen when token refresh fails
 */
function navigateToLogin() {
  if (navigationHandler) {
    console.log('[ApiInterceptor] Navigating to login due to refresh failure');
    navigationHandler();
  } else {
    console.warn('[ApiInterceptor] No navigation handler set, cannot navigate to login');
  }
}

/**
 * Check if an error is a 401 Unauthorized error
 */
export function is401Error(error: any): boolean {
  return error?.status === 401 || 
         error?.statusCode === 401 || 
         (error?.message && error.message.toLowerCase().includes('unauthorized'));
}

/**
 * API Interceptor that handles 401 errors with automatic token refresh and network awareness
 * 
 * @param apiCall - The API function to execute
 * @param options - Configuration options for network handling
 * @returns Promise resolving to the API call result
 * @throws Error if the API call fails after refresh attempt
 * 
 * **Validates: Requirements 5.2, 5.3, 7.4**
 */
export async function apiInterceptor<T>(
  apiCall: () => Promise<T>,
  options: {
    retryOnNetworkRestore?: boolean;
    maxRetries?: number;
    timeoutMs?: number;
  } = {}
): Promise<T> {
  const {
    retryOnNetworkRestore = true,
    maxRetries = 3,
    timeoutMs = 30000,
  } = options;

  try {
    // Execute the original API call with network awareness
    return await networkConnectivityManager.executeWithNetworkRetry(
      apiCall,
      {
        maxRetries: 1, // Only one attempt here, we'll handle retries manually for 401s
        retryOnNetworkRestore,
        timeoutMs,
      }
    );
  } catch (error) {
    // Check if this is a 401 error
    if (is401Error(error)) {
      console.log('[ApiInterceptor] 401 error detected, attempting token refresh');
      
      try {
        // Attempt to refresh the session with network awareness
        const newSession = await networkConnectivityManager.refreshSessionWithNetworkRetry();
        
        if (!newSession) {
          console.log('[ApiInterceptor] Token refresh failed - no session returned');
          throw error; // Throw original 401 error
        }
        
        console.log('[ApiInterceptor] Token refresh successful, retrying original request');
        
        // Retry the original API call with the new token and network awareness
        return await networkConnectivityManager.executeWithNetworkRetry(
          apiCall,
          {
            maxRetries,
            retryOnNetworkRestore,
            timeoutMs,
          }
        );
      } catch (refreshError) {
        console.error('[ApiInterceptor] Token refresh failed:', refreshError);
        
        // Only navigate to login if it's not a network error
        if (!isNetworkError(refreshError)) {
          navigateToLogin();
        }
        
        // If refresh fails, throw the refresh error (more informative)
        throw refreshError;
      }
    }
    
    // For non-401 errors, check if it's a network error and handle accordingly
    if (isNetworkError(error) && retryOnNetworkRestore) {
      console.log('[ApiInterceptor] Network error detected, will retry on connectivity restoration');
      // The network connectivity manager has already queued this for retry
    }
    
    throw error;
  }
}

/**
 * Higher-order function that wraps an API function with 401 error handling and network awareness
 * 
 * @param apiFunction - The API function to wrap
 * @param options - Configuration options for network handling
 * @returns Wrapped function with automatic 401 handling and network awareness
 */
export function withApiInterceptor<TArgs extends any[], TReturn>(
  apiFunction: (...args: TArgs) => Promise<TReturn>,
  options?: {
    retryOnNetworkRestore?: boolean;
    maxRetries?: number;
    timeoutMs?: number;
  }
): (...args: TArgs) => Promise<TReturn> {
  return async (...args: TArgs): Promise<TReturn> => {
    return apiInterceptor(() => apiFunction(...args), options);
  };
}

/**
 * Wrapper for Supabase client operations that adds 401 handling and network awareness
 * 
 * This function wraps Supabase operations to automatically handle
 * 401 errors by refreshing tokens and retrying the operation. It also
 * provides network-aware retry logic for better offline handling.
 * 
 * **Validates: Requirements 5.2, 5.3, 7.4**
 */
export async function withSupabaseInterceptor<T>(
  operation: () => Promise<T>,
  options?: {
    retryOnNetworkRestore?: boolean;
    maxRetries?: number;
    timeoutMs?: number;
  }
): Promise<T> {
  return await apiInterceptor(operation, options);
}

/**
 * Simple helper to wrap Supabase query chains with 401 handling and network awareness
 * 
 * Usage:
 * const result = await withSupabaseInterceptor(() => 
 *   supabase.from('table').select('*').eq('id', 1)
 * );
 * 
 * With custom options:
 * const result = await withSupabaseInterceptor(
 *   () => supabase.from('table').select('*').eq('id', 1),
 *   { retryOnNetworkRestore: true, maxRetries: 5 }
 * );
 */