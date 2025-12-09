/**
 * Property-based tests for successful password update
 * **Feature: secure-auth-flow, Property 14: Valid password updates and advances**
 * **Validates: Requirements 6.5, 7.1**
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

describe('Password Reset - Successful Update Property Tests', () => {
  const mockUser = { id: 'test-user-id', email: 'test@example.com' };

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Set up successful mocks
    (supabase.auth.getUser as jest.Mock).mockResolvedValue({
      data: { user: mockUser },
      error: null,
    });
    (supabase.auth.updateUser as jest.Mock).mockResolvedValue({
      data: { user: mockUser },
      error: null,
    });
  });

  /**
   * Property 14: Valid password updates and advances
   * For any password that meets strength requirements and matches confirmation,
   * the system should update the password in Supabase Auth and navigate to Step 4
   */
  it('should successfully update password for valid average-strength passwords', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate average strength passwords (mixed case + numbers)
        fc
          .tuple(
            fc.array(fc.constantFrom('a', 'b', 'c', 'd', 'e'), { minLength: 3, maxLength: 5 }),
            fc.array(fc.constantFrom('A', 'B', 'C', 'D', 'E'), { minLength: 2, maxLength: 4 }),
            fc.array(fc.constantFrom('0', '1', '2', '3', '4'), { minLength: 1, maxLength: 3 })
          )
          .map(([lower, upper, nums]) => lower.join('') + upper.join('') + nums.join('')),
        async (password) => {
          // Ensure password is at least 8 characters
          fc.pre(password.length >= 8);

          const result = await resetPassword(password, password);

          // Should succeed
          expect(result.success).toBe(true);
          expect(result.error).toBeNull();
          expect(result.message).toBe('Password successfully changed!');

          // Verify Supabase updateUser was called with the password
          expect(supabase.auth.updateUser).toHaveBeenCalledWith({
            password: password,
          });

          // Verify user was retrieved
          expect(supabase.auth.getUser).toHaveBeenCalled();
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should successfully update password for valid strong-strength passwords', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate strong passwords (mixed case + numbers + special chars)
        fc
          .tuple(
            fc.array(fc.constantFrom('a', 'b', 'c', 'd', 'e'), { minLength: 2, maxLength: 4 }),
            fc.array(fc.constantFrom('A', 'B', 'C', 'D', 'E'), { minLength: 2, maxLength: 4 }),
            fc.array(fc.constantFrom('0', '1', '2', '3', '4'), { minLength: 1, maxLength: 3 }),
            fc.array(fc.constantFrom('!', '@', '#', '$', '%'), { minLength: 1, maxLength: 2 })
          )
          .map(([lower, upper, nums, special]) => 
            lower.join('') + upper.join('') + nums.join('') + special.join('')
          ),
        async (password) => {
          // Ensure password is at least 8 characters
          fc.pre(password.length >= 8);

          const result = await resetPassword(password, password);

          // Should succeed
          expect(result.success).toBe(true);
          expect(result.error).toBeNull();
          expect(result.message).toBe('Password successfully changed!');

          // Verify Supabase updateUser was called with the password
          expect(supabase.auth.updateUser).toHaveBeenCalledWith({
            password: password,
          });
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should call updateUser exactly once for each valid password reset', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate any valid password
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

          // Clear mock call count but keep implementation
          (supabase.auth.updateUser as jest.Mock).mockClear();
          (supabase.auth.getUser as jest.Mock).mockClear();
          
          // Re-setup mocks
          (supabase.auth.getUser as jest.Mock).mockResolvedValue({
            data: { user: mockUser },
            error: null,
          });
          (supabase.auth.updateUser as jest.Mock).mockResolvedValue({
            data: { user: mockUser },
            error: null,
          });

          await resetPassword(password, password);

          // Should call updateUser exactly once
          expect(supabase.auth.updateUser).toHaveBeenCalledTimes(1);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should return success for any matching passwords with average or strong strength', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate passwords with varying complexity
        fc.oneof(
          // Average: mixed case + numbers
          fc
            .tuple(
              fc.array(fc.constantFrom('a', 'b', 'c', 'd', 'e', 'f'), { minLength: 3, maxLength: 6 }),
              fc.array(fc.constantFrom('A', 'B', 'C', 'D', 'E', 'F'), { minLength: 2, maxLength: 5 }),
              fc.array(fc.constantFrom('0', '1', '2', '3', '4', '5'), { minLength: 1, maxLength: 4 })
            )
            .map(([lower, upper, nums]) => lower.join('') + upper.join('') + nums.join('')),
          // Strong: mixed case + numbers + special
          fc
            .tuple(
              fc.array(fc.constantFrom('a', 'b', 'c', 'd'), { minLength: 2, maxLength: 4 }),
              fc.array(fc.constantFrom('A', 'B', 'C', 'D'), { minLength: 2, maxLength: 4 }),
              fc.array(fc.constantFrom('0', '1', '2', '3'), { minLength: 1, maxLength: 3 }),
              fc.array(fc.constantFrom('!', '@', '#', '$'), { minLength: 1, maxLength: 2 })
            )
            .map(([lower, upper, nums, special]) => 
              lower.join('') + upper.join('') + nums.join('') + special.join('')
            )
        ),
        async (password) => {
          // Ensure password is at least 8 characters
          fc.pre(password.length >= 8);

          const result = await resetPassword(password, password);

          // All valid passwords should succeed
          expect(result.success).toBe(true);
          expect(result.message).toBe('Password successfully changed!');
        }
      ),
      { numRuns: 100 }
    );
  });
});
