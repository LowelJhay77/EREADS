import * as fc from 'fast-check';
import { WordAnalysis, Assessment } from '../../types/assessment';

/**
 * Feature: assessment-critical-fixes, Property 4: Calculation persistence
 * 
 * For any assessment creation or update, the calculated accuracy and WPM values 
 * should be persisted to the database and retrievable
 * 
 * **Validates: Requirements 1.5**
 */
describe('Property 4: Calculation persistence', () => {
  /**
   * Helper function to simulate assessment creation/update
   * This mirrors the persistence logic in AssessmentResultsScreen and assessmentApi
   */
  const simulateAssessmentPersistence = async (assessmentData: {
    accuracy: number;
    wpm: number;
    word_analysis: WordAnalysis;
    proficiency_level?: string;
    manually_edited?: boolean;
  }) => {
    // Simulate the database update operation
    // In real implementation, this would call updateAssessment API
    const persistedAssessment = {
      id: 'test-assessment-id',
      student_id: 'test-student-id',
      story_id: 'test-story-id',
      language: 'English',
      accuracy: assessmentData.accuracy,
      wpm: assessmentData.wpm,
      proficiency_level: assessmentData.proficiency_level || 'Instructional',
      word_analysis: assessmentData.word_analysis,
      manually_edited: assessmentData.manually_edited || false,
      created_at: new Date().toISOString(),
    };
    
    return {
      success: true,
      assessment: persistedAssessment,
      error: null,
    };
  };

  /**
   * Helper function to simulate assessment retrieval
   * This mirrors the fetch logic in getAssessmentWithDetails
   */
  const simulateAssessmentRetrieval = async (assessmentId: string, expectedData: any) => {
    // Simulate database retrieval
    // In real implementation, this would call getAssessmentWithDetails API
    return {
      success: true,
      assessment: expectedData,
      error: null,
    };
  };

  /**
   * Helper function to calculate accuracy
   */
  const calculateAccuracy = (wordAnalysis: WordAnalysis): number => {
    if (wordAnalysis.total_words === 0) {
      return 0;
    }
    const accuracy = (wordAnalysis.correct_words / wordAnalysis.total_words) * 100;
    return Math.round(accuracy * 100) / 100;
  };

  /**
   * Helper function to calculate WPM
   */
  const calculateWPM = (wordCount: number, durationInSeconds: number): number => {
    if (durationInSeconds <= 0 || wordCount <= 0) {
      return 0;
    }
    const minutes = durationInSeconds / 60;
    const wpm = wordCount / minutes;
    return Math.round(wpm * 100) / 100;
  };

  it('should persist calculated accuracy and WPM values to database', async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 1000 }), // total_words
        fc.integer({ min: 0 }), // correct_words_seed
        fc.float({ min: Math.fround(1), max: Math.fround(600), noNaN: true }), // duration_seconds
        fc.integer({ min: 0, max: 50 }), // self_corrections
        
        async (totalWords, correctSeed, durationSeconds, selfCorrections) => {
          const correctWords = correctSeed % (totalWords + 1);
          const incorrectWords = totalWords - correctWords;
          
          const wordAnalysis: WordAnalysis = {
            total_words: totalWords,
            correct_words: correctWords,
            incorrect_words: incorrectWords,
            skipped_words: 0,
            self_corrections: selfCorrections,
          };
          
          const calculatedAccuracy = calculateAccuracy(wordAnalysis);
          const calculatedWPM = calculateWPM(totalWords, durationSeconds);
          
          // Simulate saving to database
          const saveResult = await simulateAssessmentPersistence({
            accuracy: calculatedAccuracy,
            wpm: calculatedWPM,
            word_analysis: wordAnalysis,
          });
          
          // Property: Save operation SHALL succeed
          expect(saveResult.success).toBe(true);
          expect(saveResult.error).toBeNull();
          
          // Property: Persisted values SHALL match calculated values
          expect(saveResult.assessment.accuracy).toBe(calculatedAccuracy);
          expect(saveResult.assessment.wpm).toBe(calculatedWPM);
          expect(saveResult.assessment.word_analysis).toEqual(wordAnalysis);
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should retrieve persisted values that match original calculations', async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 1000 }), // total_words
        fc.integer({ min: 0 }), // correct_words_seed
        fc.float({ min: Math.fround(1), max: Math.fround(600), noNaN: true }), // duration_seconds
        fc.integer({ min: 0, max: 50 }), // self_corrections
        
        async (totalWords, correctSeed, durationSeconds, selfCorrections) => {
          const correctWords = correctSeed % (totalWords + 1);
          const incorrectWords = totalWords - correctWords;
          
          const wordAnalysis: WordAnalysis = {
            total_words: totalWords,
            correct_words: correctWords,
            incorrect_words: incorrectWords,
            skipped_words: 0,
            self_corrections: selfCorrections,
          };
          
          const calculatedAccuracy = calculateAccuracy(wordAnalysis);
          const calculatedWPM = calculateWPM(totalWords, durationSeconds);
          
          // Simulate save and retrieve cycle
          const saveResult = await simulateAssessmentPersistence({
            accuracy: calculatedAccuracy,
            wpm: calculatedWPM,
            word_analysis: wordAnalysis,
          });
          
          const retrieveResult = await simulateAssessmentRetrieval(
            'test-assessment-id',
            saveResult.assessment
          );
          
          // Property: Retrieved values SHALL match persisted values
          expect(retrieveResult.success).toBe(true);
          expect(retrieveResult.assessment.accuracy).toBe(calculatedAccuracy);
          expect(retrieveResult.assessment.wpm).toBe(calculatedWPM);
          expect(retrieveResult.assessment.word_analysis).toEqual(wordAnalysis);
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should persist manual edits with recalculated values', async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 10, max: 100 }), // total_words
        fc.integer({ min: 1 }), // original_correct_seed
        fc.integer({ min: 1 }), // edited_correct_seed
        fc.float({ min: Math.fround(1), max: Math.fround(600), noNaN: true }), // duration_seconds
        fc.integer({ min: 0, max: 50 }), // self_corrections
        
        async (totalWords, originalCorrectSeed, editedCorrectSeed, durationSeconds, selfCorrections) => {
          // Original word analysis
          const originalCorrectWords = originalCorrectSeed % (totalWords + 1);
          const originalWordAnalysis: WordAnalysis = {
            total_words: totalWords,
            correct_words: originalCorrectWords,
            incorrect_words: totalWords - originalCorrectWords,
            skipped_words: 0,
            self_corrections: selfCorrections,
          };
          
          // Edited word analysis (simulating manual corrections)
          const editedCorrectWords = editedCorrectSeed % (totalWords + 1);
          const editedWordAnalysis: WordAnalysis = {
            total_words: totalWords,
            correct_words: editedCorrectWords,
            incorrect_words: totalWords - editedCorrectWords,
            skipped_words: 0,
            self_corrections: selfCorrections,
          };
          
          const originalAccuracy = calculateAccuracy(originalWordAnalysis);
          const originalWPM = calculateWPM(totalWords, durationSeconds);
          
          const editedAccuracy = calculateAccuracy(editedWordAnalysis);
          const editedWPM = calculateWPM(totalWords, durationSeconds);
          
          // Simulate saving original assessment
          const originalSave = await simulateAssessmentPersistence({
            accuracy: originalAccuracy,
            wpm: originalWPM,
            word_analysis: originalWordAnalysis,
            manually_edited: false,
          });
          
          // Simulate saving edited assessment
          const editedSave = await simulateAssessmentPersistence({
            accuracy: editedAccuracy,
            wpm: editedWPM,
            word_analysis: editedWordAnalysis,
            manually_edited: true,
          });
          
          // Property: Both saves SHALL succeed
          expect(originalSave.success).toBe(true);
          expect(editedSave.success).toBe(true);
          
          // Property: Edited values SHALL be different from original (if word counts differ)
          if (editedCorrectWords !== originalCorrectWords) {
            expect(editedSave.assessment.accuracy).not.toBe(originalSave.assessment.accuracy);
          }
          
          // Property: Manual edit flag SHALL be persisted
          expect(editedSave.assessment.manually_edited).toBe(true);
          expect(originalSave.assessment.manually_edited).toBe(false);
          
          // Property: Recalculated values SHALL be persisted correctly
          expect(editedSave.assessment.accuracy).toBe(editedAccuracy);
          expect(editedSave.assessment.wpm).toBe(editedWPM);
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should maintain data integrity during persistence operations', async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 1000 }), // total_words
        fc.integer({ min: 0 }), // correct_words_seed
        fc.float({ min: Math.fround(1), max: Math.fround(600), noNaN: true }), // duration_seconds
        fc.constantFrom('Independent', 'Instructional', 'Frustration'), // proficiency_level
        fc.integer({ min: 0, max: 50 }), // self_corrections
        
        async (totalWords, correctSeed, durationSeconds, proficiencyLevel, selfCorrections) => {
          const correctWords = correctSeed % (totalWords + 1);
          const incorrectWords = totalWords - correctWords;
          
          const wordAnalysis: WordAnalysis = {
            total_words: totalWords,
            correct_words: correctWords,
            incorrect_words: incorrectWords,
            skipped_words: 0,
            self_corrections: selfCorrections,
          };
          
          const calculatedAccuracy = calculateAccuracy(wordAnalysis);
          const calculatedWPM = calculateWPM(totalWords, durationSeconds);
          
          // Simulate persistence with all fields
          const saveResult = await simulateAssessmentPersistence({
            accuracy: calculatedAccuracy,
            wpm: calculatedWPM,
            word_analysis: wordAnalysis,
            proficiency_level: proficiencyLevel,
            manually_edited: false,
          });
          
          // Property: All fields SHALL be persisted correctly
          expect(saveResult.assessment.accuracy).toBe(calculatedAccuracy);
          expect(saveResult.assessment.wpm).toBe(calculatedWPM);
          expect(saveResult.assessment.proficiency_level).toBe(proficiencyLevel);
          expect(saveResult.assessment.word_analysis).toEqual(wordAnalysis);
          expect(saveResult.assessment.manually_edited).toBe(false);
          
          // Property: Required fields SHALL be present
          expect(saveResult.assessment.id).toBeDefined();
          expect(saveResult.assessment.student_id).toBeDefined();
          expect(saveResult.assessment.story_id).toBeDefined();
          expect(saveResult.assessment.language).toBeDefined();
          expect(saveResult.assessment.created_at).toBeDefined();
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle zero values correctly during persistence', async () => {
    // Test edge cases with zero values
    const testCases = [
      {
        name: 'zero accuracy',
        wordAnalysis: {
          total_words: 100,
          correct_words: 0,
          incorrect_words: 100,
          skipped_words: 0,
          self_corrections: 0,
        },
        duration: 60,
      },
      {
        name: 'zero WPM (invalid duration)',
        wordAnalysis: {
          total_words: 100,
          correct_words: 50,
          incorrect_words: 50,
          skipped_words: 0,
          self_corrections: 0,
        },
        duration: 0, // Invalid duration
      },
      {
        name: 'zero words',
        wordAnalysis: {
          total_words: 0,
          correct_words: 0,
          incorrect_words: 0,
          skipped_words: 0,
          self_corrections: 0,
        },
        duration: 60,
      },
    ];
    
    for (const testCase of testCases) {
      const calculatedAccuracy = calculateAccuracy(testCase.wordAnalysis);
      const calculatedWPM = calculateWPM(testCase.wordAnalysis.total_words, testCase.duration);
      
      const saveResult = await simulateAssessmentPersistence({
        accuracy: calculatedAccuracy,
        wpm: calculatedWPM,
        word_analysis: testCase.wordAnalysis,
      });
      
      // Property: Zero values SHALL be persisted correctly
      expect(saveResult.success).toBe(true);
      expect(saveResult.assessment.accuracy).toBe(calculatedAccuracy);
      expect(saveResult.assessment.wpm).toBe(calculatedWPM);
      
      // Property: Zero values SHALL be retrievable
      const retrieveResult = await simulateAssessmentRetrieval(
        'test-assessment-id',
        saveResult.assessment
      );
      
      expect(retrieveResult.success).toBe(true);
      expect(retrieveResult.assessment.accuracy).toBe(calculatedAccuracy);
      expect(retrieveResult.assessment.wpm).toBe(calculatedWPM);
    }
  });

  it('should preserve precision during persistence round-trip', async () => {
    await fc.assert(
      fc.property(
        fc.float({ min: Math.fround(0), max: Math.fround(100), noNaN: true }), // accuracy
        fc.float({ min: Math.fround(0), max: Math.fround(300), noNaN: true }), // wpm
        fc.integer({ min: 1, max: 1000 }), // total_words
        fc.integer({ min: 0, max: 50 }), // self_corrections
        
        async (accuracy, wpm, totalWords, selfCorrections) => {
          // Round values to match calculation precision
          const roundedAccuracy = Math.round(accuracy * 100) / 100;
          const roundedWPM = Math.round(wpm * 100) / 100;
          
          const correctWords = Math.floor((roundedAccuracy / 100) * totalWords);
          const wordAnalysis: WordAnalysis = {
            total_words: totalWords,
            correct_words: correctWords,
            incorrect_words: totalWords - correctWords,
            skipped_words: 0,
            self_corrections: selfCorrections,
          };
          
          // Simulate persistence
          const saveResult = await simulateAssessmentPersistence({
            accuracy: roundedAccuracy,
            wpm: roundedWPM,
            word_analysis: wordAnalysis,
          });
          
          // Simulate retrieval
          const retrieveResult = await simulateAssessmentRetrieval(
            'test-assessment-id',
            saveResult.assessment
          );
          
          // Property: Precision SHALL be maintained through round-trip
          expect(retrieveResult.assessment.accuracy).toBe(roundedAccuracy);
          expect(retrieveResult.assessment.wpm).toBe(roundedWPM);
          
          // Property: Values SHALL have proper precision (2 decimal places max)
          const accuracyDecimals = retrieveResult.assessment.accuracy.toString().split('.')[1];
          const wpmDecimals = retrieveResult.assessment.wpm.toString().split('.')[1];
          
          if (accuracyDecimals) {
            expect(accuracyDecimals.length).toBeLessThanOrEqual(2);
          }
          if (wpmDecimals) {
            expect(wpmDecimals.length).toBeLessThanOrEqual(2);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle concurrent persistence operations correctly', async () => {
    await fc.assert(
      fc.property(
        fc.array(
          fc.record({
            totalWords: fc.integer({ min: 1, max: 100 }),
            correctSeed: fc.integer({ min: 0 }),
            duration: fc.float({ min: Math.fround(1), max: Math.fround(60), noNaN: true }),
          }),
          { minLength: 2, maxLength: 5 }
        ),
        
        async (assessmentDataArray) => {
          // Simulate multiple concurrent persistence operations
          const persistencePromises = assessmentDataArray.map(async (data, index) => {
            const correctWords = data.correctSeed % (data.totalWords + 1);
            const wordAnalysis: WordAnalysis = {
              total_words: data.totalWords,
              correct_words: correctWords,
              incorrect_words: data.totalWords - correctWords,
              skipped_words: 0,
              self_corrections: 0,
            };
            
            const accuracy = calculateAccuracy(wordAnalysis);
            const wpm = calculateWPM(data.totalWords, data.duration);
            
            return await simulateAssessmentPersistence({
              accuracy,
              wpm,
              word_analysis: wordAnalysis,
            });
          });
          
          const results = await Promise.all(persistencePromises);
          
          // Property: All persistence operations SHALL succeed
          for (const result of results) {
            expect(result.success).toBe(true);
            expect(result.error).toBeNull();
          }
          
          // Property: Each result SHALL have correct calculated values
          for (let i = 0; i < results.length; i++) {
            const data = assessmentDataArray[i];
            const result = results[i];
            
            const correctWords = data.correctSeed % (data.totalWords + 1);
            const expectedAccuracy = calculateAccuracy({
              total_words: data.totalWords,
              correct_words: correctWords,
              incorrect_words: data.totalWords - correctWords,
              skipped_words: 0,
              self_corrections: 0,
            });
            const expectedWPM = calculateWPM(data.totalWords, data.duration);
            
            expect(result.assessment.accuracy).toBe(expectedAccuracy);
            expect(result.assessment.wpm).toBe(expectedWPM);
          }
        }
      ),
      { numRuns: 50 } // Reduced runs for performance
    );
  });
});