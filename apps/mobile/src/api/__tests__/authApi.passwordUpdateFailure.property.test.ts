/**
 * Property-based tests for password update failure handling
 * **Feature: secure-auth-flow, Property 15: Password update failure remains on reset step**
 * **Validates: Requirements 7.5**
 */

import * as fc from 'fast-check';
import { resetPassword } from '../authApi';
import { supabase } from '../supabaseClient';

// Mock Supabase client
jest.mock('../supabaseClient', () => ({
  supabase: {
    auth: {
      getUser: jest.fn(),
      updateUser: jest.fn(),
    },
  },
}));

// Mock logging helpers
jest.mock('../../utils/loggingHelpers', () => ({
  logActivity: jest.fn(),
}));

describe('Password Reset - Update Failure Property Tests', () => {
  const mockUser = { id: 'test-user-id', email: 'test@example.com' };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  /**
   * Property 15: Password update failure remains on reset step
   * For any password update that fails, the system should display an error message
   * and remain on Step 3 (not advance to Step 4)
   */
  it('should return error when Supabase updateUser fails', async () => {
    // Mock successful user retrieval but failed password update
    (supabase.auth.getUser as jest.Mock).mockResolvedValue({
      data: { user: mockUser },
      error: null,
    });
    (supabase.auth.updateUser as jest.Mock).mockResolvedValue({
      data: null,
      error: new Error('Update failed'),
    });

    await fc.assert(
      fc.asyncProperty(
        // Generate valid passwords
        fc
          .tuple(
            fc.array(fc.constantFrom('a', 'b', 'c'), { minLength: 3, maxLength: 5 }),
            fc.array(fc.constantFrom('A', 'B', 'C'), { minLength: 2, maxLength: 4 }),
            fc.array(fc.constantFrom('0', '1', '2'), { minLength: 1, maxLength: 3 })
          )
          .map(([lower, upper, nums]) => lower.join('') + upper.join('') + nums.join('')),
        async (password) => {
          // Ensure password is at least 8 characters
          fc.pre(password.length >= 8);

          const result = await resetPassword(password, password);

          // Should fail
          expect(result.success).toBe(false);
          expect(result.error).toBeTruthy();
          expect(result.message).toBe('Failed to update password. Please try again.');

          // Verify updateUser was called (validation passed, but update failed)
          expect(supabase.auth.updateUser).toHaveBeenCalled();
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should return error when user is not found', async () => {
    // Mock failed user retrieval
    (supabase.auth.getUser as jest.Mock).mockResolvedValue({
      data: { user: null },
      error: new Error('User not found'),
    });

    await fc.assert(
      fc.asyncProperty(
        // Generate valid passwords
        fc
          .tuple(
            fc.array(fc.constantFrom('a', 'b', 'c'), { minLength: 3, maxLength: 5 }),
            fc.array(fc.constantFrom('A', 'B', 'C'), { minLength: 2, maxLength: 4 }),
            fc.array(fc.constantFrom('0', '1', '2'), { minLength: 1, maxLength: 3 })
          )
          .map(([lower, upper, nums]) => lower.join('') + upper.join('') + nums.join('')),
        async (password) => {
          // Ensure password is at least 8 characters
          fc.pre(password.length >= 8);

          const result = await resetPassword(password, password);

          // Should fail
          expect(result.success).toBe(false);
          expect(result.error).toBeTruthy();
          expect(result.message).toBe('Failed to update password. Please try again.');

          // Verify updateUser was NOT called (user retrieval failed)
          expect(supabase.auth.updateUser).not.toHaveBeenCalled();
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should not advance to success step when update fails', async () => {
    // Mock successful user retrieval but failed password update
    (supabase.auth.getUser as jest.Mock).mockResolvedValue({
      data: { user: mockUser },
      error: null,
    });
    (supabase.auth.updateUser as jest.Mock).mockResolvedValue({
      data: null,
      error: new Error('Network error'),
    });

    await fc.assert(
      fc.asyncProperty(
        // Generate valid passwords
        fc
          .tuple(
            fc.array(fc.constantFrom('a', 'b', 'c', 'd'), { minLength: 3, maxLength: 5 }),
            fc.array(fc.constantFrom('A', 'B', 'C', 'D'), { minLength: 2, maxLength: 4 }),
            fc.array(fc.constantFrom('0', '1', '2', '3'), { minLength: 1, maxLength: 3 })
          )
          .map(([lower, upper, nums]) => lower.join('') + upper.join('') + nums.join('')),
        async (password) => {
          // Ensure password is at least 8 characters
          fc.pre(password.length >= 8);

          const result = await resetPassword(password, password);

          // Should fail (not advance to success)
          expect(result.success).toBe(false);
          
          // Should not return success message
          expect(result.message).not.toBe('Password successfully changed!');
          
          // Should return error message
          expect(result.message).toBe('Failed to update password. Please try again.');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle various Supabase error types', async () => {
    const errorMessages = [
      'Network error',
      'Database connection failed',
      'Invalid session',
      'Rate limit exceeded',
      'Internal server error',
    ];

    (supabase.auth.getUser as jest.Mock).mockResolvedValue({
      data: { user: mockUser },
      error: null,
    });

    await fc.assert(
      fc.asyncProperty(
        // Generate valid passwords
        fc
          .tuple(
            fc.array(fc.constantFrom('a', 'b', 'c'), { minLength: 3, maxLength: 5 }),
            fc.array(fc.constantFrom('A', 'B', 'C'), { minLength: 2, maxLength: 4 }),
            fc.array(fc.constantFrom('0', '1', '2'), { minLength: 1, maxLength: 3 })
          )
          .map(([lower, upper, nums]) => lower.join('') + upper.join('') + nums.join('')),
        // Pick a random error message
        fc.constantFrom(...errorMessages),
        async (password, errorMessage) => {
          // Ensure password is at least 8 characters
          fc.pre(password.length >= 8);

          // Mock different error types
          (supabase.auth.updateUser as jest.Mock).mockResolvedValue({
            data: null,
            error: new Error(errorMessage),
          });

          const result = await resetPassword(password, password);

          // Should always fail with the same user-friendly message
          // regardless of the specific error
          expect(result.success).toBe(false);
          expect(result.message).toBe('Failed to update password. Please try again.');
          expect(result.error).toBeTruthy();
        }
      ),
      { numRuns: 100 }
    );
  });
});
