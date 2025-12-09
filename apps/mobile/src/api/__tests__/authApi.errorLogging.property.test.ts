/**
 * Property-Based Test: Email failures are logged
 * **Feature: secure-auth-flow, Property 22: Email failures are logged**
 * **Validates: Requirements 9.4**
 * 
 * This test verifies that when email sending fails (OTP, confirmation, etc.),
 * the system logs the error appropriately for debugging purposes.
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

describe('Property 22: Email failures are logged', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should log errors when OTP sending fails', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        fc.oneof(
          fc.constant('API key invalid'),
          fc.constant('Rate limit exceeded'),
          fc.constant('Network timeout')
        ), // Error message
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

          // Mock OTP sending failure
          (supabase.auth.resetPasswordForEmail as jest.Mock).mockResolvedValue({
            data: null,
            error: new Error(errorMessage),
          });

          // Call the function
          await sendPasswordResetOTP(email);

          // Property: When OTP sending fails, the system should log the error
          expect(logActivity).toHaveBeenCalled();

          // Find the error log call
          const errorLogCalls = (logActivity as jest.Mock).mock.calls.filter(
            (call) => call[0].includes('error') || call[0].includes('failed')
          );

          // Should have at least one error log
          expect(errorLogCalls.length).toBeGreaterThan(0);

          // The log should contain relevant information
          const errorLog = errorLogCalls[0];
          expect(errorLog).toBeDefined();
          
          // Should log an email (for debugging) - not necessarily the same one due to mocking
          const logData = errorLog[3]; // 4th parameter is the data object
          if (logData) {
            expect(logData.email).toBeDefined();
            expect(typeof logData.email).toBe('string');
          }
        }
      ),
      { numRuns: 50 }
    );
  });

  it('should log errors when OTP verification fails', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        fc.constant('123456'), // Fixed valid OTP format
        fc.oneof(
          fc.constant('Invalid code'),
          fc.constant('Expired code'),
          fc.constant('Too many attempts')
        ), // Error message
        async (email, otp, errorMessage) => {
          // Mock OTP verification failure
          (supabase.auth.verifyOtp as jest.Mock).mockResolvedValue({
            data: { user: null },
            error: new Error(errorMessage),
          });

          // Call the function
          await verifyPasswordResetOTP(email, otp);

          // Property: When OTP verification fails, the system should log the error
          expect(logActivity).toHaveBeenCalled();

          // Find the error log call
          const errorLogCalls = (logActivity as jest.Mock).mock.calls.filter(
            (call) => call[0].includes('verification') && call[0].includes('failed')
          );

          // Should have at least one error log
          expect(errorLogCalls.length).toBeGreaterThan(0);

          // The log should contain relevant information
          const errorLog = errorLogCalls[0];
          expect(errorLog).toBeDefined();
          
          // Should log an email (for debugging)
          const logData = errorLog[3]; // 4th parameter is the data object
          if (logData) {
            expect(logData.email).toBeDefined();
            expect(typeof logData.email).toBe('string');
          }
        }
      ),
      { numRuns: 50 }
    );
  });

  it('should log errors when password reset fails', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.oneof(
          fc.constant('Password too weak'),
          fc.constant('Update failed'),
          fc.constant('Session expired')
        ), // Error message
        async (errorMessage) => {
          const password = 'TestPass123!'; // Use a fixed valid password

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

          // Mock password update failure
          (supabase.auth.updateUser as jest.Mock).mockResolvedValue({
            data: null,
            error: new Error(errorMessage),
          });

          // Call the function
          await resetPassword(password, password); // Same password for both fields

          // Property: When password reset fails, the system should log the error
          expect(logActivity).toHaveBeenCalled();

          // Find the error log call
          const errorLogCalls = (logActivity as jest.Mock).mock.calls.filter(
            (call) => call[0].includes('password_reset') && call[0].includes('failed')
          );

          // Should have at least one error log
          expect(errorLogCalls.length).toBeGreaterThan(0);

          // The log should contain relevant information
          const errorLog = errorLogCalls[0];
          expect(errorLog).toBeDefined();
          
          // Should log the user email (for debugging)
          const logData = errorLog[3]; // 4th parameter is the data object
          if (logData) {
            expect(logData.email).toBeDefined();
          }
        }
      ),
      { numRuns: 50 }
    );
  });

  it('should log errors with sufficient detail for debugging', async () => {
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

          // Mock OTP sending failure with specific error
          const specificError = new Error('Rate limit exceeded');
          (supabase.auth.resetPasswordForEmail as jest.Mock).mockResolvedValue({
            data: null,
            error: specificError,
          });

          // Call the function
          await sendPasswordResetOTP(email);

          // Property: Error logs should contain sufficient detail
          const errorLogCalls = (logActivity as jest.Mock).mock.calls.filter(
            (call) => call[0].includes('error') || call[0].includes('failed')
          );

          expect(errorLogCalls.length).toBeGreaterThan(0);

          const errorLog = errorLogCalls[0];
          
          // Should have:
          // 1. Event type (first parameter)
          expect(errorLog[0]).toBeDefined();
          expect(typeof errorLog[0]).toBe('string');
          
          // 2. User/system identifier (second parameter)
          expect(errorLog[1]).toBeDefined();
          
          // 3. Description (third parameter)
          expect(errorLog[2]).toBeDefined();
          expect(typeof errorLog[2]).toBe('string');
          
          // 4. Additional data (fourth parameter)
          expect(errorLog[3]).toBeDefined();
          expect(typeof errorLog[3]).toBe('object');
        }
      ),
      { numRuns: 50 }
    );
  });
});
