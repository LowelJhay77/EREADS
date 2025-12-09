import * as fc from 'fast-check';
import { updateAssessment, getAssessmentById } from '../assessmentApi';
import { WordStatus, WordDetail, WordAnalysis } from '../../types/assessment';
import { supabase } from '../supabaseClient';

/**
 * Feature: assessment-enhancements, Property 20: Manual Edit Persistence
 * 
 * For any saved manual edits, the modified word statuses and recalculated accuracy
 * SHALL persist to the database and be retrievable on subsequent views.
 * 
 * Validates: Requirements 13.4, 13.5, 14.2, 14.3, 14.4
 */
describe('Property 20: Manual Edit Persistence', () => {
  // Mock assessment ID for testing
  const mockAssessmentId = 'test-assessment-id';

  /**
   * Generator for word details with various statuses
   */
  const wordDetailsArbitrary = fc.array(
    fc.record({
      word: fc.stringMatching(/^[A-Za-z]+$/),
      status: fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'),
      position: fc.integer({ min: 0, max: 1000 }),
      manually_edited: fc.boolean(),
    }),
    { minLength: 1, maxLength: 50 }
  );

  /**
   * Generator for accuracy values (0-100 with 2 decimal places)
   */
  const accuracyArbitrary = fc.float({ min: 0, max: 100 }).map(
    val => Math.round(val * 100) / 100
  );

  /**
   * Helper to create a word analysis object
   */
  const createWordAnalysis = (wordDetails: WordDetail[]): WordAnalysis => {
    return {
      total_words: wordDetails.length,
      correct_words: wordDetails.filter(w => w.status === 'correct').length,
      incorrect_words: wordDetails.filter(w => w.status === 'mispronunciation').length,
      skipped_words: wordDetails.filter(w => w.status === 'unspoken').length,
      self_corrections: 0,
      word_details: wordDetails,
    };
  };

  beforeEach(() => {
    // Clear any previous mocks
    jest.clearAllMocks();
  });

  it('should persist modified word statuses to the database', async () => {
    await fc.assert(
      fc.asyncProperty(
        wordDetailsArbitrary,
        accuracyArbitrary,
        
        async (wordDetails, accuracy) => {
          const wordAnalysis = createWordAnalysis(wordDetails);

          // Mock the Supabase update call
          const mockUpdate = jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              select: jest.fn().mockReturnValue({
                single: jest.fn().mockResolvedValue({
                  data: {
                    id: mockAssessmentId,
                    accuracy,
                    word_analysis: wordAnalysis,
                    manually_edited: true,
                  },
                  error: null,
                }),
              }),
            }),
          });

          (supabase.from as jest.Mock) = jest.fn().mockReturnValue({
            update: mockUpdate,
          });

          // Call updateAssessment
          const { assessment, error } = await updateAssessment(mockAssessmentId, {
            accuracy,
            word_analysis: wordAnalysis,
          });

          // Property: Update SHALL succeed without error
          expect(error).toBeNull();
          expect(assessment).not.toBeNull();

          // Property: Updated assessment SHALL contain the modified word statuses
          expect(assessment?.word_analysis.word_details).toEqual(wordDetails);

          // Property: Updated assessment SHALL contain the recalculated accuracy
          expect(assessment?.accuracy).toBe(accuracy);

          // Property: manually_edited flag SHALL be set to true
          expect(assessment?.manually_edited).toBe(true);

          // Verify the update was called with correct data
          expect(mockUpdate).toHaveBeenCalledWith(
            expect.objectContaining({
              accuracy,
              word_analysis: wordAnalysis,
              manually_edited: true,
            })
          );
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should retrieve persisted edits on subsequent fetch', async () => {
    await fc.assert(
      fc.asyncProperty(
        wordDetailsArbitrary,
        accuracyArbitrary,
        
        async (wordDetails, accuracy) => {
          const wordAnalysis = createWordAnalysis(wordDetails);

          // Mock the update call
          const mockUpdate = jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              select: jest.fn().mockReturnValue({
                single: jest.fn().mockResolvedValue({
                  data: {
                    id: mockAssessmentId,
                    accuracy,
                    word_analysis: wordAnalysis,
                    manually_edited: true,
                  },
                  error: null,
                }),
              }),
            }),
          });

          // Mock the select call for retrieval
          const mockSelect = jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              single: jest.fn().mockResolvedValue({
                data: {
                  id: mockAssessmentId,
                  accuracy,
                  word_analysis: wordAnalysis,
                  manually_edited: true,
                },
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

          // First, update the assessment
          await updateAssessment(mockAssessmentId, {
            accuracy,
            word_analysis: wordAnalysis,
          });

          // Then, retrieve it
          const { assessment: retrieved, error: retrieveError } = await getAssessmentById(
            mockAssessmentId
          );

          // Property: Retrieval SHALL succeed without error
          expect(retrieveError).toBeNull();
          expect(retrieved).not.toBeNull();

          // Property: Retrieved assessment SHALL contain the same word statuses
          expect(retrieved?.word_analysis.word_details).toEqual(wordDetails);

          // Property: Retrieved assessment SHALL contain the same accuracy
          expect(retrieved?.accuracy).toBe(accuracy);

          // Property: manually_edited flag SHALL persist
          expect(retrieved?.manually_edited).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should preserve manually_edited flag when word_analysis is updated', async () => {
    await fc.assert(
      fc.asyncProperty(
        wordDetailsArbitrary,
        
        async (wordDetails) => {
          const wordAnalysis = createWordAnalysis(wordDetails);

          // Mock the update call
          const mockUpdate = jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              select: jest.fn().mockReturnValue({
                single: jest.fn().mockResolvedValue({
                  data: {
                    id: mockAssessmentId,
                    word_analysis: wordAnalysis,
                    manually_edited: true,
                  },
                  error: null,
                }),
              }),
            }),
          });

          (supabase.from as jest.Mock) = jest.fn().mockReturnValue({
            update: mockUpdate,
          });

          // Update with word_analysis
          const { assessment, error } = await updateAssessment(mockAssessmentId, {
            word_analysis: wordAnalysis,
          });

          // Property: When word_analysis is updated, manually_edited SHALL be set to true
          expect(error).toBeNull();
          expect(assessment?.manually_edited).toBe(true);

          // Verify the update included manually_edited flag
          expect(mockUpdate).toHaveBeenCalledWith(
            expect.objectContaining({
              manually_edited: true,
            })
          );
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should persist accuracy changes independently of word analysis', async () => {
    await fc.assert(
      fc.asyncProperty(
        accuracyArbitrary,
        
        async (accuracy) => {
          // Mock the update call
          const mockUpdate = jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              select: jest.fn().mockReturnValue({
                single: jest.fn().mockResolvedValue({
                  data: {
                    id: mockAssessmentId,
                    accuracy,
                  },
                  error: null,
                }),
              }),
            }),
          });

          (supabase.from as jest.Mock) = jest.fn().mockReturnValue({
            update: mockUpdate,
          });

          // Update only accuracy
          const { assessment, error } = await updateAssessment(mockAssessmentId, {
            accuracy,
          });

          // Property: Accuracy update SHALL succeed
          expect(error).toBeNull();
          expect(assessment).not.toBeNull();

          // Property: Updated accuracy SHALL match the provided value
          expect(assessment?.accuracy).toBe(accuracy);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle updates with both accuracy and word_analysis', async () => {
    await fc.assert(
      fc.asyncProperty(
        wordDetailsArbitrary,
        accuracyArbitrary,
        
        async (wordDetails, accuracy) => {
          const wordAnalysis = createWordAnalysis(wordDetails);

          // Mock the update call
          const mockUpdate = jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              select: jest.fn().mockReturnValue({
                single: jest.fn().mockResolvedValue({
                  data: {
                    id: mockAssessmentId,
                    accuracy,
                    word_analysis: wordAnalysis,
                    manually_edited: true,
                  },
                  error: null,
                }),
              }),
            }),
          });

          (supabase.from as jest.Mock) = jest.fn().mockReturnValue({
            update: mockUpdate,
          });

          // Update both accuracy and word_analysis
          const { assessment, error } = await updateAssessment(mockAssessmentId, {
            accuracy,
            word_analysis: wordAnalysis,
          });

          // Property: Combined update SHALL succeed
          expect(error).toBeNull();
          expect(assessment).not.toBeNull();

          // Property: Both fields SHALL be updated
          expect(assessment?.accuracy).toBe(accuracy);
          expect(assessment?.word_analysis).toEqual(wordAnalysis);
          expect(assessment?.manually_edited).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should maintain word detail structure after persistence', async () => {
    await fc.assert(
      fc.asyncProperty(
        wordDetailsArbitrary,
        
        async (wordDetails) => {
          const wordAnalysis = createWordAnalysis(wordDetails);

          // Mock the update and select calls
          const mockUpdate = jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              select: jest.fn().mockReturnValue({
                single: jest.fn().mockResolvedValue({
                  data: {
                    id: mockAssessmentId,
                    word_analysis: wordAnalysis,
                    manually_edited: true,
                  },
                  error: null,
                }),
              }),
            }),
          });

          const mockSelect = jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              single: jest.fn().mockResolvedValue({
                data: {
                  id: mockAssessmentId,
                  word_analysis: wordAnalysis,
                  manually_edited: true,
                },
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

          // Update
          await updateAssessment(mockAssessmentId, {
            word_analysis: wordAnalysis,
          });

          // Retrieve
          const { assessment: retrieved } = await getAssessmentById(mockAssessmentId);

          // Property: Each word detail SHALL maintain its structure
          retrieved?.word_analysis.word_details?.forEach((detail, index) => {
            expect(detail.word).toBe(wordDetails[index].word);
            expect(detail.status).toBe(wordDetails[index].status);
            expect(detail.position).toBe(wordDetails[index].position);
          });
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle error cases gracefully', async () => {
    await fc.assert(
      fc.asyncProperty(
        wordDetailsArbitrary,
        accuracyArbitrary,
        
        async (wordDetails, accuracy) => {
          const wordAnalysis = createWordAnalysis(wordDetails);
          const mockError = new Error('Database connection failed');

          // Mock a failed update
          const mockUpdate = jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              select: jest.fn().mockReturnValue({
                single: jest.fn().mockResolvedValue({
                  data: null,
                  error: mockError,
                }),
              }),
            }),
          });

          (supabase.from as jest.Mock) = jest.fn().mockReturnValue({
            update: mockUpdate,
          });

          // Attempt update
          const { assessment, error } = await updateAssessment(mockAssessmentId, {
            accuracy,
            word_analysis: wordAnalysis,
          });

          // Property: On error, assessment SHALL be null
          expect(assessment).toBeNull();

          // Property: Error SHALL be returned
          expect(error).not.toBeNull();
          expect(error).toBeInstanceOf(Error);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should preserve original_status when manually editing', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(
          fc.record({
            word: fc.stringMatching(/^[A-Za-z]+$/),
            status: fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'),
            position: fc.integer({ min: 0, max: 1000 }),
            original_status: fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'),
            manually_edited: fc.constant(true),
          }),
          { minLength: 1, maxLength: 50 }
        ),
        
        async (wordDetails) => {
          const wordAnalysis = createWordAnalysis(wordDetails);

          // Mock the update call
          const mockUpdate = jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              select: jest.fn().mockReturnValue({
                single: jest.fn().mockResolvedValue({
                  data: {
                    id: mockAssessmentId,
                    word_analysis: wordAnalysis,
                    manually_edited: true,
                  },
                  error: null,
                }),
              }),
            }),
          });

          (supabase.from as jest.Mock) = jest.fn().mockReturnValue({
            update: mockUpdate,
          });

          // Update with manually edited words
          const { assessment, error } = await updateAssessment(mockAssessmentId, {
            word_analysis: wordAnalysis,
          });

          // Property: original_status SHALL be preserved for manually edited words
          expect(error).toBeNull();
          assessment?.word_analysis.word_details?.forEach((detail, index) => {
            if (detail.manually_edited) {
              expect(detail.original_status).toBe(wordDetails[index].original_status);
            }
          });
        }
      ),
      { numRuns: 100 }
    );
  });
});
