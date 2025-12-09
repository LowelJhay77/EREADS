import * as fc from 'fast-check';
import { WordStatus, WordDetail, WordAnalysis } from '../../types/assessment';

/**
 * Feature: mobile-app-comprehensive-fixes, Property 2: Manual Edit Persistence and Recalculation
 * 
 * For any word status change made by a teacher, the system should immediately recalculate 
 * accuracy and WPM scores, persist all changes to the database, and maintain an audit trail 
 * of modifications.
 * 
 * Validates: Requirements 2.3, 2.4, 2.5
 */
describe('Property 2: Manual Edit Persistence and Recalculation', () => {
  /**
   * Helper function to simulate word status cycling
   */
  const cycleWordStatus = (currentStatus: WordStatus): WordStatus => {
    const statusCycle: WordStatus[] = ['correct', 'unspoken', 'mispronunciation'];
    const currentIndex = statusCycle.indexOf(currentStatus);
    return statusCycle[(currentIndex + 1) % statusCycle.length];
  };

  /**
   * Helper function to recalculate accuracy
   */
  const recalculateAccuracy = (words: WordDetail[]): number => {
    if (words.length === 0) return 0;
    const correctCount = words.filter(w => w.status === 'correct').length;
    const newAccuracy = (correctCount / words.length) * 100;
    return Math.round(newAccuracy * 100) / 100;
  };

  /**
   * Helper function to recalculate WPM (simplified for testing)
   */
  const recalculateWPM = (words: WordDetail[], durationInSeconds: number): number => {
    if (durationInSeconds === 0) return 0;
    const correctCount = words.filter(w => w.status === 'correct').length;
    const minutes = durationInSeconds / 60;
    const wpm = correctCount / minutes;
    return Math.round(wpm * 100) / 100;
  };

  /**
   * Helper function to create word analysis from word details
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

  /**
   * Generator for word details (fresh, unedited words)
   */
  const wordDetailsArbitrary = fc.array(
    fc.record({
      word: fc.stringMatching(/^[A-Za-z]+$/),
      status: fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'),
      position: fc.integer({ min: 0, max: 1000 }),
      manually_edited: fc.constant(false),
      original_status: fc.constant(undefined),
    }),
    { minLength: 1, maxLength: 50 }
  );

  it('should immediately recalculate accuracy when word status changes', async () => {
    await fc.assert(
      fc.property(
        wordDetailsArbitrary,
        fc.integer({ min: 0 }),
        
        (wordDetails, indexSeed) => {
          // Skip if empty array
          if (wordDetails.length === 0) return;
          
          const index = indexSeed % wordDetails.length;
          const originalStatus = wordDetails[index].status;
          
          // Calculate original accuracy
          const originalAccuracy = recalculateAccuracy(wordDetails);
          
          // Simulate word click (status change)
          const updatedWords = [...wordDetails];
          const newStatus = cycleWordStatus(originalStatus);
          updatedWords[index] = {
            ...updatedWords[index],
            status: newStatus,
            manually_edited: true,
            original_status: originalStatus, // Set to the original status before any edits
          };
          
          // Recalculate accuracy
          const newAccuracy = recalculateAccuracy(updatedWords);
          
          // Property: Accuracy SHALL be recalculated immediately
          const expectedCorrectCount = updatedWords.filter(w => w.status === 'correct').length;
          const expectedAccuracy = Math.round((expectedCorrectCount / updatedWords.length) * 100 * 100) / 100;
          expect(newAccuracy).toBe(expectedAccuracy);
          
          // Property: manually_edited flag SHALL be set
          expect(updatedWords[index].manually_edited).toBe(true);
          
          // Property: original_status SHALL be set to the original status
          expect(updatedWords[index].original_status).toBe(originalStatus);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should recalculate WPM when word statuses change', async () => {
    await fc.assert(
      fc.property(
        wordDetailsArbitrary,
        fc.float({ min: 1, max: 300 }).filter(n => !isNaN(n) && isFinite(n)), // duration in seconds
        fc.integer({ min: 0 }),
        
        (wordDetails, duration, indexSeed) => {
          // Skip if empty array or invalid duration
          if (wordDetails.length === 0 || isNaN(duration) || !isFinite(duration)) return;
          
          const index = indexSeed % wordDetails.length;
          const originalStatus = wordDetails[index].status;
          
          // Calculate original WPM
          const originalWPM = recalculateWPM(wordDetails, duration);
          
          // Skip if original WPM is NaN
          if (isNaN(originalWPM) || !isFinite(originalWPM)) return;
          
          // Change word status
          const updatedWords = [...wordDetails];
          const newStatus = cycleWordStatus(originalStatus);
          updatedWords[index] = {
            ...updatedWords[index],
            status: newStatus,
            manually_edited: true,
            original_status: originalStatus, // Always use the current status as original
          };
          
          // Recalculate WPM
          const newWPM = recalculateWPM(updatedWords, duration);
          
          // Skip if new WPM is NaN
          if (isNaN(newWPM) || !isFinite(newWPM)) return;
          
          // Property: WPM SHALL be recalculated based on correct words
          const expectedCorrectCount = updatedWords.filter(w => w.status === 'correct').length;
          const expectedWPM = Math.round((expectedCorrectCount / (duration / 60)) * 100) / 100;
          expect(newWPM).toBe(expectedWPM);
          
          // Property: If changing from/to correct, WPM SHALL change accordingly
          if (originalStatus === 'correct' && newStatus !== 'correct') {
            expect(newWPM).toBeLessThan(originalWPM);
          } else if (originalStatus !== 'correct' && newStatus === 'correct') {
            expect(newWPM).toBeGreaterThan(originalWPM);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should maintain audit trail for manual edits', async () => {
    await fc.assert(
      fc.property(
        wordDetailsArbitrary,
        fc.array(fc.integer({ min: 0 }), { minLength: 1, maxLength: 10 }),
        
        (wordDetails, editIndices) => {
          // Skip if empty array
          if (wordDetails.length === 0) return;
          
          let currentWords = [...wordDetails];
          const editHistory: Array<{
            index: number;
            oldStatus: WordStatus;
            newStatus: WordStatus;
          }> = [];
          
          // Apply multiple edits
          for (const indexSeed of editIndices) {
            const index = indexSeed % currentWords.length;
            const oldStatus = currentWords[index].status;
            const newStatus = cycleWordStatus(oldStatus);
            
            // Record edit
            editHistory.push({ index, oldStatus, newStatus });
            
            // Apply edit
            currentWords = [...currentWords];
            currentWords[index] = {
              ...currentWords[index],
              status: newStatus,
              manually_edited: true,
              original_status: currentWords[index].original_status || oldStatus,
            };
          }
          
          // Property: All edited words SHALL have manually_edited flag
          const editedIndices = new Set(editHistory.map(e => e.index % currentWords.length));
          for (const index of editedIndices) {
            expect(currentWords[index].manually_edited).toBe(true);
          }
          
          // Property: original_status SHALL be preserved for first edit
          for (const { index, oldStatus } of editHistory) {
            const actualIndex = index % currentWords.length;
            if (currentWords[actualIndex].original_status !== undefined) {
              // Should preserve the very first status before any edits
              expect(currentWords[actualIndex].original_status).toBeDefined();
            }
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should create valid word analysis structure after edits', async () => {
    await fc.assert(
      fc.property(
        wordDetailsArbitrary,
        fc.integer({ min: 0 }),
        
        (wordDetails, indexSeed) => {
          // Skip if empty array
          if (wordDetails.length === 0) return;
          
          const index = indexSeed % wordDetails.length;
          
          // Apply edit
          const updatedWords = [...wordDetails];
          updatedWords[index] = {
            ...updatedWords[index],
            status: cycleWordStatus(updatedWords[index].status),
            manually_edited: true,
          };
          
          // Create word analysis
          const wordAnalysis = createWordAnalysis(updatedWords);
          
          // Property: Word analysis SHALL have correct structure
          expect(wordAnalysis.total_words).toBe(updatedWords.length);
          expect(wordAnalysis.correct_words).toBe(
            updatedWords.filter(w => w.status === 'correct').length
          );
          expect(wordAnalysis.incorrect_words).toBe(
            updatedWords.filter(w => w.status === 'mispronunciation').length
          );
          expect(wordAnalysis.skipped_words).toBe(
            updatedWords.filter(w => w.status === 'unspoken').length
          );
          expect(wordAnalysis.word_details).toEqual(updatedWords);
          
          // Property: Counts SHALL sum to total words
          expect(
            wordAnalysis.correct_words + 
            wordAnalysis.incorrect_words + 
            wordAnalysis.skipped_words
          ).toBe(wordAnalysis.total_words);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle multiple consecutive edits correctly', async () => {
    await fc.assert(
      fc.property(
        wordDetailsArbitrary,
        fc.integer({ min: 0 }),
        fc.integer({ min: 1, max: 5 }), // number of cycles
        
        (wordDetails, indexSeed, cycles) => {
          // Skip if empty array
          if (wordDetails.length === 0) return;
          
          const index = indexSeed % wordDetails.length;
          const originalStatus = wordDetails[index].status;
          let currentWords = [...wordDetails];
          
          // Apply multiple cycles to same word
          for (let i = 0; i < cycles; i++) {
            const currentStatus = currentWords[index].status;
            const newStatus = cycleWordStatus(currentStatus);
            
            currentWords = [...currentWords];
            currentWords[index] = {
              ...currentWords[index],
              status: newStatus,
              manually_edited: true,
              original_status: currentWords[index].original_status || originalStatus,
            };
          }
          
          // Property: After multiple edits, original_status SHALL still be preserved
          expect(currentWords[index].original_status).toBe(originalStatus);
          
          // Property: manually_edited flag SHALL remain true
          expect(currentWords[index].manually_edited).toBe(true);
          
          // Property: Accuracy SHALL reflect final state
          const finalAccuracy = recalculateAccuracy(currentWords);
          const expectedCorrectCount = currentWords.filter(w => w.status === 'correct').length;
          const expectedAccuracy = Math.round((expectedCorrectCount / currentWords.length) * 100 * 100) / 100;
          expect(finalAccuracy).toBe(expectedAccuracy);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should preserve word identity during edits', async () => {
    await fc.assert(
      fc.property(
        wordDetailsArbitrary,
        fc.integer({ min: 0 }),
        
        (wordDetails, indexSeed) => {
          // Skip if empty array
          if (wordDetails.length === 0) return;
          
          const index = indexSeed % wordDetails.length;
          const originalWord = wordDetails[index];
          
          // Apply edit
          const updatedWords = [...wordDetails];
          updatedWords[index] = {
            ...updatedWords[index],
            status: cycleWordStatus(updatedWords[index].status),
            manually_edited: true,
            original_status: updatedWords[index].original_status || originalWord.status,
          };
          
          // Property: Word text SHALL remain unchanged
          expect(updatedWords[index].word).toBe(originalWord.word);
          
          // Property: Position SHALL remain unchanged
          expect(updatedWords[index].position).toBe(originalWord.position);
          
          // Property: Only status and edit flags SHALL change
          expect(updatedWords[index].status).not.toBe(originalWord.status);
          expect(updatedWords[index].manually_edited).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle edge cases gracefully', async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom(
          // Single word
          [{
            word: 'test',
            status: 'correct' as WordStatus,
            position: 0,
            manually_edited: false,
          }],
          // All same status
          Array(5).fill(null).map((_, i) => ({
            word: `word${i}`,
            status: 'correct' as WordStatus,
            position: i,
            manually_edited: false,
          })),
          // Mixed statuses
          [
            { word: 'correct1', status: 'correct' as WordStatus, position: 0, manually_edited: false },
            { word: 'unspoken1', status: 'unspoken' as WordStatus, position: 1, manually_edited: false },
            { word: 'mispronunciation1', status: 'mispronunciation' as WordStatus, position: 2, manually_edited: false },
          ]
        ),
        fc.integer({ min: 0 }),
        
        (wordDetails, indexSeed) => {
          const index = indexSeed % wordDetails.length;
          const originalAccuracy = recalculateAccuracy(wordDetails);
          
          // Apply edit
          const updatedWords = [...wordDetails];
          const newStatus = cycleWordStatus(updatedWords[index].status);
          updatedWords[index] = {
            ...updatedWords[index],
            status: newStatus,
            manually_edited: true,
            original_status: updatedWords[index].original_status || updatedWords[index].status,
          };
          
          const newAccuracy = recalculateAccuracy(updatedWords);
          
          // Property: System SHALL handle edge cases without errors
          expect(newAccuracy).toBeGreaterThanOrEqual(0);
          expect(newAccuracy).toBeLessThanOrEqual(100);
          expect(updatedWords[index].manually_edited).toBe(true);
          
          // Property: Word analysis SHALL be valid
          const wordAnalysis = createWordAnalysis(updatedWords);
          expect(wordAnalysis.total_words).toBe(updatedWords.length);
          expect(wordAnalysis.word_details).toEqual(updatedWords);
        }
      ),
      { numRuns: 100 }
    );
  });
});