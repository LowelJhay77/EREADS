/**
 * Property-based tests for profile update persistence in settingsApi
 * **Feature: auth-profile-refactor, Property 23: Profile updates persist with confirmation**
 * **Validates: Requirements 7.5, 7.6**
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

describe('Settings API - Profile Update Persistence (Property-Based)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  /**
   * Property 23: Profile updates persist with confirmation
   * For any valid profile update, the system should persist changes to the profiles table
   * and display a success confirmation (no error)
   */
  it('should persist valid profile updates and return no error', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 1 }), // userId
        fc.string({ minLength: 1 }).filter(s => s.trim().length > 0), // valid first name
        fc.string({ minLength: 1 }).filter(s => s.trim().length > 0), // valid last name
        fc.option(
          fc.oneof(
            fc.constant(''),
            fc.constantFrom('A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'),
            fc.array(fc.constantFrom('A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'), { minLength: 2, maxLength: 2 }).map(arr => arr.join(''))
          ),
          { nil: undefined }
        ), // optional valid middle initial
        async (userId, firstName, lastName, middleInitial) => {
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

          // Verify database was called with correct parameters
          expect(supabase.from).toHaveBeenCalledWith('profiles');
          expect(mockUpdate).toHaveBeenCalledWith({
            first_name: firstName,
            last_name: lastName,
            middle_initial: middleInitial,
          });
          expect(mockEq).toHaveBeenCalledWith('id', userId);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle database errors gracefully', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 1 }), // userId
        fc.string({ minLength: 1 }).filter(s => s.trim().length > 0), // valid first name
        fc.string({ minLength: 1 }).filter(s => s.trim().length > 0), // valid last name
        fc.option(fc.constantFrom('A', 'B', 'AB'), { nil: undefined }), // optional valid middle initial
        async (userId, firstName, lastName, middleInitial) => {
          // Mock database error
          const mockError = new Error('Database connection failed');
          const mockUpdate = jest.fn().mockReturnThis();
          const mockEq = jest.fn().mockResolvedValue({
            data: null,
            error: mockError,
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

          // Should return the database error
          expect(result.error).not.toBeNull();
          expect(result.error).toBe(mockError);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should support updating school_name along with name fields', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 1 }), // userId
        fc.string({ minLength: 1 }).filter(s => s.trim().length > 0), // valid first name
        fc.string({ minLength: 1 }).filter(s => s.trim().length > 0), // valid last name
        fc.option(fc.constantFrom('A', 'B', 'AB'), { nil: undefined }), // optional valid middle initial
        fc.string({ minLength: 1 }), // school name
        async (userId, firstName, lastName, middleInitial, schoolName) => {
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
            school_name: schoolName,
          });

          // Should succeed (no error)
          expect(result.error).toBeNull();

          // Verify database was called with all fields
          expect(mockUpdate).toHaveBeenCalledWith({
            first_name: firstName,
            last_name: lastName,
            middle_initial: middleInitial,
            school_name: schoolName,
          });
        }
      ),
      { numRuns: 100 }
    );
  });
});
