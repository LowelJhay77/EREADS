import * as fc from 'fast-check';
import { isValidPasscode, getPasscodeError } from '../validation';

/**
 * Feature: auth-profile-refactor, Property 10: Passcode validates 4 digits
 * 
 * For any passcode input, the system should accept exactly 4 numeric digits
 * and reject all other inputs (non-numeric, fewer than 4, more than 4)
 * 
 * Validates: Requirements 4.2
 */
describe('Property 10: Passcode validates 4 digits', () => {
  it('should accept exactly 4 digits', async () => {
    await fc.assert(
      fc.property(
        // Generate exactly 4 digits
        fc.integer({ min: 0, max: 9999 }).map(n => n.toString().padStart(4, '0')),
        (passcode: string) => {
          // Property: Exactly 4 digits should be valid
          expect(passcode).toHaveLength(4);
          expect(isValidPasscode(passcode)).toBe(true);
          expect(getPasscodeError(passcode)).toBeNull();
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should reject passcodes with fewer than 4 digits', async () => {
    await fc.assert(
      fc.property(
        // Generate 1-3 digits directly
        fc.integer({ min: 0, max: 999 }).map(n => n.toString()),
        (passcode: string) => {
          // Property: Fewer than 4 digits should be invalid
          expect(isValidPasscode(passcode)).toBe(false);
          expect(getPasscodeError(passcode)).toBe('Passcode must be exactly 4 digits');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should reject passcodes with more than 4 digits', async () => {
    await fc.assert(
      fc.property(
        // Generate 5-10 digits directly
        fc.integer({ min: 10000, max: 9999999999 }).map(n => n.toString()),
        (passcode: string) => {
          // Property: More than 4 digits should be invalid
          expect(isValidPasscode(passcode)).toBe(false);
          expect(getPasscodeError(passcode)).toBe('Passcode must be exactly 4 digits');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should reject passcodes with non-numeric characters', async () => {
    await fc.assert(
      fc.property(
        // Generate strings with at least one non-digit character
        fc.string({ minLength: 4, maxLength: 4 })
          .filter((s: string) => /[^0-9]/.test(s)),
        (passcode: string) => {
          // Property: Non-numeric characters should be invalid
          expect(isValidPasscode(passcode)).toBe(false);
          expect(getPasscodeError(passcode)).toBe('Passcode must be exactly 4 digits');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should reject passcodes with mixed alphanumeric characters', async () => {
    await fc.assert(
      fc.property(
        // Generate 4-character strings with both letters and numbers
        fc.tuple(
          fc.constantFrom('a', 'b', 'c', 'A', 'B', 'C'),
          fc.constantFrom('1', '2', '3'),
          fc.constantFrom('x', 'y', 'z', 'X', 'Y', 'Z'),
          fc.constantFrom('4', '5', '6')
        ).map(([c1, c2, c3, c4]) => c1 + c2 + c3 + c4),
        (passcode: string) => {
          // Property: Mixed alphanumeric should be invalid
          expect(isValidPasscode(passcode)).toBe(false);
          expect(getPasscodeError(passcode)).toBe('Passcode must be exactly 4 digits');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should reject empty or whitespace passcodes', async () => {
    await fc.assert(
      fc.property(
        // Generate empty strings or whitespace
        fc.constantFrom('', '   ', '\t', '\n', '  \t  '),
        (passcode: string) => {
          // Property: Empty/whitespace should be invalid
          expect(isValidPasscode(passcode)).toBe(false);
          expect(getPasscodeError(passcode)).not.toBeNull();
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should reject passcodes with special characters', async () => {
    await fc.assert(
      fc.property(
        // Generate 4-character strings with special characters
        fc.tuple(
          fc.constantFrom('!', '@', '#', '$', '%', '^', '&', '*'),
          fc.constantFrom('1', '2', '3'),
          fc.constantFrom('(', ')', '-', '_', '+', '='),
          fc.constantFrom('4', '5', '6')
        ).map(([c1, c2, c3, c4]) => c1 + c2 + c3 + c4),
        (passcode: string) => {
          // Property: Special characters should be invalid
          expect(isValidPasscode(passcode)).toBe(false);
          expect(getPasscodeError(passcode)).toBe('Passcode must be exactly 4 digits');
        }
      ),
      { numRuns: 100 }
    );
  });
});
