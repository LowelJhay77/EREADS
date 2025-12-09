/**
 * Error Sanitizer Utility
 * 
 * Provides functions to sanitize technical error messages for user-friendly display.
 * Ensures that technical details are not exposed to end users.
 */

/**
 * Technical error patterns that should not be shown to users
 */
const TECHNICAL_PATTERNS = [
  /jwt/i,
  /token/i,
  /refresh_token/i,
  /access_token/i,
  /supabase/i,
  /api/i,
  /endpoint/i,
  /database/i,
  /sql/i,
  /postgres/i,
  /auth\..*error/i,
  /stack trace/i,
  /at \w+\./i, // Stack trace lines
  /\w+Error:/i, // Error class names
  /http status \d+/i,
  /status code \d+/i,
];

/**
 * Map of technical errors to user-friendly messages
 */
const ERROR_MESSAGE_MAP: Record<string, string> = {
  'invalid refresh token': 'Your session has expired. Please log in again.',
  'invalid token': 'Your session has expired. Please log in again.',
  'jwt expired': 'Your session has expired. Please log in again.',
  'token expired': 'Your session has expired. Please log in again.',
  'refresh_token_not_found': 'Your session has expired. Please log in again.',
  'session expired': 'Your session has expired. Please log in again.',
  'network error': 'Unable to connect. Please check your internet connection.',
  'connection timeout': 'Unable to connect. Please check your internet connection.',
  'fetch failed': 'Unable to connect. Please check your internet connection.',
  'failed to fetch': 'Unable to connect. Please check your internet connection.',
  'no internet': 'Unable to connect. Please check your internet connection.',
  'offline': 'Unable to connect. Please check your internet connection.',
};

/**
 * Default user-friendly error message for unknown errors
 */
const DEFAULT_ERROR_MESSAGE = 'Something went wrong. Please try again.';

/**
 * Sanitizes a technical error message for user display.
 * Removes technical details and provides user-friendly alternatives.
 * 
 * @param error - The error object or message to sanitize
 * @returns User-friendly error message
 */
export function sanitizeErrorMessage(error: any): string {
  if (!error) {
    return DEFAULT_ERROR_MESSAGE;
  }

  let errorMessage: string;
  
  if (typeof error === 'string') {
    errorMessage = error;
  } else if (error.message) {
    errorMessage = error.message;
  } else {
    // Handle objects without message property
    try {
      errorMessage = error.toString();
      // If toString() returns [object Object], use default message
      if (errorMessage === '[object Object]') {
        return DEFAULT_ERROR_MESSAGE;
      }
    } catch {
      return DEFAULT_ERROR_MESSAGE;
    }
  }
  
  const trimmedMessage = errorMessage.trim();
  
  // Handle empty or whitespace-only messages
  if (!trimmedMessage) {
    return DEFAULT_ERROR_MESSAGE;
  }
  
  const lowerMessage = trimmedMessage.toLowerCase();

  // Check for specific error patterns and return mapped messages
  for (const [pattern, userMessage] of Object.entries(ERROR_MESSAGE_MAP)) {
    if (lowerMessage.includes(pattern.toLowerCase())) {
      return userMessage;
    }
  }

  // Check if the message contains technical patterns
  const hasTechnicalDetails = TECHNICAL_PATTERNS.some(pattern => 
    pattern.test(trimmedMessage)
  );

  if (hasTechnicalDetails) {
    return DEFAULT_ERROR_MESSAGE;
  }

  // If the message seems user-friendly (no technical patterns), return it
  // but limit its length to prevent overly verbose messages
  if (trimmedMessage.length > 100) {
    return DEFAULT_ERROR_MESSAGE;
  }

  return trimmedMessage;
}

/**
 * Checks if an error message contains technical details that should not be shown to users.
 * 
 * @param message - The error message to check
 * @returns true if the message contains technical details, false otherwise
 */
export function containsTechnicalDetails(message: string): boolean {
  if (!message) {
    return false;
  }

  return TECHNICAL_PATTERNS.some(pattern => pattern.test(message));
}

/**
 * Gets the appropriate user-friendly message for session expiration errors.
 * 
 * @param error - The session expiration error
 * @returns User-friendly session expiration message
 */
export function getSessionExpirationMessage(error: any): string {
  const errorMessage = typeof error === 'string' ? error : error.message || '';
  const lowerMessage = errorMessage.toLowerCase();

  // Check for session/token related errors
  const sessionErrorPatterns = [
    'invalid refresh token',
    'invalid access token',
    'invalid token',
    'invalid jwt',
    'invalid session',
    'expired refresh token',
    'expired access token',
    'expired token',
    'expired jwt',
    'expired session',
    'missing refresh token',
    'missing access token',
    'missing token',
    'missing jwt',
    'missing session',
    'jwt expired',
    'jwt',
    'token expired',
    'refresh_token_not_found',
    'session expired',
  ];

  const isSessionError = sessionErrorPatterns.some(pattern => 
    lowerMessage.includes(pattern)
  );

  if (isSessionError) {
    return 'Your session has expired. Please log in again.';
  }

  // For other errors during session operations, use generic message
  return DEFAULT_ERROR_MESSAGE;
}