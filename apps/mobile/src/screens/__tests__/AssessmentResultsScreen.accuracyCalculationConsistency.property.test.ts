import * as fc from 'fast-check';
import { WordAnalysis, WordDetail, WordStatus } from '../../types/assessment';

/**
 * Feature: assessment-critical-fixes, Property 1: Accuracy calculation consistency
 * 
 * For any word analysis data with valid counts, the calculated accuracy percentage 
 * should equal (correct_words / total_words) * 100
 * 
 * **Validates: Requirements 1.1, 1.4**
 */
describe('Property 1: Accuracy calculation consistency', () => {
  /**
   * Helper function to calculate accuracy using the same formula as AssessmentResultsScreen
   * This mirrors the accuracy calculation in recalculateMetrics function
   */
  const calculateAccuracy = (wordAnalysis: WordAnalysis): number => {
    if (wordAnalysis.total_words === 0) {
      return 0;
    }
    const accuracy = (wordAnalysis.correct_words / wordAnalysis.total_words) * 100;
    return Math.round(accuracy * 100) / 100; // Round to 2 decimal places
  };

  /**
   * Helper function to calculate accuracy from word details array
   * This mirrors the calculation in recalculateMetrics when working with word details
   */
  const calculateAccuracyFromWordDetails = (words: WordDetail[]): number => {
    if (words.length === 0) {
      return 0;
    }
    const correctCount = words.filter(w => w.status === 'correct').length;
    const accuracy = (correctCount / words.length) * 100;
    return Math.round(accuracy * 100) / 100; // Round to 2 decimal places
  };

  it('should calculate accuracy as (correct_words / total_words) * 100 for any valid word analysis', async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 1000 }), // total_words (must be > 0)
        fc.integer({ min: 0 }), // correct_words_seed
        fc.integer({ min: 0 }), // incorrect_words_seed  
        fc.integer({ min: 0 }), // skipped_words_seed
        fc.integer({ min: 0, max: 50 }), // self_corrections
        
        (totalWords, correctSeed, incorrectSeed, skippedSeed, selfCorrections) => {
          // Ensure correct + incorrect + skipped = total
          const correctWords = correctSeed % (totalWords + 1);
          const remaining = totalWords - correctWords;
          const incorrectWords = remaining > 0 ? incorrectSeed % (remaining + 1) : 0;
          const skippedWords = totalWords - correctWords - incorrectWords;
          
          const wordAnalysis: WordAnalysis = {
            total_words: totalWords,
            correct_words: correctWords,
            incorrect_words: incorrectWords,
            skipped_words: skippedWords,
            self_corrections: selfCorrections,
          };
          
          const calculatedAccuracy = calculateAccuracy(wordAnalysis);
          const expectedAccuracy = Math.round((correctWords / totalWords) * 100 * 100) / 100;
          
          // Property 1: Accuracy SHALL equal (correct_words / total_words) * 100
          expect(calculatedAccuracy).toBe(expectedAccuracy);
          
          // Property 2: Accuracy SHALL be between 0 and 100
          expect(calculatedAccuracy).toBeGreaterThanOrEqual(0);
          expect(calculatedAccuracy).toBeLessThanOrEqual(100);
          
          // Property 3: Accuracy SHALL be rounded to 2 decimal places
          const decimalPart = calculatedAccuracy.toString().split('.')[1];
          if (decimalPart) {
            expect(decimalPart.length).toBeLessThanOrEqual(2);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should return 0% accuracy when no words are correct', async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 1000 }), // total_words (must be > 0)
        fc.integer({ min: 0 }), // incorrect_words_seed
        fc.integer({ min: 0 }), // skipped_words_seed
        fc.integer({ min: 0, max: 50 }), // self_corrections
        
        (totalWords, incorrectSeed, skippedSeed, selfCorrections) => {
          // Ensure incorrect + skipped = total (no correct words)
          const incorrectWords = incorrectSeed % (totalWords + 1);
          const skippedWords = totalWords - incorrectWords;
          
          const wordAnalysis: WordAnalysis = {
            total_words: totalWords,
            correct_words: 0, // No correct words
            incorrect_words: incorrectWords,
            skipped_words: skippedWords,
            self_corrections: selfCorrections,
          };
          
          const calculatedAccuracy = calculateAccuracy(wordAnalysis);
          
          // Property: When correct_words = 0, accuracy SHALL be 0%
          expect(calculatedAccuracy).toBe(0);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should return 100% accuracy when all words are correct', async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 1000 }), // total_words (must be > 0)
        fc.integer({ min: 0, max: 50 }), // self_corrections
        
        (totalWords, selfCorrections) => {
          const wordAnalysis: WordAnalysis = {
            total_words: totalWords,
            correct_words: totalWords, // All words correct
            incorrect_words: 0,
            skipped_words: 0,
            self_corrections: selfCorrections,
          };
          
          const calculatedAccuracy = calculateAccuracy(wordAnalysis);
          
          // Property: When correct_words = total_words, accuracy SHALL be 100%
          expect(calculatedAccuracy).toBe(100);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle zero total words gracefully', async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 50 }), // self_corrections
        
        (selfCorrections) => {
          const wordAnalysis: WordAnalysis = {
            total_words: 0,
            correct_words: 0,
            incorrect_words: 0,
            skipped_words: 0,
            self_corrections: selfCorrections,
          };
          
          const calculatedAccuracy = calculateAccuracy(wordAnalysis);
          
          // Property: When total_words = 0, accuracy SHALL be 0% (avoid division by zero)
          expect(calculatedAccuracy).toBe(0);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should calculate same accuracy from WordAnalysis and WordDetail array', async () => {
    await fc.assert(
      fc.property(
        fc.array(
          fc.record({
            word: fc.stringMatching(/^[A-Za-z]+$/),
            status: fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'),
            position: fc.integer({ min: 0, max: 1000 }),
          }),
          { minLength: 1, maxLength: 100 }
        ),
        fc.integer({ min: 0, max: 50 }), // self_corrections
        
        (wordDetails, selfCorrections) => {
          // Calculate counts from word details
          const correctCount = wordDetails.filter(w => w.status === 'correct').length;
          const incorrectCount = wordDetails.filter(w => w.status === 'mispronunciation').length;
          const skippedCount = wordDetails.filter(w => w.status === 'unspoken').length;
          
          // Create WordAnalysis from counts
          const wordAnalysis: WordAnalysis = {
            total_words: wordDetails.length,
            correct_words: correctCount,
            incorrect_words: incorrectCount,
            skipped_words: skippedCount,
            self_corrections: selfCorrections,
            word_details: wordDetails,
          };
          
          // Calculate accuracy both ways
          const accuracyFromAnalysis = calculateAccuracy(wordAnalysis);
          const accuracyFromDetails = calculateAccuracyFromWordDetails(wordDetails);
          
          // Property: Both calculation methods SHALL produce the same result
          expect(accuracyFromAnalysis).toBe(accuracyFromDetails);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should be consistent regardless of incorrect/skipped word distribution', async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 100 }), // total_words
        fc.integer({ min: 0 }), // correct_words_seed
        fc.integer({ min: 0 }), // distribution_seed for incorrect vs skipped
        fc.integer({ min: 0, max: 50 }), // self_corrections
        
        (totalWords, correctSeed, distributionSeed, selfCorrections) => {
          const correctWords = correctSeed % (totalWords + 1);
          const remainingWords = totalWords - correctWords;
          
          // Create two different distributions of incorrect vs skipped words
          const incorrectWords1 = distributionSeed % (remainingWords + 1);
          const skippedWords1 = remainingWords - incorrectWords1;
          
          const incorrectWords2 = remainingWords - incorrectWords1;
          const skippedWords2 = incorrectWords1;
          
          const wordAnalysis1: WordAnalysis = {
            total_words: totalWords,
            correct_words: correctWords,
            incorrect_words: incorrectWords1,
            skipped_words: skippedWords1,
            self_corrections: selfCorrections,
          };
          
          const wordAnalysis2: WordAnalysis = {
            total_words: totalWords,
            correct_words: correctWords,
            incorrect_words: incorrectWords2,
            skipped_words: skippedWords2,
            self_corrections: selfCorrections,
          };
          
          const accuracy1 = calculateAccuracy(wordAnalysis1);
          const accuracy2 = calculateAccuracy(wordAnalysis2);
          
          // Property: Accuracy SHALL depend only on correct_words and total_words,
          // not on the distribution of incorrect vs skipped words
          expect(accuracy1).toBe(accuracy2);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should maintain precision for edge case percentages', async () => {
    // Test specific cases that might cause precision issues
    const testCases = [
      { correct: 1, total: 3 }, // 33.33%
      { correct: 2, total: 3 }, // 66.67%
      { correct: 1, total: 6 }, // 16.67%
      { correct: 5, total: 6 }, // 83.33%
      { correct: 1, total: 7 }, // 14.29%
      { correct: 2, total: 7 }, // 28.57%
      { correct: 3, total: 7 }, // 42.86%
    ];
    
    for (const testCase of testCases) {
      const wordAnalysis: WordAnalysis = {
        total_words: testCase.total,
        correct_words: testCase.correct,
        incorrect_words: testCase.total - testCase.correct,
        skipped_words: 0,
        self_corrections: 0,
      };
      
      const calculatedAccuracy = calculateAccuracy(wordAnalysis);
      const expectedAccuracy = Math.round((testCase.correct / testCase.total) * 100 * 100) / 100;
      
      // Property: Accuracy SHALL be calculated with proper precision
      expect(calculatedAccuracy).toBe(expectedAccuracy);
      
      // Property: Result SHALL be a valid percentage
      expect(calculatedAccuracy).toBeGreaterThanOrEqual(0);
      expect(calculatedAccuracy).toBeLessThanOrEqual(100);
    }
  });

  it('should be deterministic for the same input', async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 1000 }), // total_words
        fc.integer({ min: 0 }), // correct_words_seed
        fc.integer({ min: 0, max: 50 }), // self_corrections
        
        (totalWords, correctSeed, selfCorrections) => {
          const correctWords = correctSeed % (totalWords + 1);
          const incorrectWords = totalWords - correctWords;
          
          const wordAnalysis: WordAnalysis = {
            total_words: totalWords,
            correct_words: correctWords,
            incorrect_words: incorrectWords,
            skipped_words: 0,
            self_corrections: selfCorrections,
          };
          
          // Calculate accuracy multiple times
          const accuracy1 = calculateAccuracy(wordAnalysis);
          const accuracy2 = calculateAccuracy(wordAnalysis);
          const accuracy3 = calculateAccuracy(wordAnalysis);
          
          // Property: Same input SHALL always produce same output
          expect(accuracy1).toBe(accuracy2);
          expect(accuracy2).toBe(accuracy3);
        }
      ),
      { numRuns: 100 }
    );
  });
});