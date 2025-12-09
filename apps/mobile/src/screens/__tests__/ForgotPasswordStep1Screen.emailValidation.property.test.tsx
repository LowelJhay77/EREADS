import * as fc from 'fast-check';
import { isValidEmail } from '../../utils/validation';

/**
 * Feature: secure-auth-flow, Property 6: Email format validation
 * 
 * For any email input in the password reset flow, the system should accept valid email formats and reject invalid formats
 * 
 * Validates: Requirements 4.2
 */
describe('Property 6: Email format validation', () => {
  it('should accept valid email formats', async () => {
    await fc.assert(
      fc.property(
        // Generate valid email addresses
        fc.tuple(
          fc.array(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789'.split('')), { minLength: 1, maxLength: 20 }).map(arr => arr.join('')),
          fc.array(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789'.split('')), { minLength: 1, maxLength: 15 }).map(arr => arr.join('')),
          fc.constantFrom('com', 'org', 'net', 'edu', 'gov', 'co', 'io')
        ).map(([localPart, domain, tld]) => `${localPart}@${domain}.${tld}`),
        (email: string) => {
          // Property: Valid email formats should be accepted
          const isValid = isValidEmail(email);
          expect(isValid).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should reject emails without @ symbol', async () => {
    await fc.assert(
      fc.property(
        // Generate strings without @ symbol
        fc.string({ minLength: 1, maxLength: 30 })
          .filter((s: string) => !s.includes('@')),
        (invalidEmail: string) => {
          // Property: Emails without @ should be rejected
          const isValid = isValidEmail(invalidEmail);
          expect(isValid).toBe(false);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should reject emails without domain', async () => {
    await fc.assert(
      fc.property(
        // Generate strings with @ but no domain (no dot after @)
        fc.tuple(
          fc.string({ minLength: 1, maxLength: 20 }).filter((s: string) => !s.includes('@') && !s.includes('.')),
          fc.string({ minLength: 1, maxLength: 15 }).filter((s: string) => !s.includes('@') && !s.includes('.'))
        ).map(([localPart, domain]) => `${localPart}@${domain}`),
        (invalidEmail: string) => {
          // Property: Emails without a dot in the domain should be rejected
          const isValid = isValidEmail(invalidEmail);
          expect(isValid).toBe(false);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should reject emails with spaces', async () => {
    await fc.assert(
      fc.property(
        // Generate email-like strings with spaces
        fc.tuple(
          fc.string({ minLength: 1, maxLength: 10 }),
          fc.string({ minLength: 1, maxLength: 10 }),
          fc.constantFrom('com', 'org', 'net')
        ).map(([localPart, domain, tld]) => `${localPart} @${domain}.${tld}`)
          .filter((s: string) => s.includes(' ')),
        (invalidEmail: string) => {
          // Property: Emails with spaces should be rejected
          const isValid = isValidEmail(invalidEmail);
          expect(isValid).toBe(false);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should reject empty or whitespace-only emails', async () => {
    await fc.assert(
      fc.property(
        // Generate whitespace strings
        fc.array(fc.constantFrom(' ', '\t', '\n'), { minLength: 0, maxLength: 10 }).map(arr => arr.join('')),
        (whitespaceEmail: string) => {
          // Property: Empty or whitespace-only emails should be rejected
          const isValid = isValidEmail(whitespaceEmail);
          expect(isValid).toBe(false);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle emails with special characters in local part', async () => {
    await fc.assert(
      fc.property(
        // Generate emails with dots and hyphens in local part (valid)
        fc.tuple(
          fc.array(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789.-'.split('')), { minLength: 1, maxLength: 20 })
            .map(arr => arr.join(''))
            .filter((s: string) => s.length > 0 && !s.startsWith('.') && !s.endsWith('.') && !s.includes('..')),
          fc.array(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789'.split('')), { minLength: 1, maxLength: 15 }).map(arr => arr.join('')),
          fc.constantFrom('com', 'org', 'net')
        ).map(([localPart, domain, tld]) => `${localPart}@${domain}.${tld}`),
        (email: string) => {
          // Property: Emails with dots and hyphens in local part should be accepted
          const isValid = isValidEmail(email);
          expect(isValid).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should reject emails with multiple @ symbols', async () => {
    await fc.assert(
      fc.property(
        // Generate strings with multiple @ symbols
        fc.tuple(
          fc.string({ minLength: 1, maxLength: 10 }),
          fc.string({ minLength: 1, maxLength: 10 }),
          fc.string({ minLength: 1, maxLength: 10 }),
          fc.constantFrom('com', 'org', 'net')
        ).map(([part1, part2, domain, tld]) => `${part1}@${part2}@${domain}.${tld}`),
        (invalidEmail: string) => {
          // Property: Emails with multiple @ symbols should be rejected
          const isValid = isValidEmail(invalidEmail);
          expect(isValid).toBe(false);
        }
      ),
      { numRuns: 100 }
    );
  });
});
