import * as fc from 'fast-check';
import { 
  sanitizeErrorMessage, 
  containsTechnicalDetails, 
  getSessionExpirationMessage 
} from '../errorSanitizer';

/**
 * Feature: session-persistence, Property 26: User-facing messages don't contain technical details
 * Validates: Requirements 3.4
 */
describe('Property 26: User-facing messages don\'t contain technical details', () => {
  it('sanitizes technical error messages to user-friendly ones', async () => {
    await fc.assert(
      fc.property(
        fc.oneof(
          // Technical error messages that should be sanitized
          fc.constantFrom(
            'Invalid refresh token: jwt expired',
            'Supabase auth error: token not found',
            'Database connection failed: postgres error',
            'API endpoint returned 401: unauthorized',
            'JWT verification failed at auth.verifyToken',
            'Stack trace: Error at line 123 in auth.js',
            'AuthError: refresh_token_not_found in database',
            'HTTP status 500: internal server error',
            'Network timeout: fetch failed to api.supabase.co'
          ),
          // Generate random technical-looking messages
          fc.record({
            prefix: fc.constantFrom('JWT', 'API', 'Database', 'Supabase', 'AuthError', 'TokenError'),
            detail: fc.string({ minLength: 5, maxLength: 50 }),
          }).map(({ prefix, detail }) => `${prefix}: ${detail}`)
        ),
        (technicalError) => {
          const sanitized = sanitizeErrorMessage(technicalError);
          
          // Verify the sanitized message doesn't contain technical details
          expect(containsTechnicalDetails(sanitized)).toBe(false);
          
          // Verify it's a user-friendly message
          const userFriendlyMessages = [
            'Your session has expired. Please log in again.',
            'Unable to connect. Please check your internet connection.',
            'Something went wrong. Please try again.',
          ];
          
          expect(userFriendlyMessages).toContain(sanitized);
        }
      ),
      { numRuns: 50 }
    );
  });

  it('preserves user-friendly messages that don\'t contain technical details', async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom(
          'Please try again',
          'Connection failed',
          'Something went wrong',
          'Unable to save',
          'Invalid input',
          'Operation cancelled'
        ),
        (userFriendlyMessage) => {
          const sanitized = sanitizeErrorMessage(userFriendlyMessage);
          
          // If the original message was user-friendly and short, it should be preserved
          if (!containsTechnicalDetails(userFriendlyMessage) && userFriendlyMessage.length <= 100) {
            expect(sanitized).toBe(userFriendlyMessage);
          } else {
            // Otherwise, it should be sanitized to a standard message
            expect(sanitized).toBe('Something went wrong. Please try again.');
          }
        }
      ),
      { numRuns: 20 }
    );
  });

  it('handles session expiration errors with appropriate user messages', async () => {
    await fc.assert(
      fc.property(
        fc.oneof(
          fc.constantFrom(
            'Invalid refresh token',
            'JWT expired at 2024-01-01T00:00:00Z',
            'Token expired: refresh_token_not_found',
            'Session expired due to inactivity',
            'Supabase auth error: invalid token signature'
          ),
          // Generate random session-related errors
          fc.record({
            type: fc.constantFrom('Invalid', 'Expired', 'Missing'),
            tokenType: fc.constantFrom('refresh token', 'access token', 'JWT', 'session'),
            detail: fc.string({ minLength: 0, maxLength: 30 }),
          }).map(({ type, tokenType, detail }) => 
            detail ? `${type} ${tokenType}: ${detail}` : `${type} ${tokenType}`
          )
        ),
        (sessionError) => {
          const sanitized = getSessionExpirationMessage(sessionError);
          
          // Session expiration should always result in the standard expiration message
          expect(sanitized).toBe('Your session has expired. Please log in again.');
          
          // Verify it doesn't contain technical details
          expect(containsTechnicalDetails(sanitized)).toBe(false);
        }
      ),
      { numRuns: 30 }
    );
  });

  it('handles null, undefined, and empty error inputs gracefully', async () => {
    await fc.assert(
      fc.property(
        fc.oneof(
          fc.constant(null),
          fc.constant(undefined),
          fc.constant(''),
          fc.constant('   '), // whitespace only
          fc.record({}) // empty object
        ),
        (invalidInput) => {
          const sanitized = sanitizeErrorMessage(invalidInput);
          
          // Should return default error message for invalid inputs
          expect(sanitized).toBe('Something went wrong. Please try again.');
          
          // Should not contain technical details
          expect(containsTechnicalDetails(sanitized)).toBe(false);
        }
      ),
      { numRuns: 20 }
    );
  });

  it('limits overly long error messages', async () => {
    await fc.assert(
      fc.property(
        fc.string({ minLength: 101, maxLength: 500 }).filter(s => s.trim().length > 100), // Long messages that remain long after trimming
        (longMessage) => {
          const sanitized = sanitizeErrorMessage(longMessage);
          
          // Long messages should be replaced with default message
          expect(sanitized).toBe('Something went wrong. Please try again.');
          
          // Should not contain technical details
          expect(containsTechnicalDetails(sanitized)).toBe(false);
        }
      ),
      { numRuns: 20 }
    );
  });

  it('detects technical patterns in error messages', async () => {
    await fc.assert(
      fc.property(
        fc.record({
          technicalTerm: fc.constantFrom('JWT', 'API', 'token', 'supabase', 'database', 'postgres'),
          message: fc.string({ minLength: 5, maxLength: 50 }),
        }),
        ({ technicalTerm, message }) => {
          const technicalMessage = `${technicalTerm} error: ${message}`;
          
          // Should detect technical details
          expect(containsTechnicalDetails(technicalMessage)).toBe(true);
          
          // Should be sanitized
          const sanitized = sanitizeErrorMessage(technicalMessage);
          expect(containsTechnicalDetails(sanitized)).toBe(false);
        }
      ),
      { numRuns: 30 }
    );
  });
});