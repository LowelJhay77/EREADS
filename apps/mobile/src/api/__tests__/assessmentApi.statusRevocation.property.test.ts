import * as fc from 'fast-check';
import { deleteAssessmentWithStatusCheck } from '../assessmentApi';
import { revokeCompletedStatus } from '../studentApi';
import { supabase } from '../supabaseClient';

// Mock the dependencies
jest.mock('../supabaseClient', () => ({
  supabase: {
    from: jest.fn(),
  },
}));

jest.mock('../studentApi', () => ({
  revokeCompletedStatus: jest.fn(),
}));

/**
 * Feature: assessment-enhancements, Property 26: Status Revocation on Deletion
 * 
 * For any student with Done status, deleting their last assessment record
 * SHALL remove the Done status and allow new assessments.
 * 
 * Validates: Requirements 18.1, 18.2, 18.3, 18.4
 */
describe('Property 26: Status Revocation on Deletion', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  /**
   * Generator for assessment IDs
   */
  const assessmentIdArbitrary = fc.uuid();

  /**
   * Generator for student IDs
   */
  const studentIdArbitrary = fc.uuid();

  it('should revoke Done status when deleting the last assessment', async () => {
    await fc.assert(
      fc.asyncProperty(
        assessmentIdArbitrary,
        studentIdArbitrary,
        
        async (assessmentId, studentId) => {
          // Mock successful deletion
          const mockUpdate = jest.fn().mockReturnValue({
            eq: jest.fn().mockResolvedValue({
              data: null,
              error: null,
            }),
          });

          // Mock query that returns no remaining assessments
          const mockSelect = jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              eq: jest.fn().mockResolvedValue({
                data: [], // No remaining assessments
                error: null,
              }),
            }),
          });

          (supabase.from as jest.Mock) = jest.fn((table: string) => {
            if (table === 'assessments') {
              return {
                update: mockUpdate,
                select: mockSelect,
              };
            }
            return {};
          });

          // Mock revokeCompletedStatus
          (revokeCompletedStatus as jest.Mock).mockResolvedValue({ error: null });

          // Call deleteAssessmentWithStatusCheck
          const { error } = await deleteAssessmentWithStatusCheck(assessmentId, studentId);

          // Property: Deletion SHALL succeed without error
          expect(error).toBeNull();

          // Property: Assessment SHALL be marked as deleted
          expect(mockUpdate).toHaveBeenCalled();

          // Property: System SHALL check for remaining assessments
          expect(mockSelect).toHaveBeenCalled();

          // Property: Done status SHALL be revoked when no assessments remain
          expect(revokeCompletedStatus).toHaveBeenCalledWith(studentId);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle deletion errors gracefully', async () => {
    await fc.assert(
      fc.asyncProperty(
        assessmentIdArbitrary,
        studentIdArbitrary,
        
        async (assessmentId, studentId) => {
          const mockError = new Error('Database error');

          // Mock failed deletion
          const mockUpdate = jest.fn().mockReturnValue({
            eq: jest.fn().mockResolvedValue({
              data: null,
              error: mockError,
            }),
          });

          (supabase.from as jest.Mock) = jest.fn((table: string) => {
            if (table === 'assessments') {
              return {
                update: mockUpdate,
              };
            }
            return {};
          });

          // Call deleteAssessmentWithStatusCheck
          const { error } = await deleteAssessmentWithStatusCheck(assessmentId, studentId);

          // Property: Error SHALL be returned
          expect(error).not.toBeNull();
          expect(error).toBeInstanceOf(Error);

          // Property: Status revocation SHALL NOT be called on error
          expect(revokeCompletedStatus).not.toHaveBeenCalled();
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle check errors gracefully', async () => {
    await fc.assert(
      fc.asyncProperty(
        assessmentIdArbitrary,
        studentIdArbitrary,
        
        async (assessmentId, studentId) => {
          const mockError = new Error('Query error');

          // Mock successful deletion
          const mockUpdate = jest.fn().mockReturnValue({
            eq: jest.fn().mockResolvedValue({
              data: null,
              error: null,
            }),
          });

          // Mock failed check query
          const mockSelect = jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              eq: jest.fn().mockResolvedValue({
                data: null,
                error: mockError,
              }),
            }),
          });

          (supabase.from as jest.Mock) = jest.fn((table: string) => {
            if (table === 'assessments') {
              return {
                update: mockUpdate,
                select: mockSelect,
              };
            }
            return {};
          });

          // Call deleteAssessmentWithStatusCheck
          const { error } = await deleteAssessmentWithStatusCheck(assessmentId, studentId);

          // Property: Error SHALL be returned
          expect(error).not.toBeNull();
          expect(error).toBeInstanceOf(Error);

          // Property: Status revocation SHALL NOT be called on check error
          expect(revokeCompletedStatus).not.toHaveBeenCalled();
        }
      ),
      { numRuns: 100 }
    );
  });
});

/**
 * Feature: assessment-enhancements, Property 27: Status Retention with Multiple Assessments
 * 
 * For any student with multiple assessment records, deleting one record
 * SHALL maintain the Done status as long as other records exist.
 * 
 * Validates: Requirements 18.5
 */
