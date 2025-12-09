import * as fc from 'fast-check';
import { signUp, getUserProfile } from '../authApi';
import { supabase } from '../supabaseClient';

// Mock the supabase client
jest.mock('../supabaseClient', () => ({
  supabase: {
    auth: {
      signUp: jest.fn(),
    },
    from: jest.fn(),
  },
}));

/**
 * Feature: auth-profile-refactor, Property 26, 27: Profile creation stores structured names and passcode
 * 
 * For any new user profile created with firstName, lastName, middleInitial, and passcode,
 * the system should store these values as separate columns (first_name, last_name, middle_initial, passcode)
 * in the user metadata, which will be used by the database trigger to populate the profiles table.
 * 
 * Validates: Requirements 9.1, 9.2
 */
describe('Property 26, 27: Profile creation stores structured names and passcode', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should store structured names and passcode in user metadata', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate random email
        fc.emailAddress(),
        // Generate random password (8+ chars for valid password)
        fc.string({ minLength: 8, maxLength: 20 }),
        // Generate random first name (alphanumeric only)
        fc.stringMatching(/^[A-Za-z]{1,50}$/),
        // Generate random last name (alphanumeric only)
        fc.stringMatching(/^[A-Za-z]{1,50}$/),
        // Generate random middle initial (0-2 chars, alphanumeric)
        fc.oneof(
          fc.constant(''),
          fc.stringMatching(/^[A-Za-z]$/),
          fc.stringMatching(/^[A-Za-z]{2}$/)
        ),
        // Generate random 4-digit passcode
        fc.integer({ min: 1000, max: 9999 }).map(n => n.toString()),
        async (email, password, firstName, lastName, middleInitial, passcode) => {
          // Clear mocks before each property test run
          jest.clearAllMocks();
          
          // Mock successful sign up
          const mockUserId = 'test-user-id';
          (supabase.auth.signUp as jest.Mock).mockResolvedValue({
            data: {
              user: {
                id: mockUserId,
                email,
              },
              session: null,
            },
            error: null,
          });

          // Call signUp with structured names
          const result = await signUp(
            email,
            password,
            firstName,
            lastName,
            middleInitial,
            passcode
          );

          // Property: signUp should succeed
          expect(result.error).toBeNull();
          expect(result.data).toBeDefined();

          // Property: Metadata should contain structured name fields
          expect(supabase.auth.signUp).toHaveBeenCalledWith(
            expect.objectContaining({
              email,
              password,
              options: expect.objectContaining({
                data: expect.objectContaining({
                  first_name: firstName,
                  last_name: lastName,
                  middle_initial: middleInitial || null,
                  passcode: passcode,
                  role: 'teacher',
                }),
              }),
            })
          );

          // Verify the metadata also includes constructed full_name for backward compatibility
          const callArgs = (supabase.auth.signUp as jest.Mock).mock.calls[0][0];
          const metadata = callArgs.options.data;
          
          if (middleInitial) {
            expect(metadata.full_name).toBe(`${firstName} ${middleInitial}. ${lastName}`);
            expect(metadata.name).toBe(`${firstName} ${middleInitial}. ${lastName}`);
          } else {
            expect(metadata.full_name).toBe(`${firstName} ${lastName}`);
            expect(metadata.name).toBe(`${firstName} ${lastName}`);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle empty middle initial correctly', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        fc.string({ minLength: 8, maxLength: 20 }),
        fc.stringMatching(/^[A-Za-z]{1,50}$/),
        fc.stringMatching(/^[A-Za-z]{1,50}$/),
        fc.integer({ min: 1000, max: 9999 }).map(n => n.toString()),
        async (email, password, firstName, lastName, passcode) => {
          // Clear mocks before each property test run
          jest.clearAllMocks();
          
          const mockUserId = 'test-user-id';
          (supabase.auth.signUp as jest.Mock).mockResolvedValue({
            data: {
              user: { id: mockUserId, email },
              session: null,
            },
            error: null,
          });

          // Call signUp with empty middle initial
          await signUp(email, password, firstName, lastName, '', passcode);

          // Property: Empty middle initial should be stored as null
          const callArgs = (supabase.auth.signUp as jest.Mock).mock.calls[0][0];
          expect(callArgs.options.data.middle_initial).toBeNull();
          
          // Property: Full name should not include middle initial
          expect(callArgs.options.data.full_name).toBe(`${firstName} ${lastName}`);
        }
      ),
      { numRuns: 100 }
    );
  });
});


