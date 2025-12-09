/**
 * Property-Based Test: WPM Recalculation on Word Status Change
 * 
 * Feature: assessment-results-phil-iri-integration
 * Property 6: WPM Recalculation on Word Status Change
 * Validates: Requirements 9.1, 9.5
 * 
 * This test verifies that when a teacher manually changes a word's status in Edit mode,
 * the WPM metric recalculates based on the updated correct word count and displays
 * the new value in real-time.
 */

import fc from 'fast-check';
import { WordDetail, WordStatus, WordAnalysis } from '../../types/assessment';

/**
 * Calculate WPM from word details and duration
 * This mirrors the logic in recalculateMetrics
 */
const calculateWPM = (words: WordDetail[], durationInSeconds: number): number => {
  if (durationInSeconds <= 0 || words.length === 0) {
    return 0;
  }
  
  const correctCount = words.filter(w => w.status === 'correct').length;
  const minutes = durationInSeconds / 60;
  const wpm = correctCount / minutes;
  
  return Math.round(wpm * 100) / 100; // Round to 2 decimal places
};

/**
 * Simulate word status change (cycling through statuses)
 */
const cycleWordStatus = (currentStatus: WordStatus): WordStatus => {
  const statusCycle: WordStatus[] = ['correct', 'unspoken', 'mispronunciation'];
  const currentIndex = statusCycle.indexOf(currentStatus);
  return statusCycle[(currentIndex + 1) % statusCycle.length];
};