describe('Property 27: Status Retention with Multiple Assessments', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  /**
   * Generator for assessment IDs
   */
  const assessmentIdArbitrary = fc.uuid();

  /**
   * Generator for student IDs
   */
  const studentIdArbitrary = fc.uuid();

  /**
   * Generator for remaining assessment count (at least 1)
   */
  const remainingCountArbitrary = fc.integer({ min: 1, max: 10 });

  it('should maintain Done status when other assessments exist', async () => {
    await fc.assert(
      fc.asyncProperty(
        assessmentIdArbitrary,
        studentIdArbitrary,
        remainingCountArbitrary,
        
        async (assessmentId, studentId, remainingCount) => {
          // Mock successful deletion
          const mockUpdate = jest.fn().mockReturnValue({
            eq: jest.fn().mockResolvedValue({
              data: null,
              error: null,
            }),
          });

          // Mock query that returns remaining assessments
          const remainingAssessments = Array.from({ length: remainingCount }, (_, i) => ({
            id: `assessment-${i}`,
          }));

          const mockSelect = jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              eq: jest.fn().mockResolvedValue({
                data: remainingAssessments,
                error: null,
              }),
            }),
          });

          (supabase.from as jest.Mock) = jest.fn((table: string) => {
            if (table === 'assessments') {
              return {
                update: mockUpdate,
                select: mockSelect,
              };
            }
            return {};
          });

          // Mock revokeCompletedStatus
          (revokeCompletedStatus as jest.Mock).mockResolvedValue({ error: null });

          // Call deleteAssessmentWithStatusCheck
          const { error } = await deleteAssessmentWithStatusCheck(assessmentId, studentId);

          // Property: Deletion SHALL succeed without error
          expect(error).toBeNull();

          // Property: Assessment SHALL be marked as deleted
          expect(mockUpdate).toHaveBeenCalled();

          // Property: System SHALL check for remaining assessments
          expect(mockSelect).toHaveBeenCalled();

          // Property: Done status SHALL NOT be revoked when other assessments exist
          expect(revokeCompletedStatus).not.toHaveBeenCalled();
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle null remaining assessments as empty', async () => {
    await fc.assert(
      fc.asyncProperty(
        assessmentIdArbitrary,
        studentIdArbitrary,
        
        async (assessmentId, studentId) => {
          // Mock successful deletion
          const mockUpdate = jest.fn().mockReturnValue({
            eq: jest.fn().mockResolvedValue({
              data: null,
              error: null,
            }),
          });

          // Mock query that returns null (treated as no remaining assessments)
          const mockSelect = jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              eq: jest.fn().mockResolvedValue({
                data: null,
                error: null,
              }),
            }),
          });

          (supabase.from as jest.Mock) = jest.fn((table: string) => {
            if (table === 'assessments') {
              return {
                update: mockUpdate,
                select: mockSelect,
              };
            }
            return {};
          });

          // Mock revokeCompletedStatus
          (revokeCompletedStatus as jest.Mock).mockResolvedValue({ error: null });

          // Call deleteAssessmentWithStatusCheck
          const { error } = await deleteAssessmentWithStatusCheck(assessmentId, studentId);

          // Property: Deletion SHALL succeed without error
          expect(error).toBeNull();

          // Property: Done status SHALL be revoked when data is null
          expect(revokeCompletedStatus).toHaveBeenCalledWith(studentId);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should correctly distinguish between zero and multiple remaining assessments', async () => {
    await fc.assert(
      fc.asyncProperty(
        assessmentIdArbitrary,
        studentIdArbitrary,
        fc.integer({ min: 0, max: 5 }),
        
        async (assessmentId, studentId, remainingCount) => {
          // Clear mocks before each property test iteration
          jest.clearAllMocks();

          // Mock successful deletion
          const mockUpdate = jest.fn().mockReturnValue({
            eq: jest.fn().mockResolvedValue({
              data: null,
              error: null,
            }),
          });

          // Mock query that returns the specified number of remaining assessments
          const remainingAssessments = Array.from({ length: remainingCount }, (_, i) => ({
            id: `assessment-${i}`,
          }));

          const mockSelect = jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              eq: jest.fn().mockResolvedValue({
                data: remainingAssessments,
                error: null,
              }),
            }),
          });

          (supabase.from as jest.Mock) = jest.fn((table: string) => {
            if (table === 'assessments') {
              return {
                update: mockUpdate,
                select: mockSelect,
              };
            }
            return {};
          });

          // Mock revokeCompletedStatus
          (revokeCompletedStatus as jest.Mock).mockResolvedValue({ error: null });

          // Call deleteAssessmentWithStatusCheck
          const { error } = await deleteAssessmentWithStatusCheck(assessmentId, studentId);

          // Property: Deletion SHALL succeed without error
          expect(error).toBeNull();

          // Property: Status revocation SHALL depend on remaining count
          if (remainingCount === 0) {
            expect(revokeCompletedStatus).toHaveBeenCalledWith(studentId);
          } else {
            expect(revokeCompletedStatus).not.toHaveBeenCalled();
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});
