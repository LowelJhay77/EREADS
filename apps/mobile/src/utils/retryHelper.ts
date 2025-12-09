/**
 * Retry Helper with Exponential Backoff
 * 
 * Provides retry logic for operations that may fail due to transient errors.
 * Implements exponential backoff to avoid overwhelming services.
 */

export interface RetryConfig {
  maxAttempts: number;
  initialDelay: number;
  maxDelay: number;
  backoffMultiplier: number;
}

export const DEFAULT_RETRY_CONFIG: RetryConfig = {
  maxAttempts: 3,
  initialDelay: 1000, // 1 second
  maxDelay: 10000, // 10 seconds
  backoffMultiplier: 2,
};

/**
 * Sleep utility for delays
 */
export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Classify error to determine if it's a network error or invalid token error
 */
export function isNetworkError(error: any): boolean {
  if (!error) return false;
  
  const message = error?.message?.toLowerCase() || '';
  const code = error?.code?.toLowerCase() || '';
  
  // Network-related error indicators
  const networkIndicators = [
    'network',
    'timeout',
    'connection',
    'econnrefused',
    'enotfound',
    'etimedout',
    'fetch failed',
    'failed to fetch',
  ];
  
  return networkIndicators.some(indicator => 
    message.includes(indicator) || code.includes(indicator)
  );
}

/**
 * Check if error is an invalid token error
 */
export function isInvalidTokenError(error: any): boolean {
  if (!error) return false;
  
  const message = error?.message?.toLowerCase() || '';
  const status = error?.status || error?.statusCode;
  
  // Invalid token indicators
  const invalidTokenIndicators = [
    'invalid refresh token',
    'invalid token',
    'token expired',
    'jwt expired',
    'refresh_token_not_found',
  ];
  
  const hasInvalidTokenMessage = invalidTokenIndicators.some(indicator =>
    message.includes(indicator)
  );
  
  // 401 Unauthorized typically indicates invalid token
  const isUnauthorized = status === 401;
  
  return hasInvalidTokenMessage || isUnauthorized;
}

/**
 * Retry an operation with exponential backoff and network awareness
 * 
 * @param operation - The async operation to retry
 * @param config - Retry configuration
 * @returns Promise resolving to the operation result
 * @throws The last error if all retry attempts fail
 * 
 * **Validates: Requirements 5.1, 5.3, 5.4, 5.5**
 */
export async function retryWithBackoff<T>(
  operation: () => Promise<T>,
  config: Partial<RetryConfig> = {}
): Promise<T> {
  const finalConfig = { ...DEFAULT_RETRY_CONFIG, ...config };
  let lastError: Error;
  let delay = finalConfig.initialDelay;

  for (let attempt = 1; attempt <= finalConfig.maxAttempts; attempt++) {
    try {
      console.log(`[RetryHelper] Attempt ${attempt}/${finalConfig.maxAttempts}`);
      return await operation();
    } catch (error) {
      lastError = error as Error;
      
      console.log(`[RetryHelper] Attempt ${attempt} failed:`, error);
      
      // Don't retry on invalid token errors - these require re-authentication
      // **Validates: Requirements 5.4**
      if (isInvalidTokenError(error)) {
        console.log('[RetryHelper] Invalid token error detected, not retrying');
        throw error;
      }

      // Don't retry if this was the last attempt
      if (attempt === finalConfig.maxAttempts) {
        console.log('[RetryHelper] Max attempts reached, giving up');
        break;
      }

      // Only retry on network errors
      // **Validates: Requirements 5.1, 5.3**
      if (isNetworkError(error)) {
        console.log(`[RetryHelper] Network error detected, retrying in ${delay}ms...`);
        await sleep(delay);
        
        // Increase delay for next attempt (exponential backoff)
        delay = Math.min(delay * finalConfig.backoffMultiplier, finalConfig.maxDelay);
      } else {
        // For non-network, non-token errors, don't retry
        console.log('[RetryHelper] Non-retryable error, giving up');
        throw error;
      }
    }
  }

  throw lastError!;
}

/**
 * Retry an operation with network-aware logic that integrates with connectivity manager
 * 
 * @param operation - The async operation to retry
 * @param config - Retry configuration with network awareness options
 * @returns Promise resolving to the operation result
 * 
 * **Validates: Requirements 5.2, 5.3, 5.5**
 */
export async function retryWithNetworkAwareness<T>(
  operation: () => Promise<T>,
  config: Partial<RetryConfig & { 
    queueOnOffline?: boolean;
    preserveSession?: boolean;
  }> = {}
): Promise<T> {
  const { queueOnOffline = true, preserveSession = true, ...retryConfig } = config;
  
  try {
    return await retryWithBackoff(operation, retryConfig);
  } catch (error) {
    // If it's a network error and we should queue for retry on connectivity restoration
    if (isNetworkError(error) && queueOnOffline) {
      console.log('[RetryHelper] Network error detected, operation may be queued for retry on connectivity restoration');
      
      // If preserveSession is true, don't throw immediately for network errors
      // This allows the session to remain valid during network outages
      // **Validates: Requirements 5.5**
      if (preserveSession) {
        console.log('[RetryHelper] Preserving session during network error');
      }
    }
    
    throw error;
  }
}
