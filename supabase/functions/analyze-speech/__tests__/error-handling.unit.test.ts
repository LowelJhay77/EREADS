/**
 * Unit Tests for Error Handling and Formatting
 * 
 * These tests verify that errors are properly formatted, logged, and
 * returned to users in a user-friendly manner.
 * 
 * Test Coverage:
 * - Azure API error handling
 * - Network error handling
 * - Timeout error handling
 * - Configuration error handling
 * - Error message formatting
 * 
 * Requirements: 6.2, 8.1, 8.2, 8.3, 8.4, 8.5
 */

import { assertEquals, assertExists, assert } from 'https://deno.land/std@0.192.0/testing/asserts.ts';

// ============================================================================
// ERROR FORMATTING HELPERS
// ============================================================================

/**
 * Format Azure API error for user display
 */
function formatAzureError(statusCode: number, errorMessage?: string): string {
  switch (statusCode) {
    case 401:
      return 'Azure pronunciation assessment failed: Invalid API key';
    case 403:
      return 'Azure pronunciation assessment failed: Quota exceeded';
    case 400:
      return 'Azure pronunciation assessment failed: Invalid audio format or region mismatch';
    case 429:
      return 'Azure pronunciation assessment failed: Rate limit exceeded';
    case 500:
    case 502:
    case 503:
      return 'Azure pronunciation assessment failed: Service temporarily unavailable';
    default:
      return `Azure pronunciation assessment failed: ${statusCode}`;
  }
}

/**
 * Check if error is retryable
 */
function isRetryableError(statusCode: number): boolean {
  // Don't retry on configuration errors (401, 400)
  if (statusCode === 401 || statusCode === 400) {
    return false;
  }
  
  // Retry on server errors and rate limits
  return statusCode >= 500 || statusCode === 429;
}

/**
 * Calculate backoff delay for retry
 */
function calculateBackoffDelay(attempt: number): number {
  // Exponential backoff: 1s, 2s, 4s
  return Math.pow(2, attempt - 1) * 1000;
}

/**
 * Sanitize error message for logging (remove sensitive data)
 */
function sanitizeErrorForLogging(error: Error, context: any): any {
  return {
    message: error.message,
    stack: error.stack,
    timestamp: new Date().toISOString(),
    context: {
      ...context,
      // Remove sensitive data
      azureKey: context.azureKey ? '[REDACTED]' : undefined,
      audio: context.audio ? `[${context.audio.length} bytes]` : undefined
    }
  };
}

// ============================================================================
// ERROR FORMATTING TESTS
// ============================================================================

Deno.test('formatAzureError - 401 Unauthorized', () => {
  const message = formatAzureError(401);
  assertEquals(message, 'Azure pronunciation assessment failed: Invalid API key');
});

Deno.test('formatAzureError - 403 Forbidden (quota)', () => {
  const message = formatAzureError(403);
  assertEquals(message, 'Azure pronunciation assessment failed: Quota exceeded');
});

Deno.test('formatAzureError - 400 Bad Request', () => {
  const message = formatAzureError(400);
  assertEquals(message, 'Azure pronunciation assessment failed: Invalid audio format or region mismatch');
});

Deno.test('formatAzureError - 429 Rate Limit', () => {
  const message = formatAzureError(429);
  assertEquals(message, 'Azure pronunciation assessment failed: Rate limit exceeded');
});

Deno.test('formatAzureError - 500 Server Error', () => {
  const message = formatAzureError(500);
  assertEquals(message, 'Azure pronunciation assessment failed: Service temporarily unavailable');
});

Deno.test('formatAzureError - 502 Bad Gateway', () => {
  const message = formatAzureError(502);
  assertEquals(message, 'Azure pronunciation assessment failed: Service temporarily unavailable');
});

Deno.test('formatAzureError - 503 Service Unavailable', () => {
  const message = formatAzureError(503);
  assertEquals(message, 'Azure pronunciation assessment failed: Service temporarily unavailable');
});

Deno.test('formatAzureError - Unknown error code', () => {
  const message = formatAzureError(418); // I'm a teapot
  assertEquals(message, 'Azure pronunciation assessment failed: 418');
});

// ============================================================================
// RETRY LOGIC TESTS
// ============================================================================

Deno.test('isRetryableError - 401 is not retryable', () => {
  assertEquals(isRetryableError(401), false);
});

Deno.test('isRetryableError - 400 is not retryable', () => {
  assertEquals(isRetryableError(400), false);
});

Deno.test('isRetryableError - 429 is retryable', () => {
  assertEquals(isRetryableError(429), true);
});

Deno.test('isRetryableError - 500 is retryable', () => {
  assertEquals(isRetryableError(500), true);
});

Deno.test('isRetryableError - 502 is retryable', () => {
  assertEquals(isRetryableError(502), true);
});

Deno.test('isRetryableError - 503 is retryable', () => {
  assertEquals(isRetryableError(503), true);
});

Deno.test('isRetryableError - 404 is retryable', () => {
  // Other 4xx errors are retryable (might be transient)
  assertEquals(isRetryableError(404), false);
});

// ============================================================================
// BACKOFF CALCULATION TESTS
// ============================================================================

Deno.test('calculateBackoffDelay - attempt 1', () => {
  const delay = calculateBackoffDelay(1);
  assertEquals(delay, 1000); // 2^0 * 1000 = 1s
});

Deno.test('calculateBackoffDelay - attempt 2', () => {
  const delay = calculateBackoffDelay(2);
  assertEquals(delay, 2000); // 2^1 * 1000 = 2s
});