/**
 * Feature: auth-profile-refactor, Property 9: School name persists correctly
 * 
 * For any account creation, the system should save "Pasonanca Elementary School" 
 * to the school_name field in the user metadata, which will be used by the database 
 * trigger to populate the profiles table.
 * 
 * Validates: Requirements 3.3, 9.3
 */
describe('Property 9: School name persists correctly', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should always set school_name to "Pasonanca Elementary School"', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        fc.string({ minLength: 8, maxLength: 20 }),
        fc.stringMatching(/^[A-Za-z]{1,50}$/),
        fc.stringMatching(/^[A-Za-z]{1,50}$/),
        fc.oneof(fc.constant(''), fc.stringMatching(/^[A-Za-z]{1,2}$/)),
        fc.integer({ min: 1000, max: 9999 }).map(n => n.toString()),
        async (email, password, firstName, lastName, middleInitial, passcode) => {
          // Clear mocks before each property test run
          jest.clearAllMocks();
          
          const mockUserId = 'test-user-id';
          (supabase.auth.signUp as jest.Mock).mockResolvedValue({
            data: {
              user: { id: mockUserId, email },
              session: null,
            },
            error: null,
          });

          // Call signUp without providing schoolName (should default)
          await signUp(email, password, firstName, lastName, middleInitial, passcode);

          // Property: school_name should always be "Pasonanca Elementary School"
          const callArgs = (supabase.auth.signUp as jest.Mock).mock.calls[0][0];
          expect(callArgs.options.data.school_name).toBe('Pasonanca Elementary School');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should use provided school name if explicitly passed', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        fc.string({ minLength: 8, maxLength: 20 }),
        fc.stringMatching(/^[A-Za-z]{1,50}$/),
        fc.stringMatching(/^[A-Za-z]{1,50}$/),
        fc.oneof(fc.constant(''), fc.stringMatching(/^[A-Za-z]{1,2}$/)),
        fc.integer({ min: 1000, max: 9999 }).map(n => n.toString()),
        fc.stringMatching(/^[A-Za-z\s]{5,100}$/),
        async (email, password, firstName, lastName, middleInitial, passcode, customSchool) => {
          // Clear mocks before each property test run
          jest.clearAllMocks();
          
          const mockUserId = 'test-user-id';
          (supabase.auth.signUp as jest.Mock).mockResolvedValue({
            data: {
              user: { id: mockUserId, email },
              session: null,
            },
            error: null,
          });

          // Call signUp with custom school name
          await signUp(email, password, firstName, lastName, middleInitial, passcode, customSchool);

          // Property: school_name should use the provided value
          const callArgs = (supabase.auth.signUp as jest.Mock).mock.calls[0][0];
          expect(callArgs.options.data.school_name).toBe(customSchool);
        }
      ),
      { numRuns: 100 }
    );
  });
});


/**
 * Feature: auth-profile-refactor, Property 28: Profile queries return structured names
 * 
 * For any profile query, the system should retrieve first_name, last_name, and middle_initial 
 * as separate fields and construct the display name appropriately.
 * 
 * Validates: Requirements 9.5
 */
