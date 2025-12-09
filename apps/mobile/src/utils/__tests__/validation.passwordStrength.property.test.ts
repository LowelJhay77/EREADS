import * as fc from 'fast-check';
import { calculatePasswordStrength } from '../validation';

/**
 * Feature: auth-profile-refactor, Property 12, 13, 14: Password strength classification
 * 
 * For any weak password (< 8 characters OR only lowercase OR only numbers), the system should display a red indicator with label "Weak"
 * For any average password (8+ characters AND mixed case OR numbers + letters), the system should display a yellow indicator with label "Average"
 * For any strong password (8+ characters AND mixed case AND numbers AND special characters), the system should display a green indicator with label "Strong"
 * 
 * Validates: Requirements 5.2, 5.3, 5.4
 */
describe('Property 12, 13, 14: Password strength classification', () => {
  it('should classify weak passwords correctly - short passwords', async () => {
    await fc.assert(
      fc.property(
        // Generate passwords shorter than 8 characters
        fc.string({ minLength: 1, maxLength: 7 }),
        (password: string) => {
          // Property: Short passwords should always be weak
          const strength = calculatePasswordStrength(password);
          expect(strength).toBe('weak');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should classify weak passwords correctly - only lowercase', async () => {
    await fc.assert(
      fc.property(
        // Generate passwords with only lowercase letters
        fc.string({ minLength: 1, maxLength: 20 })
          .filter((s: string) => /^[a-z]+$/.test(s)),
        (password: string) => {
          // Property: Only lowercase passwords should be weak
          const strength = calculatePasswordStrength(password);
          expect(strength).toBe('weak');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should classify weak passwords correctly - only numbers', async () => {
    await fc.assert(
      fc.property(
        // Generate passwords with only numbers
        fc.string({ minLength: 1, maxLength: 20 })
          .filter((s: string) => /^\d+$/.test(s)),
        (password: string) => {
          // Property: Only numbers passwords should be weak
          const strength = calculatePasswordStrength(password);
          expect(strength).toBe('weak');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should classify strong passwords correctly', async () => {
    await fc.assert(
      fc.property(
        // Generate strong passwords: 8+ chars with lowercase, uppercase, numbers, and special chars
        fc.tuple(
          fc.string({ minLength: 2, maxLength: 5 }).filter((s: string) => /[a-z]/.test(s)),
          fc.string({ minLength: 1, maxLength: 3 }).filter((s: string) => /[A-Z]/.test(s)),
          fc.string({ minLength: 1, maxLength: 3 }).filter((s: string) => /\d/.test(s)),
          fc.constantFrom('!', '@', '#', '$', '%', '^', '&', '*', '(', ')', '.', ',', '?', '"', ':', '{', '}', '|', '<', '>')
        ).map(([lower, upper, num, special]) => {
          // Shuffle to create varied passwords
          const chars = (lower + upper + num + special).split('');
          for (let i = chars.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [chars[i], chars[j]] = [chars[j], chars[i]];
          }
          return chars.join('');
        }),
        (password: string) => {
          // Property: Passwords with all character types and 8+ length should be strong
          if (password.length >= 8) {
            const strength = calculatePasswordStrength(password);
            expect(strength).toBe('strong');
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should classify average passwords correctly - mixed case without special chars', async () => {
    await fc.assert(
      fc.property(
        // Generate passwords with mixed case, 8+ chars, but no special chars or numbers
        fc.tuple(
          fc.string({ minLength: 4, maxLength: 8 }).filter((s: string) => /[a-z]/.test(s)),
          fc.string({ minLength: 1, maxLength: 4 }).filter((s: string) => /[A-Z]/.test(s))
        ).map(([lower, upper]) => {
          const chars = (lower + upper).split('');
          for (let i = chars.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [chars[i], chars[j]] = [chars[j], chars[i]];
          }
          return chars.join('');
        }).filter((s: string) => s.length >= 8 && !/\d/.test(s) && !/[!@#$%^&*(),.?":{}|<>]/.test(s)),
        (password: string) => {
          // Property: Mixed case passwords 8+ chars without numbers/special should be average
          const strength = calculatePasswordStrength(password);
          expect(strength).toBe('average');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should classify average passwords correctly - letters and numbers without special chars', async () => {
    await fc.assert(
      fc.property(
        // Generate passwords with letters and numbers, 8+ chars, but no special chars
        fc.tuple(
          fc.string({ minLength: 4, maxLength: 8 }).filter((s: string) => /[a-zA-Z]/.test(s)),
          fc.string({ minLength: 1, maxLength: 4 }).filter((s: string) => /\d/.test(s))
        ).map(([letters, numbers]) => {
          const chars = (letters + numbers).split('');
          for (let i = chars.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [chars[i], chars[j]] = [chars[j], chars[i]];
          }
          return chars.join('');
        }).filter((s: string) => s.length >= 8 && !/[!@#$%^&*(),.?":{}|<>]/.test(s)),
        (password: string) => {
          // Property: Passwords with letters and numbers 8+ chars without special should be average
          const strength = calculatePasswordStrength(password);
          expect(strength).toBe('average');
        }
      ),
      { numRuns: 100 }
    );
  });
});
