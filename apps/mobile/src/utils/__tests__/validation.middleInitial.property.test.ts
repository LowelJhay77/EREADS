import * as fc from 'fast-check';
import { isValidMiddleInitial, getMiddleInitialError } from '../validation';

/**
 * Feature: auth-profile-refactor, Property 7: Middle initial accepts 1-2 characters or empty
 * 
 * For any middle initial input, the system should accept strings of 1-2 alphabetic
 * characters or empty strings, and reject all other inputs.
 * 
 * Validates: Requirements 2.4, 2.5
 */
describe('Property 7: Middle initial accepts 1-2 characters or empty', () => {
  it('should accept single alphabetic characters', async () => {
    await fc.assert(
      fc.property(
        // Generate single uppercase letters A-Z
        fc.constantFrom(
          'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M',
          'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z'
        ),
        (letter) => {
          // Property: Single alphabetic character should be valid
          expect(isValidMiddleInitial(letter)).toBe(true);
          expect(getMiddleInitialError(letter)).toBeNull();
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should accept single lowercase alphabetic characters', async () => {
    await fc.assert(
      fc.property(
        // Generate single lowercase letters a-z
        fc.constantFrom(
          'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm',
          'n', 'o', 'p', 'q', 'r', 's', 't', 'u', 'v', 'w', 'x', 'y', 'z'
        ),
        (letter) => {
          // Property: Single alphabetic character (lowercase) should be valid
          expect(isValidMiddleInitial(letter)).toBe(true);
          expect(getMiddleInitialError(letter)).toBeNull();
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should accept two alphabetic characters', async () => {
    await fc.assert(
      fc.property(
        // Generate two-letter combinations
        fc.tuple(
          fc.constantFrom(
            'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M',
            'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z',
            'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm',
            'n', 'o', 'p', 'q', 'r', 's', 't', 'u', 'v', 'w', 'x', 'y', 'z'
          ),
          fc.constantFrom(
            'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M',
            'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z',
            'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm',
            'n', 'o', 'p', 'q', 'r', 's', 't', 'u', 'v', 'w', 'x', 'y', 'z'
          )
        ).map(([c1, c2]) => c1 + c2),
        (twoLetters) => {
          // Property: Two alphabetic characters should be valid
          expect(isValidMiddleInitial(twoLetters)).toBe(true);
          expect(getMiddleInitialError(twoLetters)).toBeNull();
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should accept empty or undefined middle initial (optional field)', async () => {
    await fc.assert(
      fc.property(
        // Generate empty strings, undefined, or whitespace
        fc.constantFrom('', undefined, '   ', '\t', '\n'),
        (value) => {
          // Property: Empty/undefined values should be valid (optional field)
          expect(isValidMiddleInitial(value)).toBe(true);
          expect(getMiddleInitialError(value)).toBeNull();
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should reject strings longer than two characters', async () => {
    await fc.assert(
      fc.property(
        // Generate strings of length 3-10 with alphabetic characters
        fc.string({ minLength: 3, maxLength: 10 }).filter(s => /^[A-Za-z]+$/.test(s)),
        (multiChar: string) => {
          // Property: Strings longer than 2 characters should be invalid
          expect(isValidMiddleInitial(multiChar)).toBe(false);
          expect(getMiddleInitialError(multiChar)).toBe('Middle initial must be 1-2 letters');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should reject non-alphabetic single characters', async () => {
    await fc.assert(
      fc.property(
        // Generate single non-alphabetic characters
        fc.constantFrom('1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '!', '@', '#', '$', '%', '^', '&', '*', '(', ')', '-', '_', '+', '='),
        (nonAlpha) => {
          // Property: Non-alphabetic characters should be invalid
          expect(isValidMiddleInitial(nonAlpha)).toBe(false);
          expect(getMiddleInitialError(nonAlpha)).toBe('Middle initial must be 1-2 letters');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should reject strings with mixed alphanumeric characters', async () => {
    await fc.assert(
      fc.property(
        // Generate strings with letters and numbers
        fc.string({ minLength: 1, maxLength: 5 })
          .filter((s: string) => /[A-Za-z]/.test(s) && /[0-9]/.test(s)), // Must contain both letters and numbers
        (mixed: string) => {
          // Property: Mixed alphanumeric strings should be invalid
          expect(isValidMiddleInitial(mixed)).toBe(false);
          expect(getMiddleInitialError(mixed)).not.toBeNull();
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should reject strings with special characters', async () => {
    await fc.assert(
      fc.property(
        // Generate strings containing special characters
        fc.string({ minLength: 1, maxLength: 5 })
          .filter((s: string) => /[^A-Za-z0-9\s]/.test(s) && s.trim().length > 0), // Must contain special chars and not be just whitespace
        (special: string) => {
          // Property: Strings with special characters should be invalid
          expect(isValidMiddleInitial(special)).toBe(false);
          expect(getMiddleInitialError(special)).not.toBeNull();
        }
      ),
      { numRuns: 100 }
    );
  });
});
