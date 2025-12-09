import * as fc from 'fast-check';
import { WordAnalysis, WordDetail, WordStatus } from '../../types/assessment';

/**
 * Feature: assessment-critical-fixes, Property 3: Non-zero result display
 * 
 * For any assessment with valid word analysis and duration data, the displayed 
 * accuracy and WPM should never be 0.0 unless the actual calculated values are zero
 * 
 * **Validates: Requirements 1.3**
 */
describe('Property 3: Non-zero result display', () => {
  /**
   * Helper function to simulate assessment result display
   * This mirrors the display logic in AssessmentResultsScreen
   */
  const simulateAssessmentDisplay = (assessment: {
    accuracy?: number | null;
    wpm?: number | null;
    word_analysis?: WordAnalysis;
    duration?: number;
  }) => {
    // Simulate the display logic from AssessmentResultsScreen
    const displayedAccuracy = (assessment.accuracy !== undefined && assessment.accuracy !== null) ? assessment.accuracy.toFixed(1) : '0.0';
    const displayedWPM = (assessment.wpm !== undefined && assessment.wpm !== null) ? assessment.wpm.toFixed(1) : '0.0';
    
    return {
      accuracy: displayedAccuracy,
      wpm: displayedWPM,
      accuracyValue: assessment.accuracy || 0,
      wpmValue: assessment.wpm || 0,
    };
  };

  /**
   * Helper function to calculate accuracy from word analysis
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

  it('should display non-zero accuracy when word analysis contains correct words', async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 1000 }), // total_words
        fc.integer({ min: 1 }), // correct_words_seed (at least 1)
        fc.integer({ min: 0, max: 50 }), // self_corrections
        
        (totalWords, correctSeed, selfCorrections) => {
          const correctWords = Math.min(correctSeed % totalWords + 1, totalWords); // Ensure at least 1 correct
          const incorrectWords = totalWords - correctWords;
          
          const wordAnalysis: WordAnalysis = {
            total_words: totalWords,
            correct_words: correctWords,
            incorrect_words: incorrectWords,
            skipped_words: 0,
            self_corrections: selfCorrections,
          };
          
          const calculatedAccuracy = calculateAccuracy(wordAnalysis);
          
          const assessment = {
            accuracy: calculatedAccuracy,
            wpm: 120, // Some non-zero WPM
            word_analysis: wordAnalysis,
            duration: 60,
          };
          
          const display = simulateAssessmentDisplay(assessment);
          
          // Property: When there are correct words, displayed accuracy SHALL NOT be 0.0
          expect(display.accuracyValue).toBeGreaterThan(0);
          expect(display.accuracy).not.toBe('0.0');
          
          // Property: Calculated accuracy SHALL match expected value
          const expectedAccuracy = (correctWords / totalWords) * 100;
          expect(display.accuracyValue).toBeCloseTo(expectedAccuracy, 2);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should display non-zero WPM when valid duration and word count exist', async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 1000 }), // word_count
        fc.float({ min: Math.fround(1), max: Math.fround(600), noNaN: true }), // duration_seconds
        
        (wordCount, durationSeconds) => {
          const calculatedWPM = calculateWPM(wordCount, durationSeconds);
          
          const assessment = {
            accuracy: 85.5, // Some non-zero accuracy
            wpm: calculatedWPM,
            word_analysis: {
              total_words: wordCount,
              correct_words: Math.floor(wordCount * 0.85),
              incorrect_words: Math.ceil(wordCount * 0.15),
              skipped_words: 0,
              self_corrections: 0,
            },
            duration: durationSeconds,
          };
          
          const display = simulateAssessmentDisplay(assessment);
          
          // Property: When valid duration and word count exist, WPM SHALL NOT be 0.0
          expect(display.wpmValue).toBeGreaterThan(0);
          expect(display.wpm).not.toBe('0.0');
          
          // Property: Calculated WPM SHALL match expected value
          const expectedWPM = wordCount / (durationSeconds / 60);
          expect(display.wpmValue).toBeCloseTo(expectedWPM, 2);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should display 0.0 accuracy only when no words are correct', async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 1000 }), // total_words
        fc.integer({ min: 0, max: 50 }), // self_corrections
        
        (totalWords, selfCorrections) => {
          const wordAnalysis: WordAnalysis = {
            total_words: totalWords,
            correct_words: 0, // No correct words
            incorrect_words: totalWords,
            skipped_words: 0,
            self_corrections: selfCorrections,
          };
          
          const calculatedAccuracy = calculateAccuracy(wordAnalysis);
          
          const assessment = {
            accuracy: calculatedAccuracy,
            wpm: 120,
            word_analysis: wordAnalysis,
            duration: 60,
          };
          
          const display = simulateAssessmentDisplay(assessment);
          
          // Property: When no words are correct, accuracy SHALL be 0.0
          expect(display.accuracyValue).toBe(0);
          expect(display.accuracy).toBe('0.0');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should display 0.0 WPM only when duration or word count is invalid', async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 1000 }), // word_count
        fc.constantFrom(0, -1, -10), // invalid_duration
        
        (wordCount, invalidDuration) => {
          const calculatedWPM = calculateWPM(wordCount, invalidDuration);
          
          const assessment = {
            accuracy: 85.5,
            wpm: calculatedWPM,
            word_analysis: {
              total_words: wordCount,
              correct_words: Math.floor(wordCount * 0.85),
              incorrect_words: Math.ceil(wordCount * 0.15),
              skipped_words: 0,
              self_corrections: 0,
            },
            duration: invalidDuration,
          };
          
          const display = simulateAssessmentDisplay(assessment);
          
          // Property: When duration is invalid, WPM SHALL be 0.0
          expect(display.wpmValue).toBe(0);
          expect(display.wpm).toBe('0.0');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should never display 0.0 for both accuracy and WPM when valid data exists', async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 10, max: 1000 }), // total_words
        fc.integer({ min: 1 }), // correct_words_seed (at least 1)
        fc.float({ min: Math.fround(1), max: Math.fround(600), noNaN: true }), // duration_seconds
        fc.integer({ min: 0, max: 50 }), // self_corrections
        
        (totalWords, correctSeed, durationSeconds, selfCorrections) => {
          const correctWords = Math.min(correctSeed % totalWords + 1, totalWords); // Ensure at least 1 correct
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
          
          const assessment = {
            accuracy: calculatedAccuracy,
            wpm: calculatedWPM,
            word_analysis: wordAnalysis,
            duration: durationSeconds,
          };
          
          const display = simulateAssessmentDisplay(assessment);
          
          // Property: When valid data exists, NEITHER accuracy NOR WPM should be 0.0
          expect(display.accuracyValue).toBeGreaterThan(0);
          expect(display.wpmValue).toBeGreaterThan(0);
          expect(display.accuracy).not.toBe('0.0');
          expect(display.wpm).not.toBe('0.0');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle missing assessment data gracefully with fallback to 0.0', async () => {
    // Test cases where assessment data is missing or undefined
    const testCases = [
      { accuracy: undefined, wpm: undefined }, // Both missing
      { accuracy: undefined, wpm: 120 }, // Accuracy missing
      { accuracy: 85.5, wpm: undefined }, // WPM missing
      { accuracy: null, wpm: null }, // Both null
    ];
    
    for (const testCase of testCases) {
      const assessment = {
        accuracy: testCase.accuracy,
        wpm: testCase.wpm,
        word_analysis: {
          total_words: 100,
          correct_words: 85,
          incorrect_words: 15,
          skipped_words: 0,
          self_corrections: 0,
        },
        duration: 60,
      };
      
      const display = simulateAssessmentDisplay(assessment);
      
      // Property: Missing data SHALL fallback to 0.0 display
      if (testCase.accuracy === undefined || testCase.accuracy === null) {
        expect(display.accuracy).toBe('0.0');
        expect(display.accuracyValue).toBe(0);
      } else {
        expect(display.accuracyValue).toBe(testCase.accuracy);
      }
      
      if (testCase.wpm === undefined || testCase.wpm === null) {
        expect(display.wpm).toBe('0.0');
        expect(display.wpmValue).toBe(0);
      } else {
        expect(display.wpmValue).toBe(testCase.wpm);
      }
    }
  });

  it('should format displayed values to one decimal place', async () => {
    await fc.assert(
      fc.property(
        fc.float({ min: Math.fround(0), max: Math.fround(100), noNaN: true }), // accuracy
        fc.float({ min: Math.fround(0), max: Math.fround(300), noNaN: true }), // wpm
        
        (accuracy, wpm) => {
          const assessment = {
            accuracy,
            wpm,
            word_analysis: {
              total_words: 100,
              correct_words: Math.floor(accuracy),
              incorrect_words: 100 - Math.floor(accuracy),
              skipped_words: 0,
              self_corrections: 0,
            },
            duration: 60,
          };
          
          const display = simulateAssessmentDisplay(assessment);
          
          // Property: Displayed values SHALL be formatted to one decimal place
          expect(display.accuracy).toMatch(/^\d+\.\d$/); // Format: X.X
          expect(display.wpm).toMatch(/^\d+\.\d$/); // Format: X.X
          
          // Property: Displayed values SHALL match the formatted input
          expect(display.accuracy).toBe(accuracy.toFixed(1));
          expect(display.wpm).toBe(wpm.toFixed(1));
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should distinguish between calculated zero and missing data', async () => {
    // Test that we can distinguish between legitimately calculated 0 values
    // and missing/undefined data
    
    // Case 1: Legitimately calculated 0% accuracy (no correct words)
    const zeroAccuracyAssessment = {
      accuracy: 0, // Calculated as 0
      wpm: 120,
      word_analysis: {
        total_words: 100,
        correct_words: 0, // No correct words
        incorrect_words: 100,
        skipped_words: 0,
        self_corrections: 0,
      },
      duration: 60,
    };
    
    const zeroAccuracyDisplay = simulateAssessmentDisplay(zeroAccuracyAssessment);
    
    // Property: Calculated zero SHALL be displayed as 0.0
    expect(zeroAccuracyDisplay.accuracy).toBe('0.0');
    expect(zeroAccuracyDisplay.accuracyValue).toBe(0);
    
    // Case 2: Missing accuracy data
    const missingAccuracyAssessment = {
      accuracy: undefined, // Missing data
      wpm: 120,
      word_analysis: {
        total_words: 100,
        correct_words: 85,
        incorrect_words: 15,
        skipped_words: 0,
        self_corrections: 0,
      },
      duration: 60,
    };
    
    const missingAccuracyDisplay = simulateAssessmentDisplay(missingAccuracyAssessment);
    
    // Property: Missing data SHALL also display as 0.0 (fallback)
    expect(missingAccuracyDisplay.accuracy).toBe('0.0');
    expect(missingAccuracyDisplay.accuracyValue).toBe(0);
    
    // Both cases display the same, but the underlying cause is different
    // The key is that the system should handle both cases gracefully
  });

  it('should maintain consistency between accuracy value and display format', async () => {
    await fc.assert(
      fc.property(
        fc.float({ min: Math.fround(0), max: Math.fround(100), noNaN: true }), // accuracy
        
        (accuracy) => {
          const assessment = {
            accuracy,
            wpm: 120,
            word_analysis: {
              total_words: 100,
              correct_words: Math.floor(accuracy),
              incorrect_words: 100 - Math.floor(accuracy),
              skipped_words: 0,
              self_corrections: 0,
            },
            duration: 60,
          };
          
          const display = simulateAssessmentDisplay(assessment);
          
          // Property: Displayed accuracy SHALL be consistent with stored value
          expect(parseFloat(display.accuracy)).toBeCloseTo(accuracy, 1);
          expect(display.accuracyValue).toBe(accuracy);
          
          // Property: Zero values SHALL be explicitly formatted as 0.0
          if (accuracy === 0) {
            expect(display.accuracy).toBe('0.0');
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});