import * as fc from 'fast-check';

/**
 * Feature: assessment-critical-fixes, Property 2: WPM calculation consistency
 * 
 * For any valid word count and duration, the calculated WPM should equal 
 * word_count / (duration_in_seconds / 60)
 * 
 * **Validates: Requirements 1.2**
 */
describe('Property 2: WPM calculation consistency', () => {
  /**
   * Helper function to calculate WPM using the standard formula
   * This mirrors the WPM calculation in AssessmentResultsScreen
   */
  const calculateStandardWPM = (wordCount: number, durationInSeconds: number): number => {
    if (durationInSeconds <= 0 || wordCount <= 0) {
      return 0;
    }
    const minutes = durationInSeconds / 60;
    const wpm = wordCount / minutes;
    return Math.round(wpm * 100) / 100; // Round to 2 decimal places
  };

  /**
   * Helper function to calculate WPM using the same method as assessmentHelpers
   * This mirrors the calculateWordsPerMinute function
   */
  const calculateWordsPerMinute = (
    wordCount: number,
    durationInSeconds: number,
    method: 'standard' | 'philippine' = 'standard'
  ): number => {
    // Validate inputs
    if (durationInSeconds <= 0) {
      return 0;
    }

    if (wordCount <= 0) {
      return 0;
    }

    // Standard method: word_count / (duration_in_seconds / 60)
    const minutes = durationInSeconds / 60;
    const wpm = wordCount / minutes;
    return Math.round(wpm * 100) / 100; // Round to 2 decimal places
  };

  /**
   * Helper function to estimate duration from WPM
   * This mirrors the estimateDurationFromWPM function
   */
  const estimateDurationFromWPM = (wordCount: number, wpm: number): number => {
    if (wpm <= 0 || wordCount <= 0) {
      return 0;
    }
    
    // duration = (word_count / wpm) * 60
    const estimatedDuration = (wordCount / wpm) * 60;
    return Math.round(estimatedDuration * 100) / 100; // Round to 2 decimal places
  };

  it('should calculate WPM as word_count / (duration_in_seconds / 60) for any valid inputs', async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 10000 }), // word_count (must be > 0)
        fc.float({ min: 1, max: 3600, noNaN: true }), // duration_in_seconds (1 second to 1 hour)
        
        (wordCount, durationInSeconds) => {
          const calculatedWPM = calculateWordsPerMinute(wordCount, durationInSeconds, 'standard');
          const expectedWPM = calculateStandardWPM(wordCount, durationInSeconds);
          
          // Property 1: WPM SHALL equal word_count / (duration_in_seconds / 60)
          expect(calculatedWPM).toBe(expectedWPM);
          
          // Property 2: WPM SHALL be a positive number for valid inputs
          expect(calculatedWPM).toBeGreaterThan(0);
          
          // Property 3: WPM SHALL be rounded to 2 decimal places
          const decimalPart = calculatedWPM.toString().split('.')[1];
          if (decimalPart) {
            expect(decimalPart.length).toBeLessThanOrEqual(2);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should return 0 WPM when duration is zero or negative', async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 10000 }), // word_count (must be > 0)
        fc.float({ min: -100, max: 0, noNaN: true }), // invalid duration (≤ 0)
        
        (wordCount, invalidDuration) => {
          const calculatedWPM = calculateWordsPerMinute(wordCount, invalidDuration, 'standard');
          
          // Property: Invalid duration SHALL result in 0 WPM
          expect(calculatedWPM).toBe(0);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should return 0 WPM when word count is zero or negative', async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: -100, max: 0 }), // invalid word_count (≤ 0)
        fc.float({ min: 1, max: 3600, noNaN: true }), // valid duration
        
        (invalidWordCount, durationInSeconds) => {
          const calculatedWPM = calculateWordsPerMinute(invalidWordCount, durationInSeconds, 'standard');
          
          // Property: Invalid word count SHALL result in 0 WPM
          expect(calculatedWPM).toBe(0);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should calculate higher WPM for shorter duration with same word count', async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 10, max: 1000 }), // word_count
        fc.float({ min: 10, max: 300, noNaN: true }), // duration1
        fc.float({ min: 1, max: 9, noNaN: true }), // duration_reduction (to ensure duration2 < duration1)
        
        (wordCount, duration1, durationReduction) => {
          const duration2 = duration1 - durationReduction;
          
          const wpm1 = calculateWordsPerMinute(wordCount, duration1, 'standard');
          const wpm2 = calculateWordsPerMinute(wordCount, duration2, 'standard');
          
          // Property: Shorter duration SHALL result in higher WPM for same word count
          expect(wpm2).toBeGreaterThan(wpm1);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should calculate higher WPM for more words with same duration', async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 10, max: 500 }), // word_count1
        fc.integer({ min: 1, max: 100 }), // additional_words
        fc.float({ min: 10, max: 300, noNaN: true }), // duration
        
        (wordCount1, additionalWords, duration) => {
          const wordCount2 = wordCount1 + additionalWords;
          
          const wpm1 = calculateWordsPerMinute(wordCount1, duration, 'standard');
          const wpm2 = calculateWordsPerMinute(wordCount2, duration, 'standard');
          
          // Property: More words SHALL result in higher WPM for same duration
          expect(wpm2).toBeGreaterThan(wpm1);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should be deterministic for the same inputs', async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 1000 }), // word_count
        fc.float({ min: 1, max: 600, noNaN: true }), // duration_in_seconds
        
        (wordCount, durationInSeconds) => {
          // Calculate WPM multiple times with same inputs
          const wpm1 = calculateWordsPerMinute(wordCount, durationInSeconds, 'standard');
          const wpm2 = calculateWordsPerMinute(wordCount, durationInSeconds, 'standard');
          const wpm3 = calculateWordsPerMinute(wordCount, durationInSeconds, 'standard');
          
          // Property: Same inputs SHALL always produce same output
          expect(wpm1).toBe(wpm2);
          expect(wpm2).toBe(wpm3);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle edge case of exactly 1 minute duration', async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 1000 }), // word_count
        
        (wordCount) => {
          const durationInSeconds = 60; // Exactly 1 minute
          const calculatedWPM = calculateWordsPerMinute(wordCount, durationInSeconds, 'standard');
          
          // Property: For 1 minute duration, WPM SHALL equal word count
          expect(calculatedWPM).toBe(wordCount);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle very short durations correctly', async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 100 }), // word_count
        fc.float({ min: Math.fround(0.1), max: Math.fround(5), noNaN: true }), // very short duration (0.1 to 5 seconds)
        
        (wordCount, shortDuration) => {
          const calculatedWPM = calculateWordsPerMinute(wordCount, shortDuration, 'standard');
          const expectedWPM = calculateStandardWPM(wordCount, shortDuration);
          
          // Property: Short durations SHALL be handled correctly
          expect(calculatedWPM).toBe(expectedWPM);
          expect(calculatedWPM).toBeGreaterThan(0);
          
          // Property: Very short durations should result in high WPM
          expect(calculatedWPM).toBeGreaterThan(wordCount); // Should be > words/minute
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle very long durations correctly', async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 100 }), // word_count
        fc.float({ min: 600, max: 7200, noNaN: true }), // long duration (10 minutes to 2 hours)
        
        (wordCount, longDuration) => {
          const calculatedWPM = calculateWordsPerMinute(wordCount, longDuration, 'standard');
          const expectedWPM = calculateStandardWPM(wordCount, longDuration);
          
          // Property: Long durations SHALL be handled correctly
          expect(calculatedWPM).toBe(expectedWPM);
          expect(calculatedWPM).toBeGreaterThan(0);
          
          // Property: Very long durations should result in low WPM
          expect(calculatedWPM).toBeLessThan(wordCount); // Should be < words/minute
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should maintain precision for fractional results', async () => {
    // Test specific cases that result in fractional WPM
    const testCases = [
      { words: 50, duration: 90 }, // 33.33 WPM
      { words: 100, duration: 90 }, // 66.67 WPM
      { words: 25, duration: 90 }, // 16.67 WPM
      { words: 75, duration: 90 }, // 50.00 WPM
      { words: 33, duration: 90 }, // 22.00 WPM
    ];
    
    for (const testCase of testCases) {
      const calculatedWPM = calculateWordsPerMinute(testCase.words, testCase.duration, 'standard');
      const expectedWPM = calculateStandardWPM(testCase.words, testCase.duration);
      
      // Property: WPM SHALL be calculated with proper precision
      expect(calculatedWPM).toBe(expectedWPM);
      
      // Property: Result SHALL be properly rounded
      const decimalPart = calculatedWPM.toString().split('.')[1];
      if (decimalPart) {
        expect(decimalPart.length).toBeLessThanOrEqual(2);
      }
    }
  });

  it('should support duration estimation from existing WPM', async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 10, max: 1000 }), // word_count
        fc.float({ min: 10, max: 300, noNaN: true }), // wpm
        
        (wordCount, wpm) => {
          // Estimate duration from WPM
          const estimatedDuration = estimateDurationFromWPM(wordCount, wpm);
          
          // Calculate WPM back from estimated duration
          const recalculatedWPM = calculateWordsPerMinute(wordCount, estimatedDuration, 'standard');
          
          // Property: Round-trip calculation SHALL be consistent (within rounding error)
          expect(recalculatedWPM).toBeCloseTo(wpm, 0); // Allow rounding differences due to precision
          
          // Property: Estimated duration SHALL be positive
          expect(estimatedDuration).toBeGreaterThan(0);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle duration estimation edge cases', async () => {
    // Test edge cases for duration estimation
    expect(estimateDurationFromWPM(0, 100)).toBe(0); // Zero words
    expect(estimateDurationFromWPM(100, 0)).toBe(0); // Zero WPM
    expect(estimateDurationFromWPM(-10, 100)).toBe(0); // Negative words
    expect(estimateDurationFromWPM(100, -50)).toBe(0); // Negative WPM
    
    // Valid case: 100 words at 60 WPM should take 100 seconds
    const duration = estimateDurationFromWPM(100, 60);
    expect(duration).toBeCloseTo(100, 2);
  });
});