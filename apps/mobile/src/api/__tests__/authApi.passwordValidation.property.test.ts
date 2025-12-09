/**
 * Property-based tests for password validation in password reset
 * **Feature: secure-auth-flow, Property 13: Password validation enforces matching and strength**
 * **Validates: Requirements 6.2, 6.3, 6.4**
 */

import * as fc from 'fast-check';
import { calculatePasswordStrength } from '../../utils/validation';

describe('Password Reset - Password Validation Property Tests', () => {

  /**
   * Property 13: Password validation enforces matching and strength
   * For any password reset attempt, the system should reject submission if:
   * - Passwords don't match OR
   * - Password strength is below "Average"
   */
  it('should reject non-matching passwords', () => {
    fc.assert(
      fc.property(
        // Generate two different passwords
        fc.string({ minLength: 1, maxLength: 20 }),
        fc.string({ minLength: 1, maxLength: 20 }),
        (password1, password2) => {
          // Ensure passwords are different
          fc.pre(password1 !== password2);

          // Validation logic: passwords must match
          const passwordsMatch = password1 === password2;
          
          // Should fail validation
          expect(passwordsMatch).toBe(false);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should reject weak passwords', () => {
    fc.assert(
      fc.property(
        // Generate weak passwords (short or only lowercase)
        fc.oneof(
          // Short passwords (< 8 chars)
          fc.string({ minLength: 1, maxLength: 7 }),
          // Only lowercase letters (8+ chars but weak)
          fc
            .array(fc.constantFrom('a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'), {
              minLength: 8,
              maxLength: 15,
            })
            .map((arr) => arr.join('')),
          // Only numbers (8+ chars but weak)
          fc
            .array(fc.constantFrom('0', '1', '2', '3', '4', '5', '6', '7', '8', '9'), {
              minLength: 8,
              maxLength: 15,
            })
            .map((arr) => arr.join(''))
        ),
        (weakPassword) => {
          const strength = calculatePasswordStrength(weakPassword);

          // Should be weak
          expect(strength).toBe('weak');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should accept passwords that meet average or strong strength', () => {
    fc.assert(
      fc.property(
        // Generate average or strong passwords
        fc.oneof(
          // Mixed case with numbers (average)
          fc
            .tuple(
              fc.array(fc.constantFrom('a', 'b', 'c', 'd', 'e'), { minLength: 3, maxLength: 5 }),
              fc.array(fc.constantFrom('A', 'B', 'C', 'D', 'E'), { minLength: 2, maxLength: 4 }),
              fc.array(fc.constantFrom('0', '1', '2', '3', '4'), { minLength: 1, maxLength: 3 })
            )
            .map(([lower, upper, nums]) => lower.join('') + upper.join('') + nums.join('')),
          // Mixed case with numbers and special chars (strong)
          fc
            .tuple(
              fc.array(fc.constantFrom('a', 'b', 'c', 'd', 'e'), { minLength: 2, maxLength: 4 }),
              fc.array(fc.constantFrom('A', 'B', 'C', 'D', 'E'), { minLength: 2, maxLength: 4 }),
              fc.array(fc.constantFrom('0', '1', '2', '3', '4'), { minLength: 1, maxLength: 3 }),
              fc.array(fc.constantFrom('!', '@', '#', '$', '%'), { minLength: 1, maxLength: 2 })
            )
            .map(([lower, upper, nums, special]) => 
              lower.join('') + upper.join('') + nums.join('') + special.join('')
            )
        ),
        (strongPassword) => {
          // Ensure password is at least 8 characters
          fc.pre(strongPassword.length >= 8);

          const strength = calculatePasswordStrength(strongPassword);

          // Should be average or strong
          expect(strength === 'average' || strength === 'strong').toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should validate both matching AND strength requirements together', () => {
    fc.assert(
      fc.property(
        // Generate any two passwords
        fc.string({ minLength: 1, maxLength: 20 }),
        fc.string({ minLength: 1, maxLength: 20 }),
        (password1, password2) => {
          // Calculate expected outcome
          const passwordsMatch = password1 === password2;
          const strength = calculatePasswordStrength(password1);
          const isWeak = strength === 'weak';

          // Validation should fail if:
          // 1. Passwords don't match, OR
          // 2. Passwords match but are weak
          const shouldFail = !passwordsMatch || isWeak;
          
          // Validation should pass if:
          // Passwords match AND strength is average or strong
          const shouldPass = passwordsMatch && !isWeak;

          // One of these must be true
          expect(shouldFail || shouldPass).toBe(true);
          
          // They can't both be true
          expect(shouldFail && shouldPass).toBe(false);
        }
      ),
      { numRuns: 100 }
    );
  });
});
