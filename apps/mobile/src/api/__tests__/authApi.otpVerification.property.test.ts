/**
 * Property-Based Tests for OTP Verification
 * 
 * **Feature: secure-auth-flow, Property 11: Valid OTP advances to password reset**
 * **Validates: Requirements 5.4**
 * 
 * **Feature: secure-auth-flow, Property 12: Invalid OTP remains on verification step**
 * **Validates: Requirements 5.5**
 */

import * as fc from 'fast-check';
import { verifyPasswordResetOTP } from '../authApi';
import { supabase } from '../supabaseClient';

// Mock the supabase client
jest.mock('../supabaseClient', () => ({
  supabase: {
    auth: {
      verifyOtp: jest.fn(),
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

describe('Property Tests: OTP Verification', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Property 11: Valid OTP advances to password reset', () => {
    it('should verify valid 6-digit OTP and return success for any valid email and OTP combination', async () => {
      await fc.assert(
        fc.asyncProperty(
          // Generate valid email
          fc.emailAddress(),
          // Generate valid 6-digit OTP
          fc.integer({ min: 0, max: 999999 }).map(n => n.toString().padStart(6, '0')),
          async (email, otp) => {
            // Mock successful OTP verification
            const mockUser = {
              id: 'test-user-id',
              email: email,
              email_confirmed_at: new Date().toISOString(),
            };

            (supabase.auth.verifyOtp as jest.Mock).mockResolvedValue({
              data: { user: mockUser, session: { access_token: 'test-token' } },
              error: null,
            });

            // Call the function
            const result = await verifyPasswordResetOTP(email, otp);

            // Property: Valid OTP should always succeed
            expect(result.success).toBe(true);
            expect(result.error).toBeNull();
            expect(result.message).toBe('Code verified successfully');

            // Verify that verifyOtp was called with correct parameters
            expect(supabase.auth.verifyOtp).toHaveBeenCalledWith({
              email,
              token: otp,
              type: 'recovery',
            });
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should validate OTP format before calling Supabase for any input', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.emailAddress(),
          // Generate invalid OTP formats
          fc.oneof(
            fc.string().filter(s => !/^\d{6}$/.test(s)), // Non-6-digit strings
            fc.integer({ min: -1000, max: 99999 }).map(n => n.toString()), // Too short
            fc.integer({ min: 1000000, max: 9999999 }).map(n => n.toString()), // Too long
            fc.string({ minLength: 6, maxLength: 6 }).filter(s => /[^0-9]/.test(s)) // Contains non-digits
          ),
          async (email, invalidOtp) => {
            // Call the function with invalid OTP
            const result = await verifyPasswordResetOTP(email, invalidOtp);

            // Property: Invalid format should fail without calling Supabase
            expect(result.success).toBe(false);
            expect(result.message).toBe('Please enter a valid 6-digit code');

            // Verify that verifyOtp was NOT called
            expect(supabase.auth.verifyOtp).not.toHaveBeenCalled();
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Property 12: Invalid OTP remains on verification step', () => {
    it('should return error and remain on step for any invalid OTP from Supabase', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.emailAddress(),
          // Generate valid 6-digit OTP format (but will be rejected by Supabase)
          fc.integer({ min: 0, max: 999999 }).map(n => n.toString().padStart(6, '0')),
          async (email, otp) => {
            // Mock Supabase rejecting the OTP
            (supabase.auth.verifyOtp as jest.Mock).mockResolvedValue({
              data: { user: null, session: null },
              error: { message: 'Invalid or expired OTP' },
            });

            // Call the function
            const result = await verifyPasswordResetOTP(email, otp);

            // Property: Invalid OTP should fail and display error
            expect(result.success).toBe(false);
            expect(result.error).toBeTruthy();
            expect(result.message).toBe('Invalid code. Please try again.');

            // Verify that verifyOtp was called (format was valid)
            expect(supabase.auth.verifyOtp).toHaveBeenCalledWith({
              email,
              token: otp,
              type: 'recovery',
            });
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should handle missing user in response for any valid OTP format', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.emailAddress(),
          fc.integer({ min: 0, max: 999999 }).map(n => n.toString().padStart(6, '0')),
          async (email, otp) => {
            // Mock Supabase returning no user
            (supabase.auth.verifyOtp as jest.Mock).mockResolvedValue({
              data: { user: null, session: null },
              error: null,
            });

            // Call the function
            const result = await verifyPasswordResetOTP(email, otp);

            // Property: Missing user should be treated as invalid OTP
            expect(result.success).toBe(false);
            expect(result.message).toBe('Invalid code. Please try again.');
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should handle unexpected errors gracefully for any input', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.emailAddress(),
          fc.integer({ min: 0, max: 999999 }).map(n => n.toString().padStart(6, '0')),
          async (email, otp) => {
            // Mock unexpected error
            (supabase.auth.verifyOtp as jest.Mock).mockRejectedValue(
              new Error('Network error')
            );

            // Call the function
            const result = await verifyPasswordResetOTP(email, otp);

            // Property: Unexpected errors should be caught and return failure
            expect(result.success).toBe(false);
            expect(result.error).toBeTruthy();
            expect(result.message).toBe('Invalid code. Please try again.');
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
