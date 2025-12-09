import React from 'react';
import { render, waitFor } from '@testing-library/react-native';
import * as fc from 'fast-check';
import PasswordStrengthIndicator from '../PasswordStrengthIndicator';

/**
 * Feature: auth-profile-refactor, Property 11: Password strength indicator displays
 * 
 * For any password input, the system should display a visual strength indicator with appropriate color and label
 * 
 * Validates: Requirements 5.1
 */
describe('Property 11: Password strength indicator displays', () => {
  it('should display indicator with appropriate label for any non-empty password', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate any non-empty, non-whitespace string as password
        // Use alphanumeric and common special chars only
        fc.string({ minLength: 1, maxLength: 30 }).filter((s: string) => {
          const trimmed = s.trim();
          // Must have at least one non-whitespace character
          // And contain only printable ASCII characters (no control chars)
          return trimmed.length > 0 && /^[\x20-\x7E]+$/.test(s) && trimmed.length >= s.length * 0.5;
        }),
        async (password: string) => {
          // Render with debounce disabled for testing
          const { queryByText } = render(
            <PasswordStrengthIndicator password={password} debounceMs={0} />
          );

          // Wait for component to render
          await waitFor(() => {
            // Property: For any password, one of the three labels should be displayed
            const hasWeakLabel = queryByText('Weak') !== null;
            const hasAverageLabel = queryByText('Average') !== null;
            const hasStrongLabel = queryByText('Strong') !== null;

            // Exactly one label should be present
            const labelCount = [hasWeakLabel, hasAverageLabel, hasStrongLabel].filter(Boolean).length;
            expect(labelCount).toBe(1);
          }, { timeout: 2000 });
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should not display indicator for empty password', async () => {
    await fc.assert(
      fc.property(
        // Generate empty or whitespace-only strings
        fc.constant(''),
        (password: string) => {
          const { queryByText } = render(
            <PasswordStrengthIndicator password={password} debounceMs={0} />
          );

          // Property: Empty passwords should not show any indicator
          expect(queryByText('Weak')).toBeNull();
          expect(queryByText('Average')).toBeNull();
          expect(queryByText('Strong')).toBeNull();
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should display "Weak" label for weak passwords', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate weak passwords (short or only lowercase or only numbers)
        // Exclude whitespace-only strings
        fc.oneof(
          fc.string({ minLength: 1, maxLength: 7 }).filter((s: string) => s.trim().length > 0 && /^[\x20-\x7E]+$/.test(s)), // Short passwords
          fc.string({ minLength: 1, maxLength: 20 }).filter((s: string) => /^[a-z]+$/.test(s)), // Only lowercase
          fc.string({ minLength: 1, maxLength: 20 }).filter((s: string) => /^\d+$/.test(s)) // Only numbers
        ),
        async (password: string) => {
          const { queryByText } = render(
            <PasswordStrengthIndicator password={password} debounceMs={0} />
          );

          // Property: Weak passwords should display "Weak" label
          await waitFor(() => {
            const weakLabel = queryByText('Weak');
            expect(weakLabel).toBeTruthy();
          }, { timeout: 2000 });
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should display "Average" label for average passwords', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate average passwords: 8+ chars with mixed case, no numbers, no special chars
        fc.tuple(
          fc.array(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz'.split('')), { minLength: 4, maxLength: 8 }).map(arr => arr.join('')),
          fc.array(fc.constantFrom(...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')), { minLength: 1, maxLength: 4 }).map(arr => arr.join(''))
        ).map(([lower, upper]) => {
          const chars = (lower + upper).split('');
          for (let i = chars.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [chars[i], chars[j]] = [chars[j], chars[i]];
          }
          return chars.join('');
        }).filter((s: string) => 
          s.length >= 8 && 
          /[a-z]/.test(s) &&
          /[A-Z]/.test(s) &&
          !/\d/.test(s) && 
          !/[!@#$%^&*(),.?":{}|<>]/.test(s)
        ),
        async (password: string) => {
          const { queryByText } = render(
            <PasswordStrengthIndicator password={password} debounceMs={0} />
          );

          // Property: Average passwords should display "Average" label
          await waitFor(() => {
            const averageLabel = queryByText('Average');
            expect(averageLabel).toBeTruthy();
          }, { timeout: 2000 });
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should display "Strong" label for strong passwords', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate strong passwords: 8+ chars with lowercase, uppercase, numbers, and special chars
        fc.tuple(
          fc.array(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz'.split('')), { minLength: 2, maxLength: 5 }).map(arr => arr.join('')),
          fc.array(fc.constantFrom(...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')), { minLength: 1, maxLength: 3 }).map(arr => arr.join('')),
          fc.array(fc.constantFrom(...'0123456789'.split('')), { minLength: 1, maxLength: 3 }).map(arr => arr.join('')),
          fc.constantFrom('!', '@', '#', '$', '%', '^', '&', '*', '(', ')', '.', ',', '?', '"', ':', '{', '}', '|', '<', '>')
        ).map(([lower, upper, num, special]) => {
          const chars = (lower + upper + num + special).split('');
          for (let i = chars.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [chars[i], chars[j]] = [chars[j], chars[i]];
          }
          return chars.join('');
        }).filter((s: string) => 
          s.length >= 8 &&
          /[a-z]/.test(s) &&
          /[A-Z]/.test(s) &&
          /\d/.test(s) &&
          /[!@#$%^&*(),.?":{}|<>]/.test(s)
        ),
        async (password: string) => {
          const { queryByText } = render(
            <PasswordStrengthIndicator password={password} debounceMs={0} />
          );

          // Property: Strong passwords should display "Strong" label
          await waitFor(() => {
            const strongLabel = queryByText('Strong');
            expect(strongLabel).toBeTruthy();
          }, { timeout: 2000 });
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should have accessible labels for any password', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate non-empty, non-whitespace strings with printable ASCII
        fc.string({ minLength: 1, maxLength: 30 }).filter((s: string) => {
          const trimmed = s.trim();
          return trimmed.length > 0 && /^[\x20-\x7E]+$/.test(s) && trimmed.length >= s.length * 0.5;
        }),
        async (password: string) => {
          const { queryByLabelText } = render(
            <PasswordStrengthIndicator password={password} debounceMs={0} />
          );

          // Property: Component should have accessibility labels
          await waitFor(() => {
            // Should have a label matching one of the strength levels
            const weakLabel = queryByLabelText(/Password strength: Weak/);
            const averageLabel = queryByLabelText(/Password strength: Average/);
            const strongLabel = queryByLabelText(/Password strength: Strong/);
            
            const hasAccessibleLabel = weakLabel !== null || averageLabel !== null || strongLabel !== null;
            expect(hasAccessibleLabel).toBeTruthy();
          }, { timeout: 2000 });
        }
      ),
      { numRuns: 100 }
    );
  });
});
