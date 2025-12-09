import * as fc from 'fast-check';
import { restoreAssessment } from '../assessmentApi';
import { supabase } from '../supabaseClient';

// Mock the dependencies
jest.mock('../supabaseClient', () => ({
  supabase: {
    from: jest.fn(),
  },
}));

/**
 * Feature: assessment-critical-fixes, Property 15: Restore operation integrity
 * 
 * For any restore operation from trash, the record should return to active status 
 * (is_deleted = false) with all associated data intact.
 * 
 * Validates: Requirements 4.4, 5.4
 */
describe('Property 15: Restore operation integrity', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  /**
   * Generator for assessment IDs
   */
  const assessmentIdArbitrary = fc.uuid();

  /**
   * Generator for assessment data that should remain intact
   */
  const assessmentDataArbitrary = fc.record({
    id: fc.uuid(),
    student_id: fc.uuid(),
    story_id: fc.uuid(),
    language: fc.constantFrom('English', 'Filipino'),
    accuracy: fc.float({ min: 0, max: 100 }),
    wpm: fc.integer({ min: 0, max: 300 }),
    word_analysis: fc.record({
      total_words: fc.integer({ min: 1, max: 100 }),
      correct_words: fc.integer({ min: 0, max: 100 }),
      incorrect_words: fc.integer({ min: 0, max: 100 }),
      skipped_words: fc.integer({ min: 0, max: 100 }),
    }),
    transcribed_text: fc.option(fc.string(), { nil: null }),
    manually_edited: fc.boolean(),
    created_at: fc.date().map(d => d.toISOString()),
    is_deleted: fc.constant(true), // Should be deleted before restore
    deleted_at: fc.date().map(d => d.toISOString()),
    deleted_by: fc.option(fc.uuid(), { nil: null }),
  });

  it('should restore assessment to active status with all data intact', async () => {
    await fc.assert(
      fc.asyncProperty(
        assessmentIdArbitrary,
        assessmentDataArbitrary,
        
        async (assessmentId, originalData) => {
          // Mock successful restore operation
          const mockUpdate = jest.fn().mockReturnValue({
            eq: jest.fn().mockResolvedValue({
              data: null,
              error: null,
            }),
          });

          // Mock query to verify the restored state
          const restoredData = {
            ...originalData,
            is_deleted: false,
            deleted_at: null,
            deleted_by: null,
          };

          const mockSelect = jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              single: jest.fn().mockResolvedValue({
                data: restoredData,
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

          // Call restoreAssessment
          const { error } = await restoreAssessment(assessmentId);

          // Property: Restore operation SHALL succeed without error
          expect(error).toBeNull();

          // Property: Assessment SHALL be marked as not deleted (is_deleted = false)
          expect(mockUpdate).toHaveBeenCalledWith({
            is_deleted: false,
            deleted_at: null,
            deleted_by: null,
          });

          // Property: Update operation SHALL target the correct assessment
          const updateCall = mockUpdate.mock.calls[0];
          expect(updateCall).toBeDefined();
          
          const eqCall = mockUpdate().eq;
          expect(eqCall).toHaveBeenCalledWith('id', assessmentId);

          // Property: All original assessment data SHALL remain intact
          // (Only deletion-related fields should change)
          const expectedUpdate = {
            is_deleted: false,
            deleted_at: null,
            deleted_by: null,
          };
          expect(mockUpdate).toHaveBeenCalledWith(expectedUpdate);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle restore errors gracefully', async () => {
    await fc.assert(
      fc.asyncProperty(
        assessmentIdArbitrary,
        
        async (assessmentId) => {
          const mockError = new Error('Database connection failed');

          // Mock failed restore operation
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

          // Call restoreAssessment
          const { error } = await restoreAssessment(assessmentId);

          // Property: Error SHALL be returned when database operation fails
          expect(error).not.toBeNull();
          expect(error).toBeInstanceOf(Error);
          expect(error?.message).toBe('Database connection failed');

          // Property: Update operation SHALL still be attempted
          expect(mockUpdate).toHaveBeenCalled();
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle non-existent assessment IDs gracefully', async () => {
    await fc.assert(
      fc.asyncProperty(
        assessmentIdArbitrary,
        
        async (assessmentId) => {
          // Mock update operation that affects no rows (assessment not found)
          const mockUpdate = jest.fn().mockReturnValue({
            eq: jest.fn().mockResolvedValue({
              data: null,
              error: null,
              count: 0, // No rows affected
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

          // Call restoreAssessment
          const { error } = await restoreAssessment(assessmentId);

          // Property: Operation SHALL succeed even if assessment doesn't exist
          // (This is idempotent behavior - restoring a non-existent item is not an error)
          expect(error).toBeNull();

          // Property: Update operation SHALL be attempted with correct parameters
          expect(mockUpdate).toHaveBeenCalledWith({
            is_deleted: false,
            deleted_at: null,
            deleted_by: null,
          });
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should only modify deletion-related fields during restore', async () => {
    await fc.assert(
      fc.asyncProperty(
        assessmentIdArbitrary,
        
        async (assessmentId) => {
          // Mock successful restore operation
          const mockUpdate = jest.fn().mockReturnValue({
            eq: jest.fn().mockResolvedValue({
              data: null,
              error: null,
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

          // Call restoreAssessment
          const { error } = await restoreAssessment(assessmentId);

          // Property: Restore SHALL succeed
          expect(error).toBeNull();

          // Property: Only deletion-related fields SHALL be modified
          const updateCall = mockUpdate.mock.calls[0];
          expect(updateCall).toBeDefined();
          
          const updateData = updateCall[0];
          const expectedFields = ['is_deleted', 'deleted_at', 'deleted_by'];
          const actualFields = Object.keys(updateData);
          
          // Property: Update SHALL contain exactly the deletion-related fields
          expect(actualFields.sort()).toEqual(expectedFields.sort());
          
          // Property: Deletion fields SHALL have correct restore values
          expect(updateData.is_deleted).toBe(false);
          expect(updateData.deleted_at).toBeNull();
          expect(updateData.deleted_by).toBeNull();
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle concurrent restore operations safely', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.uuid(), { minLength: 1, maxLength: 5 }),
        
        async (assessmentIds) => {
          // Mock successful restore operations for all assessments
          const mockUpdate = jest.fn().mockReturnValue({
            eq: jest.fn().mockResolvedValue({
              data: null,
              error: null,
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

          // Call restoreAssessment for all IDs concurrently
          const restorePromises = assessmentIds.map(id => restoreAssessment(id));
          const results = await Promise.all(restorePromises);

          // Property: All restore operations SHALL succeed
          results.forEach(result => {
            expect(result.error).toBeNull();
          });

          // Property: Each assessment SHALL be restored independently
          expect(mockUpdate).toHaveBeenCalledTimes(assessmentIds.length);

          // Property: Each restore SHALL use correct parameters
          for (let i = 0; i < assessmentIds.length; i++) {
            const updateCall = mockUpdate.mock.calls[i];
            expect(updateCall[0]).toEqual({
              is_deleted: false,
              deleted_at: null,
              deleted_by: null,
            });
          }
        }
      ),
      { numRuns: 50 } // Reduced runs for concurrent operations
    );
  });
});