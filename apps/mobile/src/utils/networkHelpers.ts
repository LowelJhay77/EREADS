/**
 * Network error detection and handling utilities
 */

export interface NetworkError {
  isNetworkError: boolean;
  isServerError: boolean;
  isAuthError: boolean;
  userMessage: string;
  originalError: Error;
}

/**
 * Analyze an error and determine if it's a network error, server error, or authentication error
 */
export const analyzeError = (error: Error): NetworkError => {
  const errorMessage = error.message.toLowerCase();
  const errorCode = (error as any).code;
  
  // Server error patterns (NOT network errors)
  // These are database/API errors from Supabase/PostgREST
  const serverErrorPatterns = [
    'pgrst204',
    'pgrst',
    'column',
    'relation',
    'does not exist',
    'schema',
    'table',
    'constraint',
    'duplicate key',
    'foreign key',
    'syntax error',
    'permission denied',
  ];

  // True network error patterns
  const networkPatterns = [
    'fetch failed',
    'network request failed',
    'timeout',
    'econnrefused',
    'enotfound',
    'etimedout',
    'no internet',
    'connection refused',
    'connection timeout',
    'network error',
    'offline',
  ];

  // Authentication-related error patterns
  const authPatterns = [
    'invalid login credentials',
    'invalid email or password',
    'email not confirmed',
    'invalid credentials',
    'unauthorized',
    'authentication failed',
    'invalid token',
    'session expired',
  ];

  // Check for server errors first (these take precedence over network patterns)
  const isServerError = serverErrorPatterns.some(pattern => 
    errorMessage.includes(pattern) || errorCode?.toLowerCase().includes(pattern)
  );

  // Only classify as network error if it's NOT a server error
  const isNetworkError = !isServerError && networkPatterns.some(pattern => 
    errorMessage.includes(pattern)
  );

  const isAuthError = authPatterns.some(pattern => 
    errorMessage.includes(pattern)
  );

  let userMessage: string;

  if (isNetworkError) {
    userMessage = 'Network error. Please check your internet connection and try again.';
  } else if (isServerError) {
    userMessage = 'Server error. Please try again later or contact support if the problem persists.';
  } else if (isAuthError) {
    userMessage = 'Invalid email or password. Please check your credentials and try again.';
  } else {
    userMessage = error.message || 'An unexpected error occurred. Please try again.';
  }

  return {
    isNetworkError,
    isServerError,
    isAuthError,
    userMessage,
    originalError: error,
  };
};

/**
 * Check if device has network connectivity
 * Note: This is a basic check. For production, consider using @react-native-community/netinfo
 */
export const checkNetworkConnectivity = async (): Promise<boolean> => {
  try {
    // Attempt a simple fetch to check connectivity
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    const response = await fetch('https://www.google.com', {
      method: 'HEAD',
      signal: controller.signal,
    });

    clearTimeout(timeoutId);
    return response.ok;
  } catch (error) {
    return false;
  }
};

/**
 * Retry a function with exponential backoff
 */
export const retryWithBackoff = async <T>(
  fn: () => Promise<T>,
  maxRetries: number = 3,
  initialDelay: number = 1000
): Promise<T> => {
  let lastError: Error | null = null;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error as Error;
      
      // Check if it's a network error worth retrying
      // Don't retry server errors or auth errors
      const { isNetworkError, isServerError, isAuthError } = analyzeError(lastError);
      
      if (!isNetworkError || isServerError || isAuthError || attempt === maxRetries - 1) {
        throw lastError;
      }

      // Wait with exponential backoff
      const delay = initialDelay * Math.pow(2, attempt);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }

  throw lastError || new Error('Retry failed');
};
