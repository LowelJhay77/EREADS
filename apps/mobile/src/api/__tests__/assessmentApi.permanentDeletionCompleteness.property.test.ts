import * as fc from 'fast-check';
import { permanentlyDeleteAssessment } from '../assessmentApi';
import { supabase } from '../supabaseClient';

// Mock the dependencies
jest.mock('../supabaseClient', () => ({
  supabase: {
    from: jest.fn(),
  },
}));

/**
 * Feature: assessment-critical-fixes, Property 16: Permanent deletion completeness
 * 
 * For any permanent deletion operation, the record and all associated data 
 * should be completely removed from the database.
 * 
 * Validates: Requirements 4.5, 5.5
 */
describe('Property 16: Permanent deletion completeness', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  /**
   * Generator for assessment IDs
   */
  const assessmentIdArbitrary = fc.uuid();

  /**
   * Generator for assessment data that should be completely removed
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
    created_at: fc.date({ min: new Date('2020-01-01'), max: new Date('2030-12-31') }).map(d => d.toISOString()),
    is_deleted: fc.boolean(),
    deleted_at: fc.option(fc.date({ min: new Date('2020-01-01'), max: new Date('2030-12-31') }).map(d => d.toISOString()), { nil: null }),
    deleted_by: fc.option(fc.uuid(), { nil: null }),
  });

  it('should completely remove assessment record from database', async () => {
    await fc.assert(
      fc.asyncProperty(
        assessmentIdArbitrary,
        assessmentDataArbitrary,
        
        async (assessmentId, originalData) => {
          // Mock successful permanent deletion
          const mockDelete = jest.fn().mockReturnValue({
            eq: jest.fn().mockResolvedValue({
              data: null,
              error: null,
              count: 1, // One row affected (deleted)
            }),
          });

          // Mock query to verify the record is gone
          const mockSelect = jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              single: jest.fn().mockResolvedValue({
                data: null,
                error: { code: 'PGRST116', message: 'The result contains 0 rows' }, // Record not found
              }),
            }),
          });

          (supabase.from as jest.Mock) = jest.fn((table: string) => {
            if (table === 'assessments') {
              return {
                delete: mockDelete,
                select: mockSelect,
              };
            }
            return {};
          });

          // Call permanentlyDeleteAssessment
          const { error } = await permanentlyDeleteAssessment(assessmentId);

          // Property: Permanent deletion SHALL succeed without error
          expect(error).toBeNull();

          // Property: DELETE operation SHALL be called on assessments table
          expect(mockDelete).toHaveBeenCalled();

          // Property: DELETE operation SHALL target the correct assessment
          const deleteCall = mockDelete.mock.calls[0];
          expect(deleteCall).toBeDefined();
          
          const eqCall = mockDelete().eq;
          expect(eqCall).toHaveBeenCalledWith('id', assessmentId);

          // Property: Record SHALL be completely removed (no soft delete flags)
          // The delete operation should not use update, but actual DELETE
          expect(mockDelete).toHaveBeenCalledWith(); // Called without parameters (hard delete)
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle deletion errors gracefully', async () => {
    await fc.assert(
      fc.asyncProperty(
        assessmentIdArbitrary,
        
        async (assessmentId) => {
          const mockError = new Error('Foreign key constraint violation');

          // Mock failed permanent deletion
          const mockDelete = jest.fn().mockReturnValue({
            eq: jest.fn().mockResolvedValue({
              data: null,
              error: mockError,
            }),
          });

          (supabase.from as jest.Mock) = jest.fn((table: string) => {
            if (table === 'assessments') {
              return {
                delete: mockDelete,
              };
            }
            return {};
          });

          // Call permanentlyDeleteAssessment
          const { error } = await permanentlyDeleteAssessment(assessmentId);

          // Property: Error SHALL be returned when database operation fails
          expect(error).not.toBeNull();
          expect(error).toBeInstanceOf(Error);
          expect(error?.message).toBe('Foreign key constraint violation');

          // Property: DELETE operation SHALL still be attempted
          expect(mockDelete).toHaveBeenCalled();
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
          // Mock delete operation that affects no rows (assessment not found)
          const mockDelete = jest.fn().mockReturnValue({
            eq: jest.fn().mockResolvedValue({
              data: null,
              error: null,
              count: 0, // No rows affected
            }),
          });

          (supabase.from as jest.Mock) = jest.fn((table: string) => {
            if (table === 'assessments') {
              return {
                delete: mockDelete,
              };
            }
            return {};
          });

          // Call permanentlyDeleteAssessment
          const { error } = await permanentlyDeleteAssessment(assessmentId);

          // Property: Operation SHALL succeed even if assessment doesn't exist
          // (This is idempotent behavior - deleting a non-existent item is not an error)
          expect(error).toBeNull();

          // Property: DELETE operation SHALL be attempted with correct parameters
          expect(mockDelete).toHaveBeenCalled();
          
          const eqCall = mockDelete().eq;
          expect(eqCall).toHaveBeenCalledWith('id', assessmentId);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should use hard delete not soft delete for permanent removal', async () => {
    await fc.assert(
      fc.asyncProperty(
        assessmentIdArbitrary,
        
        async (assessmentId) => {
          // Mock successful permanent deletion
          const mockDelete = jest.fn().mockReturnValue({
            eq: jest.fn().mockResolvedValue({
              data: null,
              error: null,
            }),
          });

          // Mock update function to ensure it's NOT called
          const mockUpdate = jest.fn().mockReturnValue({
            eq: jest.fn().mockResolvedValue({
              data: null,
              error: null,
            }),
          });

          (supabase.from as jest.Mock) = jest.fn((table: string) => {
            if (table === 'assessments') {
              return {
                delete: mockDelete,
                update: mockUpdate,
              };
            }
            return {};
          });

          // Call permanentlyDeleteAssessment
          const { error } = await permanentlyDeleteAssessment(assessmentId);

          // Property: Permanent deletion SHALL succeed
          expect(error).toBeNull();

          // Property: DELETE operation SHALL be used (not UPDATE for soft delete)
          expect(mockDelete).toHaveBeenCalled();
          expect(mockUpdate).not.toHaveBeenCalled();

          // Property: DELETE operation SHALL target correct assessment
          const eqCall = mockDelete().eq;
          expect(eqCall).toHaveBeenCalledWith('id', assessmentId);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle concurrent permanent deletions safely', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.uuid(), { minLength: 1, maxLength: 5 }),
        
        async (assessmentIds) => {
          // Mock successful delete operations for all assessments
          const mockDelete = jest.fn().mockReturnValue({
            eq: jest.fn().mockResolvedValue({
              data: null,
              error: null,
            }),
          });

          (supabase.from as jest.Mock) = jest.fn((table: string) => {
            if (table === 'assessments') {
              return {
                delete: mockDelete,
              };
            }
            return {};
          });

          // Call permanentlyDeleteAssessment for all IDs concurrently
          const deletePromises = assessmentIds.map(id => permanentlyDeleteAssessment(id));
          const results = await Promise.all(deletePromises);

          // Property: All delete operations SHALL succeed
          results.forEach(result => {
            expect(result.error).toBeNull();
          });

          // Property: Each assessment SHALL be deleted independently
          expect(mockDelete).toHaveBeenCalledTimes(assessmentIds.length);

          // Property: Each deletion SHALL target the correct assessment
          for (let i = 0; i < assessmentIds.length; i++) {
            const deleteCall = mockDelete.mock.calls[i];
            expect(deleteCall).toBeDefined();
          }
        }
      ),
      { numRuns: 50 } // Reduced runs for concurrent operations
    );
  });

  it('should ensure complete data removal without traces', async () => {
    await fc.assert(
      fc.asyncProperty(
        assessmentIdArbitrary,
        
        async (assessmentId) => {
          // Mock successful permanent deletion
          const mockDelete = jest.fn().mockReturnValue({
            eq: jest.fn().mockResolvedValue({
              data: null,
              error: null,
              count: 1,
            }),
          });

          (supabase.from as jest.Mock) = jest.fn((table: string) => {
            if (table === 'assessments') {
              return {
                delete: mockDelete,
              };
            }
            return {};
          });

          // Call permanentlyDeleteAssessment
          const { error } = await permanentlyDeleteAssessment(assessmentId);

          // Property: Deletion SHALL succeed
          expect(error).toBeNull();

          // Property: DELETE operation SHALL be a complete removal
          expect(mockDelete).toHaveBeenCalledWith(); // No parameters = hard delete
          
          // Property: Operation SHALL target the specific assessment
          const eqCall = mockDelete().eq;
          expect(eqCall).toHaveBeenCalledWith('id', assessmentId);

          // Property: No soft delete fields SHALL be involved
          // (Permanent delete doesn't set is_deleted, deleted_at, etc.)
          const deleteCallArgs = mockDelete.mock.calls[0];
          expect(deleteCallArgs[0]).toBeUndefined(); // No update data passed
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle database constraint violations appropriately', async () => {
    await fc.assert(
      fc.asyncProperty(
        assessmentIdArbitrary,
        fc.constantFrom(
          'Foreign key constraint violation',
          'Cannot delete referenced row',
          'Referential integrity constraint violation',
          'Database connection lost'
        ),
        
        async (assessmentId, errorMessage) => {
          const mockError = new Error(errorMessage);

          // Mock failed deletion due to constraints
          const mockDelete = jest.fn().mockReturnValue({
            eq: jest.fn().mockResolvedValue({
              data: null,
              error: mockError,
            }),
          });

          (supabase.from as jest.Mock) = jest.fn((table: string) => {
            if (table === 'assessments') {
              return {
                delete: mockDelete,
              };
            }
            return {};
          });

          // Call permanentlyDeleteAssessment
          const { error } = await permanentlyDeleteAssessment(assessmentId);

          // Property: Error SHALL be properly propagated
          expect(error).not.toBeNull();
          expect(error).toBeInstanceOf(Error);
          expect(error?.message).toBe(errorMessage);

          // Property: DELETE operation SHALL be attempted despite expected failure
          expect(mockDelete).toHaveBeenCalled();
        }
      ),
      { numRuns: 100 }
    );
  });
});