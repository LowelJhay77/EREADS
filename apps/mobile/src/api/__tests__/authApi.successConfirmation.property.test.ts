/**
 * Property-Based Test: Email success confirms to user
 * **Feature: secure-auth-flow, Property 23: Email success confirms to user**
 * **Validates: Requirements 9.5**
 * 
 * This test verifies that when email operations succeed (OTP sending, confirmation, etc.),
 * the system provides confirmation feedback to the user.
 */

import fc from 'fast-check';
import { sendPasswordResetOTP, verifyPasswordResetOTP, resetPassword } from '../authApi';
import { supabase } from '../supabaseClient';
import { logActivity } from '../../utils/loggingHelpers';

// Mock the supabase client
jest.mock('../supabaseClient', () => ({
  supabase: {
    auth: {
      resetPasswordForEmail: jest.fn(),
      verifyOtp: jest.fn(),
      getUser: jest.fn(),
      updateUser: jest.fn(),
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

describe('Property 23: Email success confirms to user', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should provide confirmation when OTP is sent successfully', async () => {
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

          // Mock successful OTP sending
          (supabase.auth.resetPasswordForEmail as jest.Mock).mockResolvedValue({
            data: {},
            error: null,
          });

          // Call the function
          const result = await sendPasswordResetOTP(email);

          // Property: When OTP sending succeeds, the system should:
          // 1. Return success status
          expect(result.success).toBe(true);

          // 2. Provide a confirmation message to the user
          expect(result.message).toBeDefined();
          expect(typeof result.message).toBe('string');
          expect(result.message.length).toBeGreaterThan(0);

          // 3. The message should indicate success (even if generic for security)
          expect(result.message).toMatch(/email|OTP|sent/i);

          // 4. Should not have an error
          expect(result.error).toBeNull();
        }
      ),
      { numRuns: 50 }
    );
  });

  it('should provide confirmation when OTP is verified successfully', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        fc.constant('123456'), // Fixed valid OTP
        async (email, otp) => {
          // Mock successful OTP verification
          (supabase.auth.verifyOtp as jest.Mock).mockResolvedValue({
            data: {
              user: {
                id: 'test-user-id',
                email: email,
              },
            },
            error: null,
          });

          // Call the function
          const result = await verifyPasswordResetOTP(email, otp);

          // Property: When OTP verification succeeds, the system should:
          // 1. Return success status
          expect(result.success).toBe(true);

          // 2. Provide a confirmation message to the user
          expect(result.message).toBeDefined();
          expect(typeof result.message).toBe('string');
          expect(result.message.length).toBeGreaterThan(0);

          // 3. The message should indicate success
          expect(result.message).toMatch(/verified|success/i);

          // 4. Should not have an error
          expect(result.error).toBeNull();
        }
      ),
      { numRuns: 50 }
    );
  });

  it('should provide confirmation when password is reset successfully', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constant('TestPass123!'), // Fixed valid password
        async (password) => {
          // Mock user retrieval
          (supabase.auth.getUser as jest.Mock).mockResolvedValue({
            data: {
              user: {
                id: 'test-user-id',
                email: 'test@example.com',
              },
            },
            error: null,
          });

          // Mock successful password update
          (supabase.auth.updateUser as jest.Mock).mockResolvedValue({
            data: {
              user: {
                id: 'test-user-id',
                email: 'test@example.com',
              },
            },
            error: null,
          });

          // Call the function
          const result = await resetPassword(password, password);

          // Property: When password reset succeeds, the system should:
          // 1. Return success status
          expect(result.success).toBe(true);

          // 2. Provide a confirmation message to the user
          expect(result.message).toBeDefined();
          expect(typeof result.message).toBe('string');
          expect(result.message.length).toBeGreaterThan(0);

          // 3. The message should indicate success
          expect(result.message).toMatch(/password|success|changed/i);

          // 4. Should not have an error
          expect(result.error).toBeNull();
        }
      ),
      { numRuns: 50 }
    );
  });

  it('should provide user-friendly success messages', async () => {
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

          // Mock successful OTP sending
          (supabase.auth.resetPasswordForEmail as jest.Mock).mockResolvedValue({
            data: {},
            error: null,
          });

          // Call the function
          const result = await sendPasswordResetOTP(email);

          // Property: Success messages should be user-friendly
          // 1. Should not contain technical jargon
          expect(result.message.toLowerCase()).not.toMatch(/api|error|exception|stack|debug/);

          // 2. Should be clear and actionable
          expect(result.message.length).toBeGreaterThan(10); // Not too short
          expect(result.message.length).toBeLessThan(200); // Not too long

          // 3. Should use positive language
          expect(result.message).toMatch(/sent|email|OTP/i);
        }
      ),
      { numRuns: 50 }
    );
  });

  it('should log successful operations for monitoring', async () => {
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

          // Mock successful OTP sending
          (supabase.auth.resetPasswordForEmail as jest.Mock).mockResolvedValue({
            data: {},
            error: null,
          });

          // Call the function
          await sendPasswordResetOTP(email);

          // Property: Successful operations should be logged
          expect(logActivity).toHaveBeenCalled();

          // Find the success log call
          const successLogCalls = (logActivity as jest.Mock).mock.calls.filter(
            (call) => call[0].includes('sent') || call[0].includes('success')
          );

          // Should have at least one success log
          expect(successLogCalls.length).toBeGreaterThan(0);
        }
      ),
      { numRuns: 50 }
    );
  });
});
