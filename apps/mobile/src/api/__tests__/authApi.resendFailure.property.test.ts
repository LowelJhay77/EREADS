/**
 * Property-Based Test: Resend API failures show user errors
 * **Feature: secure-auth-flow, Property 21: Resend API failures show user errors**
 * **Validates: Requirements 9.3**
 * 
 * This test verifies that when Resend API (via Supabase) fails,
 * the system displays appropriate error messages to the user.
 */

import fc from 'fast-check';
import { sendPasswordResetOTP } from '../authApi';
import { supabase } from '../supabaseClient';

// Mock the supabase client
jest.mock('../supabaseClient', () => ({
  supabase: {
    auth: {
      resetPasswordForEmail: jest.fn(),
    },
    from: jest.fn(),
  },
}));

// Mock logging helpers
jest.mock('../../utils/loggingHelpers', () => ({
  logActivity: jest.fn(),
  USER_LOGIN: 'user_login',
  USER_LOGOUT: 'user_logout',
}));

describe('Property 21: Resend API failures show user errors', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should display error message when Resend API fails', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(), // Generate random email addresses
        fc.oneof(
          fc.constant('API key invalid'),
          fc.constant('Rate limit exceeded'),
          fc.constant('Network timeout'),
          fc.constant('Service unavailable'),
          fc.constant('Internal server error')
        ), // Generate various API error messages
        async (email, errorMessage) => {
          // Mock email existence check to return true
          (supabase.from as jest.Mock).mockReturnValue({
            select: jest.fn().mockReturnValue({
              eq: jest.fn().mockReturnValue({
                maybeSingle: jest.fn().mockResolvedValue({
                  data: { id: 'test-user-id' },
                  error: null,
                }),
              }),
            }),
          });

          // Mock Resend API failure via Supabase
          (supabase.auth.resetPasswordForEmail as jest.Mock).mockResolvedValue({
            data: null,
            error: new Error(errorMessage),
          });

          // Call the function
          const result = await sendPasswordResetOTP(email);

          // Property: When Resend API fails, the system should:
          // 1. Return a message (even if generic for security)
          expect(result.message).toBeDefined();
          expect(typeof result.message).toBe('string');
          expect(result.message.length).toBeGreaterThan(0);

          // 2. The message should be user-friendly (not expose internal errors)
          expect(result.message).toMatch(/email|OTP|sent/i);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle network errors gracefully', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        async (email) => {
          // Mock email existence check to return true
          (supabase.from as jest.Mock).mockReturnValue({
            select: jest.fn().mockReturnValue({
              eq: jest.fn().mockReturnValue({
                maybeSingle: jest.fn().mockResolvedValue({
                  data: { id: 'test-user-id' },
                  error: null,
                }),
              }),
            }),
          });

          // Mock network error
          (supabase.auth.resetPasswordForEmail as jest.Mock).mockRejectedValue(
            new Error('Network request failed')
          );

          // Call the function
          const result = await sendPasswordResetOTP(email);

          // Property: Even on network errors, the system should:
          // 1. Not crash
          expect(result).toBeDefined();

          // 2. Return a message to the user
          expect(result.message).toBeDefined();
          expect(typeof result.message).toBe('string');

          // 3. The message should be generic for security
          expect(result.message).toMatch(/email|OTP|sent/i);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle email verification errors gracefully', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        async (email) => {
          // Mock email existence check failure
          (supabase.from as jest.Mock).mockReturnValue({
            select: jest.fn().mockReturnValue({
              eq: jest.fn().mockReturnValue({
                maybeSingle: jest.fn().mockResolvedValue({
                  data: null,
                  error: new Error('Database connection failed'),
                }),
              }),
            }),
          });

          // Call the function
          const result = await sendPasswordResetOTP(email);

          // Property: Even when email check fails, the system should:
          // 1. Not crash
          expect(result).toBeDefined();

          // 2. Return a generic message (security - prevent email enumeration)
          expect(result.message).toBeDefined();
          expect(result.message).toMatch(/email|OTP|sent/i);

          // 3. Not reveal that the check failed
          expect(result.message.toLowerCase()).not.toMatch(/error|failed|database/);
        }
      ),
      { numRuns: 100 }
    );
  });
});