describe('Property 28: Profile queries return structured names', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should retrieve and return structured name fields', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(),
        fc.emailAddress(),
        fc.constantFrom('admin', 'teacher'),
        fc.stringMatching(/^[A-Za-z]{1,50}$/),
        fc.stringMatching(/^[A-Za-z]{1,50}$/),
        fc.oneof(fc.constant(''), fc.stringMatching(/^[A-Za-z]{1,2}$/)),
        fc.integer({ min: 1000, max: 9999 }).map(n => n.toString()),
        async (userId, email, role, firstName, lastName, middleInitial, passcode) => {
          // Clear mocks before each property test run
          jest.clearAllMocks();
          // Mock the database query
          const mockSelect = jest.fn().mockReturnThis();
          const mockEq = jest.fn().mockReturnThis();
          const mockSingle = jest.fn().mockResolvedValue({
            data: {
              id: userId,
              email,
              role,
              first_name: firstName,
              last_name: lastName,
              middle_initial: middleInitial || null,
              passcode,
              school_name: 'Pasonanca Elementary School',
              profile_picture_url: null,
              full_name: null,
            },
            error: null,
          });

          (supabase.from as jest.Mock).mockReturnValue({
            select: mockSelect,
          });

          mockSelect.mockReturnValue({
            eq: mockEq,
          });

          mockEq.mockReturnValue({
            single: mockSingle,
          });

          // Call getUserProfile
          const result = await getUserProfile(userId);

          // Property: Query should request all structured name fields
          expect(supabase.from).toHaveBeenCalledWith('profiles');
          expect(mockSelect).toHaveBeenCalledWith(
            'id, email, role, first_name, last_name, middle_initial, passcode, full_name, school_name, profile_picture_url'
          );

          // Property: Result should contain structured name fields
          expect(result.error).toBeNull();
          expect(result.profile).toBeDefined();
          expect(result.profile?.first_name).toBe(firstName);
          expect(result.profile?.last_name).toBe(lastName);
          expect(result.profile?.middle_initial).toBe(middleInitial || null);
          expect(result.profile?.passcode).toBe(passcode);

          // Property: Name should be constructed from structured fields
          const expectedName = middleInitial
            ? `${firstName} ${middleInitial}. ${lastName}`
            : `${firstName} ${lastName}`;
          expect(result.profile?.name).toBe(expectedName);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should fallback to full_name when structured fields are missing', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(),
        fc.emailAddress(),
        fc.constantFrom('admin', 'teacher'),
        fc.stringMatching(/^[A-Za-z\s]{1,100}$/),
        async (userId, email, role, fullName) => {
          // Clear mocks before each property test run
          jest.clearAllMocks();
          // Mock the database query with only full_name (legacy data)
          const mockSelect = jest.fn().mockReturnThis();
          const mockEq = jest.fn().mockReturnThis();
          const mockSingle = jest.fn().mockResolvedValue({
            data: {
              id: userId,
              email,
              role,
              first_name: null,
              last_name: null,
              middle_initial: null,
              passcode: null,
              school_name: 'Pasonanca Elementary School',
              profile_picture_url: null,
              full_name: fullName,
            },
            error: null,
          });

          (supabase.from as jest.Mock).mockReturnValue({
            select: mockSelect,
          });

          mockSelect.mockReturnValue({
            eq: mockEq,
          });

          mockEq.mockReturnValue({
            single: mockSingle,
          });

          // Call getUserProfile
          const result = await getUserProfile(userId);

          // Property: Should fallback to full_name for backward compatibility
          expect(result.error).toBeNull();
          expect(result.profile).toBeDefined();
          expect(result.profile?.name).toBe(fullName);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should fallback to email when no name fields are available', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(),
        fc.emailAddress(),
        fc.constantFrom('admin', 'teacher'),
        async (userId, email, role) => {
          // Clear mocks before each property test run
          jest.clearAllMocks();
          // Mock the database query with no name fields
          const mockSelect = jest.fn().mockReturnThis();
          const mockEq = jest.fn().mockReturnThis();
          const mockSingle = jest.fn().mockResolvedValue({
            data: {
              id: userId,
              email,
              role,
              first_name: null,
              last_name: null,
              middle_initial: null,
              passcode: null,
              school_name: 'Pasonanca Elementary School',
              profile_picture_url: null,
              full_name: null,
            },
            error: null,
          });

          (supabase.from as jest.Mock).mockReturnValue({
            select: mockSelect,
          });

          mockSelect.mockReturnValue({
            eq: mockEq,
          });

          mockEq.mockReturnValue({
            single: mockSingle,
          });

          // Call getUserProfile
          const result = await getUserProfile(userId);

          // Property: Should fallback to email username
          expect(result.error).toBeNull();
          expect(result.profile).toBeDefined();
          const expectedName = email.split('@')[0];
          expect(result.profile?.name).toBe(expectedName);
        }
      ),
      { numRuns: 100 }
    );
  });
});
