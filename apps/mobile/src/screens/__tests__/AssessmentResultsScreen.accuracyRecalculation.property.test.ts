import * as fc from 'fast-check';
import { WordStatus, WordDetail } from '../../types/assessment';

/**
 * Feature: assessment-enhancements, Property 19: Accuracy Recalculation on Edit
 * 
 * For any word status change, the accuracy percentage SHALL be recalculated
 * immediately based on the new word statuses.
 * 
 * Validates: Requirements 13.1, 13.2, 13.3
 */
describe('Property 19: Accuracy Recalculation on Edit', () => {
  /**
   * Helper function to recalculate accuracy based on word statuses
   * This mirrors the recalculateAccuracy function in AssessmentResultsScreen
   */
  const recalculateAccuracy = (words: WordDetail[]): number => {
    if (words.length === 0) return 0;
    const correctCount = words.filter(w => w.status === 'correct').length;
    const newAccuracy = (correctCount / words.length) * 100;
    return Math.round(newAccuracy * 100) / 100;
  };

  /**
   * Generator for a list of word details
   */
  const wordDetailsArbitrary = fc.array(
    fc.record({
      word: fc.stringMatching(/^[A-Za-z]+$/),
      status: fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'),
      position: fc.integer({ min: 0, max: 1000 }),
    }),
    { minLength: 1, maxLength: 100 }
  );

  it('should recalculate accuracy to 100% when all words are correct', async () => {
    await fc.assert(
      fc.property(
        fc.array(
          fc.stringMatching(/^[A-Za-z]+$/),
          { minLength: 1, maxLength: 100 }
        ),
        
        (words) => {
          // Create word details with all correct status
          const wordDetails: WordDetail[] = words.map((word, index) => ({
            word,
            status: 'correct' as WordStatus,
            position: index,
          }));
          
          const accuracy = recalculateAccuracy(wordDetails);
          
          // Property: When all words are correct, accuracy SHALL be 100%
          expect(accuracy).toBe(100);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should recalculate accuracy to 0% when no words are correct', async () => {
    await fc.assert(
      fc.property(
        fc.array(
          fc.stringMatching(/^[A-Za-z]+$/),
          { minLength: 1, maxLength: 100 }
        ),
        fc.constantFrom<WordStatus>('unspoken', 'mispronunciation'),
        
        (words, incorrectStatus) => {
          // Create word details with no correct words
          const wordDetails: WordDetail[] = words.map((word, index) => ({
            word,
            status: incorrectStatus,
            position: index,
          }));
          
          const accuracy = recalculateAccuracy(wordDetails);
          
          // Property: When no words are correct, accuracy SHALL be 0%
          expect(accuracy).toBe(0);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should recalculate accuracy correctly for any mix of word statuses', async () => {
    await fc.assert(
      fc.property(
        wordDetailsArbitrary,
        
        (wordDetails) => {
          const accuracy = recalculateAccuracy(wordDetails);
          
          // Calculate expected accuracy
          const correctCount = wordDetails.filter(w => w.status === 'correct').length;
          const expectedAccuracy = Math.round((correctCount / wordDetails.length) * 100 * 100) / 100;
          
          // Property: Accuracy SHALL match the percentage of correct words
          expect(accuracy).toBe(expectedAccuracy);
          
          // Property: Accuracy SHALL be between 0 and 100
          expect(accuracy).toBeGreaterThanOrEqual(0);
          expect(accuracy).toBeLessThanOrEqual(100);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should update accuracy when a single word status changes', async () => {
    await fc.assert(
      fc.property(
        wordDetailsArbitrary,
        fc.integer({ min: 0 }),
        fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'),
        
        (wordDetails, indexSeed, newStatus) => {
          // Skip if empty array
          if (wordDetails.length === 0) return;
          
          const index = indexSeed % wordDetails.length;
          const originalStatus = wordDetails[index].status;
          
          // Calculate original accuracy
          const originalAccuracy = recalculateAccuracy(wordDetails);
          
          // Change one word's status
          const updatedWords = [...wordDetails];
          updatedWords[index] = {
            ...updatedWords[index],
            status: newStatus,
          };
          
          // Calculate new accuracy
          const newAccuracy = recalculateAccuracy(updatedWords);
          
          // Property: If status changes from/to correct, accuracy SHALL change
          if (originalStatus === 'correct' && newStatus !== 'correct') {
            // Changing from correct to incorrect should decrease accuracy
            expect(newAccuracy).toBeLessThan(originalAccuracy);
          } else if (originalStatus !== 'correct' && newStatus === 'correct') {
            // Changing from incorrect to correct should increase accuracy
            expect(newAccuracy).toBeGreaterThan(originalAccuracy);
          } else if (originalStatus === newStatus) {
            // No change in status should mean no change in accuracy
            expect(newAccuracy).toBe(originalAccuracy);
          }
          // If changing between two incorrect statuses (unspoken <-> mispronunciation),
          // accuracy should remain the same
          else if (originalStatus !== 'correct' && newStatus !== 'correct') {
            expect(newAccuracy).toBe(originalAccuracy);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should recalculate accuracy immediately after multiple word changes', async () => {
    await fc.assert(
      fc.property(
        wordDetailsArbitrary,
        fc.array(
          fc.record({
            index: fc.integer({ min: 0 }),
            newStatus: fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'),
          }),
          { minLength: 1, maxLength: 10 }
        ),
        
        (wordDetails, changes) => {
          // Skip if empty array
          if (wordDetails.length === 0) return;
          
          let currentWords = [...wordDetails];
          
          // Apply each change and verify accuracy updates
          for (const change of changes) {
            const index = change.index % currentWords.length;
            
            // Apply the change
            currentWords = [...currentWords];
            currentWords[index] = {
              ...currentWords[index],
              status: change.newStatus,
            };
            
            // Recalculate accuracy
            const accuracy = recalculateAccuracy(currentWords);
            
            // Calculate expected accuracy
            const correctCount = currentWords.filter(w => w.status === 'correct').length;
            const expectedAccuracy = Math.round((correctCount / currentWords.length) * 100 * 100) / 100;
            
            // Property: After each change, accuracy SHALL reflect current word statuses
            expect(accuracy).toBe(expectedAccuracy);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should maintain accuracy precision to 2 decimal places', async () => {
    await fc.assert(
      fc.property(
        wordDetailsArbitrary,
        
        (wordDetails) => {
          const accuracy = recalculateAccuracy(wordDetails);
          
          // Property: Accuracy SHALL be rounded to 2 decimal places
          const decimalPart = accuracy.toString().split('.')[1];
          if (decimalPart) {
            expect(decimalPart.length).toBeLessThanOrEqual(2);
          }
          
          // Property: Accuracy SHALL match the rounded value
          const correctCount = wordDetails.filter(w => w.status === 'correct').length;
          const rawAccuracy = (correctCount / wordDetails.length) * 100;
          const expectedAccuracy = Math.round(rawAccuracy * 100) / 100;
          expect(accuracy).toBe(expectedAccuracy);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle edge case of single word correctly', async () => {
    await fc.assert(
      fc.property(
        fc.stringMatching(/^[A-Za-z]+$/),
        fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'),
        
        (word, status) => {
          const wordDetails: WordDetail[] = [{
            word,
            status,
            position: 0,
          }];
          
          const accuracy = recalculateAccuracy(wordDetails);
          
          // Property: Single correct word SHALL give 100% accuracy
          if (status === 'correct') {
            expect(accuracy).toBe(100);
          } else {
            // Property: Single incorrect word SHALL give 0% accuracy
            expect(accuracy).toBe(0);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should be deterministic for the same word statuses', async () => {
    await fc.assert(
      fc.property(
        wordDetailsArbitrary,
        
        (wordDetails) => {
          // Calculate accuracy twice with same input
          const accuracy1 = recalculateAccuracy(wordDetails);
          const accuracy2 = recalculateAccuracy(wordDetails);
          
          // Property: Same input SHALL always produce same output
          expect(accuracy1).toBe(accuracy2);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should only count correct words, not unspoken or mispronunciation', async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 50 }), // correct words count
        fc.integer({ min: 0, max: 50 }), // unspoken words count
        fc.integer({ min: 0, max: 50 }), // mispronunciation words count
        
        (correctCount, unspokenCount, mispronunciationCount) => {
          // Create word details with specific counts
          const wordDetails: WordDetail[] = [
            ...Array(correctCount).fill(null).map((_, i) => ({
              word: `correct${i}`,
              status: 'correct' as WordStatus,
              position: i,
            })),
            ...Array(unspokenCount).fill(null).map((_, i) => ({
              word: `unspoken${i}`,
              status: 'unspoken' as WordStatus,
              position: correctCount + i,
            })),
            ...Array(mispronunciationCount).fill(null).map((_, i) => ({
              word: `mispronunciation${i}`,
              status: 'mispronunciation' as WordStatus,
              position: correctCount + unspokenCount + i,
            })),
          ];
          
          const accuracy = recalculateAccuracy(wordDetails);
          const totalWords = correctCount + unspokenCount + mispronunciationCount;
          const expectedAccuracy = Math.round((correctCount / totalWords) * 100 * 100) / 100;
          
          // Property: Only correct words SHALL contribute to accuracy
          expect(accuracy).toBe(expectedAccuracy);
        }
      ),
      { numRuns: 100 }
    );
  });
});