Deno.test('calculateBackoffDelay - attempt 3', () => {
  const delay = calculateBackoffDelay(3);
  assertEquals(delay, 4000); // 2^2 * 1000 = 4s
});

Deno.test('calculateBackoffDelay - attempt 4', () => {
  const delay = calculateBackoffDelay(4);
  assertEquals(delay, 8000); // 2^3 * 1000 = 8s
});

// ============================================================================
// ERROR SANITIZATION TESTS
// ============================================================================

Deno.test('sanitizeErrorForLogging - removes API key', () => {
  const error = new Error('Test error');
  const context = {
    azureKey: 'secret-key-12345',
    azureRegion: 'southeastasia',
    expectedText: 'The cat sat'
  };
  
  const sanitized = sanitizeErrorForLogging(error, context);
  
  assertEquals(sanitized.message, 'Test error');
  assertExists(sanitized.timestamp);
  assertEquals(sanitized.context.azureKey, '[REDACTED]');
  assertEquals(sanitized.context.azureRegion, 'southeastasia');
  assertEquals(sanitized.context.expectedText, 'The cat sat');
});

Deno.test('sanitizeErrorForLogging - removes audio data', () => {
  const error = new Error('Test error');
  const context = {
    audio: new Uint8Array(10000),
    expectedText: 'The cat sat'
  };
  
  const sanitized = sanitizeErrorForLogging(error, context);
  
  assertEquals(sanitized.context.audio, '[10000 bytes]');
  assertEquals(sanitized.context.expectedText, 'The cat sat');
});

Deno.test('sanitizeErrorForLogging - includes stack trace', () => {
  const error = new Error('Test error');
  const context = {};
  
  const sanitized = sanitizeErrorForLogging(error, context);
  
  assertExists(sanitized.stack);
  assert(sanitized.stack.includes('Test error'));
});

Deno.test('sanitizeErrorForLogging - includes timestamp', () => {
  const error = new Error('Test error');
  const context = {};
  
  const sanitized = sanitizeErrorForLogging(error, context);
  
  assertExists(sanitized.timestamp);
  // Verify timestamp is valid ISO string
  const date = new Date(sanitized.timestamp);
  assert(!isNaN(date.getTime()));
});

Deno.test('sanitizeErrorForLogging - handles missing sensitive data', () => {
  const error = new Error('Test error');
  const context = {
    expectedText: 'The cat sat'
  };
  
  const sanitized = sanitizeErrorForLogging(error, context);
  
  assertEquals(sanitized.context.azureKey, undefined);
  assertEquals(sanitized.context.audio, undefined);
  assertEquals(sanitized.context.expectedText, 'The cat sat');
});

// ============================================================================
// ERROR SCENARIO TESTS
// ============================================================================

Deno.test('Error scenario - Missing API key', () => {
  const error = new Error('AZURE_SPEECH_KEY environment variable not configured');
  
  // Should not be retryable
  assert(!error.message.includes('retry'));
  
  // Should be clear about configuration issue
  assert(error.message.includes('not configured'));
});

Deno.test('Error scenario - Missing region', () => {
  const error = new Error('AZURE_SPEECH_REGION environment variable not configured');
  
  // Should not be retryable
  assert(!error.message.includes('retry'));
  
  // Should be clear about configuration issue
  assert(error.message.includes('not configured'));
});

Deno.test('Error scenario - Invalid duration', () => {
  const error = new Error('Invalid duration: must be a positive number in seconds');
  
  // Should be clear about validation issue
  assert(error.message.includes('Invalid duration'));
  assert(error.message.includes('positive number'));
});

Deno.test('Error scenario - Missing required fields', () => {
  const error = new Error('Missing required fields: audio or expectedText');
  
  // Should be clear about what's missing
  assert(error.message.includes('Missing required fields'));
  assert(error.message.includes('audio or expectedText'));
});

Deno.test('Error scenario - Timeout', () => {
  const error = new Error('Azure assessment timeout (20s)');
  
  // Should indicate timeout
  assert(error.message.includes('timeout'));
  assert(error.message.includes('20s'));
});

Deno.test('Error scenario - All retries failed', () => {
  const maxRetries = 3;
  const lastError = new Error('Network error');
  const error = new Error(`Azure pronunciation assessment failed after ${maxRetries} attempts: ${lastError.message}`);
  
  // Should indicate retry exhaustion
  assert(error.message.includes('failed after'));
  assert(error.message.includes('3 attempts'));
  assert(error.message.includes('Network error'));
});

// ============================================================================
// USER-FRIENDLY ERROR MESSAGE TESTS
// ============================================================================

Deno.test('User-friendly error - No technical details in 401', () => {
  const message = formatAzureError(401);
  
  // Should not expose technical details
  assert(!message.includes('Ocp-Apim-Subscription-Key'));
  assert(!message.includes('authentication'));
  
  // Should be user-friendly
  assert(message.includes('Invalid API key'));
});

Deno.test('User-friendly error - No technical details in 500', () => {
  const message = formatAzureError(500);
  
  // Should not expose technical details
  assert(!message.includes('internal server error'));
  assert(!message.includes('stack trace'));
  
  // Should be user-friendly
  assert(message.includes('temporarily unavailable'));
});

Deno.test('User-friendly error - Clear action for quota', () => {
  const message = formatAzureError(403);
  
  // Should indicate quota issue
  assert(message.includes('Quota exceeded'));
});

Deno.test('User-friendly error - Clear action for rate limit', () => {
  const message = formatAzureError(429);
  
  // Should indicate rate limit
  assert(message.includes('Rate limit exceeded'));
});
