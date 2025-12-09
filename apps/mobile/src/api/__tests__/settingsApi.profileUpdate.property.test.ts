/**
 * Property-based tests for profile update validation in settingsApi
 * **Feature: auth-profile-refactor, Property 20, 21, 22: Settings validates name fields**
 * **Validates: Requirements 7.2, 7.3, 7.4**
 */

import * as fc from 'fast-check';
import { updateProfile } from '../settingsApi';
import { supabase } from '../supabaseClient';

// Mock the supabase client
jest.mock('../supabaseClient', () => ({
  supabase: {
    from: jest.fn(),
  },
}));

describe('Settings API - Profile Update Validation (Property-Based)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  /**
   * Property 20: Settings validates first name
   * For any profile update with empty first name, the system should reject the update
   * and display a validation error
   */
  it('should reject profile updates with empty or whitespace-only first names', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string(), // userId
        fc.oneof(
          fc.constant(''),
          fc.constant('   '),
          fc.constant('\t'),
          fc.constant('\n'),
          fc.array(fc.constantFrom(' ', '\t', '\n'), { minLength: 1, maxLength: 10 }).map(arr => arr.join(''))
        ), // empty or whitespace-only first name
        fc.string({ minLength: 1 }), // valid last name
        fc.option(fc.string({ minLength: 1, maxLength: 2 }), { nil: undefined }), // optional middle initial
        async (userId, firstName, lastName, middleInitial) => {
          // Skip if userId is empty (not testing that here)
          fc.pre(userId.trim().length > 0);
          fc.pre(lastName.trim().length > 0);

          const result = await updateProfile(userId, {
            first_name: firstName,
            last_name: lastName,
            middle_initial: middleInitial,
          });

          // Should return an error
          expect(result.error).not.toBeNull();
          expect(result.error?.message.toLowerCase()).toContain('first name');
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 21: Settings validates last name
   * For any profile update with empty last name, the system should reject the update
   * and display a validation error
   */
  it('should reject profile updates with empty or whitespace-only last names', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string(), // userId
        fc.string({ minLength: 1 }), // valid first name
        fc.oneof(
          fc.constant(''),
          fc.constant('   '),
          fc.constant('\t'),
          fc.constant('\n'),
          fc.array(fc.constantFrom(' ', '\t', '\n'), { minLength: 1, maxLength: 10 }).map(arr => arr.join(''))
        ), // empty or whitespace-only last name
        fc.option(fc.string({ minLength: 1, maxLength: 2 }), { nil: undefined }), // optional middle initial
        async (userId, firstName, lastName, middleInitial) => {
          // Skip if userId is empty (not testing that here)
          fc.pre(userId.trim().length > 0);
          fc.pre(firstName.trim().length > 0);

          const result = await updateProfile(userId, {
            first_name: firstName,
            last_name: lastName,
            middle_initial: middleInitial,
          });

          // Should return an error
          expect(result.error).not.toBeNull();
          expect(result.error?.message.toLowerCase()).toContain('last name');
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 22: Settings validates middle initial
   * For any middle initial update, the system should accept 1-2 characters or empty value
   */
  it('should accept valid middle initials (1-2 letters or empty)', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string(), // userId
        fc.string({ minLength: 1 }), // valid first name
        fc.string({ minLength: 1 }), // valid last name
        fc.oneof(
          fc.constant(undefined),
          fc.constant(''),
          fc.constantFrom('A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'),
          fc.array(fc.constantFrom('A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'), { minLength: 2, maxLength: 2 }).map(arr => arr.join(''))
        ), // valid middle initial (empty, 1 char, or 2 chars)
        async (userId, firstName, lastName, middleInitial) => {
          // Skip if userId is empty (not testing that here)
          fc.pre(userId.trim().length > 0);
          fc.pre(firstName.trim().length > 0);
          fc.pre(lastName.trim().length > 0);

          // Mock successful database update
          const mockUpdate = jest.fn().mockReturnThis();
          const mockEq = jest.fn().mockResolvedValue({
            data: null,
            error: null,
          });

          (supabase.from as jest.Mock).mockReturnValue({
            update: mockUpdate,
          });
          mockUpdate.mockReturnValue({
            eq: mockEq,
          });

          const result = await updateProfile(userId, {
            first_name: firstName,
            last_name: lastName,
            middle_initial: middleInitial,
          });

          // Should succeed (no error)
          expect(result.error).toBeNull();
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should reject invalid middle initials (3+ characters or non-alphabetic)', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string(), // userId
        fc.string({ minLength: 1 }), // valid first name
        fc.string({ minLength: 1 }), // valid last name
        fc.oneof(
          fc.string({ minLength: 3 }), // too long
          fc.array(fc.constantFrom('1', '2', '3', '!', '@', '#'), { minLength: 1, maxLength: 2 }).map(arr => arr.join('')) // non-alphabetic
        ), // invalid middle initial
        async (userId, firstName, lastName, middleInitial) => {
          // Skip if userId is empty (not testing that here)
          fc.pre(userId.trim().length > 0);
          fc.pre(firstName.trim().length > 0);
          fc.pre(lastName.trim().length > 0);
          // Skip if middle initial is whitespace-only (treated as empty, which is valid)
          fc.pre(middleInitial.trim().length > 0);

          const result = await updateProfile(userId, {
            first_name: firstName,
            last_name: lastName,
            middle_initial: middleInitial,
          });

          // Should return an error
          expect(result.error).not.toBeNull();
          expect(result.error?.message.toLowerCase()).toContain('middle initial');
        }
      ),
      { numRuns: 100 }
    );
  });
});
