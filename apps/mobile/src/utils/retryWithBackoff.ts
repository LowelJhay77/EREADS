/**
 * Retry configuration options
 */
export interface RetryOptions {
  maxRetries?: number;
  initialDelay?: number;
  maxDelay?: number;
  backoffMultiplier?: number;
  shouldRetry?: (error: Error, attempt: number) => boolean;
  onRetry?: (error: Error, attempt: number, delay: number) => void;
}

/**
 * Default retry configuration
 */
const DEFAULT_OPTIONS: Required<Omit<RetryOptions, 'shouldRetry' | 'onRetry'>> = {
  maxRetries: 3,
  initialDelay: 1000, // 1 second
  maxDelay: 10000, // 10 seconds
  backoffMultiplier: 2,
};

/**
 * Calculate exponential backoff delay
 */
function calculateDelay(attempt: number, options: Required<Omit<RetryOptions, 'shouldRetry' | 'onRetry'>>): number {
  const delay = options.initialDelay * Math.pow(options.backoffMultiplier, attempt);
  return Math.min(delay, options.maxDelay);
}

/**
 * Default retry predicate - retry on network errors
 */
function defaultShouldRetry(error: Error, attempt: number): boolean {
  // Don't retry if max attempts reached
  if (attempt >= DEFAULT_OPTIONS.maxRetries) {
    return false;
  }

  // Retry on network errors
  const errorMessage = error.message.toLowerCase();
  const isNetworkError = 
    errorMessage.includes('network') ||
    errorMessage.includes('timeout') ||
    errorMessage.includes('connection') ||
    errorMessage.includes('fetch');

  return isNetworkError;
}

/**
 * Sleep utility
 */
function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Retry a function with exponential backoff
 * 
 * @param fn - Async function to retry
 * @param options - Retry configuration
 * @returns Promise with function result
 * 
 * **Validates: Requirements 2.5**
 */
export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  const config = {
    ...DEFAULT_OPTIONS,
    ...options,
  };

  const shouldRetry = options.shouldRetry || defaultShouldRetry;

  let lastError: Error | null = null;
  let attempt = 0;

  while (attempt <= config.maxRetries) {
    try {
      return await fn();
    } catch (error) {
      lastError = error as Error;
      
      // Check if we should retry
      if (!shouldRetry(lastError, attempt)) {
        throw lastError;
      }

      // Calculate delay for next attempt
      const delay = calculateDelay(attempt, config);

      // Call onRetry callback if provided
      if (options.onRetry) {
        options.onRetry(lastError, attempt, delay);
      }

      console.log(
        `[retryWithBackoff] Attempt ${attempt + 1}/${config.maxRetries + 1} failed. ` +
        `Retrying in ${delay}ms...`,
        lastError.message
      );

      // Wait before retrying
      await sleep(delay);
      
      attempt++;
    }
  }

  // All retries exhausted
  throw lastError || new Error('All retry attempts failed');
}

/**
 * Create a retry wrapper for a function
 * 
 * @param fn - Function to wrap
 * @param options - Retry configuration
 * @returns Wrapped function with retry logic
 */
export function withRetry<T extends (...args: any[]) => Promise<any>>(
  fn: T,
  options: RetryOptions = {}
): T {
  return ((...args: Parameters<T>) => {
    return retryWithBackoff(() => fn(...args), options);
  }) as T;
}