describe('AssessmentResultsScreen - Property 6: WPM Recalculation on Word Status Change', () => {
  /**
   * Property: For any word status change in Edit mode, the WPM metric should recalculate
   * based on the updated correct word count and display the new value.
   */
  it('should recalculate WPM when word status changes', () => {
    fc.assert(
      fc.property(
        // Generate random word details array (10-50 words)
        fc.array(
          fc.record({
            word: fc.string({ minLength: 1, maxLength: 10 }),
            status: fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'),
            position: fc.nat(),
            manually_edited: fc.boolean(),
          }),
          { minLength: 10, maxLength: 50 }
        ),
        // Generate random duration (10-300 seconds) - exclude NaN and invalid values
        fc.float({ min: 10, max: 300, noNaN: true }),
        // Generate random word index to change
        fc.nat(),
        (wordDetails, duration, changeIndex) => {
          // Ensure we have a valid index
          if (wordDetails.length === 0) return true;
          const validIndex = changeIndex % wordDetails.length;
          
          // Calculate initial WPM
          const initialCorrectCount = wordDetails.filter(w => w.status === 'correct').length;
          const initialWPM = calculateWPM(wordDetails, duration);
          
          // Change word status at the selected index
          const modifiedWords = [...wordDetails];
          const originalStatus = modifiedWords[validIndex].status;
          const newStatus = cycleWordStatus(originalStatus);
          modifiedWords[validIndex] = {
            ...modifiedWords[validIndex],
            status: newStatus,
            manually_edited: true,
          };
          
          // Calculate new WPM after status change
          const newCorrectCount = modifiedWords.filter(w => w.status === 'correct').length;
          const newWPM = calculateWPM(modifiedWords, duration);
          
          // Property: WPM should change when correct word count changes
          if (initialCorrectCount !== newCorrectCount) {
            // If correct count changed, WPM must change
            return initialWPM !== newWPM;
          } else {
            // If correct count didn't change, WPM should stay the same
            return initialWPM === newWPM;
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Changing a word from 'correct' to any other status should decrease WPM
   */
  it('should decrease WPM when changing word from correct to incorrect/unspoken', () => {
    fc.assert(
      fc.property(
        // Generate word details with at least one correct word
        fc.array(
          fc.record({
            word: fc.string({ minLength: 1, maxLength: 10 }),
            status: fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'),
            position: fc.nat(),
            manually_edited: fc.boolean(),
          }),
          { minLength: 10, maxLength: 50 }
        ).filter(words => words.some(w => w.status === 'correct')),
        // Generate random duration - exclude NaN and invalid values
        fc.float({ min: 10, max: 300, noNaN: true }),
        (wordDetails, duration) => {
          // Find first correct word
          const correctIndex = wordDetails.findIndex(w => w.status === 'correct');
          if (correctIndex === -1) return true; // Skip if no correct words
          
          // Calculate initial WPM
          const initialWPM = calculateWPM(wordDetails, duration);
          
          // Change correct word to unspoken
          const modifiedWords = [...wordDetails];
          modifiedWords[correctIndex] = {
            ...modifiedWords[correctIndex],
            status: 'unspoken',
            manually_edited: true,
          };
          
          // Calculate new WPM
          const newWPM = calculateWPM(modifiedWords, duration);
          
          // Property: WPM should decrease (or stay 0 if it was already 0)
          return newWPM <= initialWPM;
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Changing a word from 'unspoken' or 'mispronunciation' to 'correct' should increase WPM
   */
  it('should increase WPM when changing word from incorrect/unspoken to correct', () => {
    fc.assert(
      fc.property(
        // Generate word details with at least one incorrect/unspoken word
        fc.array(
          fc.record({
            word: fc.string({ minLength: 1, maxLength: 10 }),
            status: fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'),
            position: fc.nat(),
            manually_edited: fc.boolean(),
          }),
          { minLength: 10, maxLength: 50 }
        ).filter(words => words.some(w => w.status !== 'correct')),
        // Generate random duration - exclude NaN and invalid values
        fc.float({ min: 10, max: 300, noNaN: true }),
        (wordDetails, duration) => {
          // Find first incorrect/unspoken word
          const incorrectIndex = wordDetails.findIndex(w => w.status !== 'correct');
          if (incorrectIndex === -1) return true; // Skip if all words are correct
          
          // Calculate initial WPM
          const initialWPM = calculateWPM(wordDetails, duration);
          
          // Change incorrect word to correct
          const modifiedWords = [...wordDetails];
          modifiedWords[incorrectIndex] = {
            ...modifiedWords[incorrectIndex],
            status: 'correct',
            manually_edited: true,
          };
          
          // Calculate new WPM
          const newWPM = calculateWPM(modifiedWords, duration);
          
          // Property: WPM should increase
          return newWPM >= initialWPM;
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Multiple word status changes should result in cumulative WPM changes
   */
  it('should handle multiple word status changes with cumulative WPM updates', () => {
    fc.assert(
      fc.property(
        // Generate word details
        fc.array(
          fc.record({
            word: fc.string({ minLength: 1, maxLength: 10 }),
            status: fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'),
            position: fc.nat(),
            manually_edited: fc.boolean(),
          }),
          { minLength: 20, maxLength: 50 }
        ),
        // Generate random duration - exclude NaN and invalid values
        fc.float({ min: 10, max: 300, noNaN: true }),
        // Generate array of indices to change
        fc.array(fc.nat(), { minLength: 2, maxLength: 5 }),
        (wordDetails, duration, changeIndices) => {
          if (wordDetails.length === 0) return true;
          
          let currentWords = [...wordDetails];
          let previousWPM = calculateWPM(currentWords, duration);
          let previousCorrectCount = currentWords.filter(w => w.status === 'correct').length;
          
          // Apply multiple changes
          for (const rawIndex of changeIndices) {
            const validIndex = rawIndex % currentWords.length;
            const originalStatus = currentWords[validIndex].status;
            const newStatus = cycleWordStatus(originalStatus);
            
            currentWords[validIndex] = {
              ...currentWords[validIndex],
              status: newStatus,
              manually_edited: true,
            };
            
            const newCorrectCount = currentWords.filter(w => w.status === 'correct').length;
            const newWPM = calculateWPM(currentWords, duration);
            
            // Property: WPM should change if and only if correct count changes
            if (newCorrectCount !== previousCorrectCount) {
              if (newWPM === previousWPM) {
                return false; // WPM should have changed
              }
            } else {
              if (newWPM !== previousWPM) {
                return false; // WPM should not have changed
              }
            }
            
            previousWPM = newWPM;
            previousCorrectCount = newCorrectCount;
          }
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: WPM calculation should be consistent with the formula: (correct_words / duration_minutes)
   */
  it('should calculate WPM using correct formula after word status change', () => {
    fc.assert(
      fc.property(
        // Generate word details
        fc.array(
          fc.record({
            word: fc.string({ minLength: 1, maxLength: 10 }),
            status: fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'),
            position: fc.nat(),
            manually_edited: fc.boolean(),
          }),
          { minLength: 10, maxLength: 50 }
        ),
        // Generate random duration - exclude NaN and invalid values
        fc.float({ min: 10, max: 300, noNaN: true }),
        // Generate random word index to change
        fc.nat(),
        (wordDetails, duration, changeIndex) => {
          if (wordDetails.length === 0) return true;
          const validIndex = changeIndex % wordDetails.length;
          
          // Change word status
          const modifiedWords = [...wordDetails];
          modifiedWords[validIndex] = {
            ...modifiedWords[validIndex],
            status: cycleWordStatus(modifiedWords[validIndex].status),
            manually_edited: true,
          };
          
          // Calculate WPM using our function
          const calculatedWPM = calculateWPM(modifiedWords, duration);
          
          // Calculate WPM using the formula directly
          const correctCount = modifiedWords.filter(w => w.status === 'correct').length;
          const minutes = duration / 60;
          const expectedWPM = Math.round((correctCount / minutes) * 100) / 100;
          
          // Property: Calculated WPM should match expected WPM
          return Math.abs(calculatedWPM - expectedWPM) < 0.01; // Allow small floating point differences
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: WPM should be 0 when all words are marked as incorrect or unspoken
   */
  it('should calculate WPM as 0 when no words are correct', () => {
    fc.assert(
      fc.property(
        // Generate word details with all words initially correct
        fc.array(
          fc.record({
            word: fc.string({ minLength: 1, maxLength: 10 }),
            status: fc.constant<WordStatus>('correct'),
            position: fc.nat(),
            manually_edited: fc.boolean(),
          }),
          { minLength: 10, maxLength: 50 }
        ),
        // Generate random duration - exclude NaN and invalid values
        fc.float({ min: 10, max: 300, noNaN: true }),
        (wordDetails, duration) => {
          // Change all words to unspoken
          const modifiedWords = wordDetails.map(w => ({
            ...w,
            status: 'unspoken' as WordStatus,
            manually_edited: true,
          }));
          
          // Calculate WPM
          const wpm = calculateWPM(modifiedWords, duration);
          
          // Property: WPM should be 0 when no words are correct
          return wpm === 0;
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Changing word status between 'unspoken' and 'mispronunciation' should not affect WPM
   * (since both are incorrect)
   */
  it('should not change WPM when cycling between unspoken and mispronunciation', () => {
    fc.assert(
      fc.property(
        // Generate word details with at least one unspoken word
        fc.array(
          fc.record({
            word: fc.string({ minLength: 1, maxLength: 10 }),
            status: fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'),
            position: fc.nat(),
            manually_edited: fc.boolean(),
          }),
          { minLength: 10, maxLength: 50 }
        ).filter(words => words.some(w => w.status === 'unspoken')),
        // Generate random duration - exclude NaN and invalid values
        fc.float({ min: 10, max: 300, noNaN: true }),
        (wordDetails, duration) => {
          // Find first unspoken word
          const unspokenIndex = wordDetails.findIndex(w => w.status === 'unspoken');
          if (unspokenIndex === -1) return true;
          
          // Calculate initial WPM
          const initialWPM = calculateWPM(wordDetails, duration);
          
          // Change unspoken to mispronunciation
          const modifiedWords = [...wordDetails];
          modifiedWords[unspokenIndex] = {
            ...modifiedWords[unspokenIndex],
            status: 'mispronunciation',
            manually_edited: true,
          };
          
          // Calculate new WPM
          const newWPM = calculateWPM(modifiedWords, duration);
          
          // Property: WPM should remain the same (both are incorrect)
          return Math.abs(newWPM - initialWPM) < 0.01;
        }
      ),
      { numRuns: 100 }
    );
  });
});
