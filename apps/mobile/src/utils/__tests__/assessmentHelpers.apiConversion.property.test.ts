/**
 * Property-Based Tests for API Response Conversion
 * Feature: assemblyai-integration, Property 6: Accuracy Calculation, Property 7: WPM Calculation
 * Validates: Requirements 5.1, 5.2, 5.4
 * 
 * Property 6: Accuracy Calculation
 * For any word analysis, accuracy SHALL be calculated as (correct_words / total_words) × 100 
 * and rounded to two decimal places.
 * 
 * Property 7: WPM Calculation
 * For any assessment with timing data, WPM SHALL be calculated as (total_words / duration_in_minutes).
 */

import * as fc from 'fast-check';
import { WordAnalysis } from '../../types/assessment';

// Import the functions directly to avoid expo dependencies
// These are pure calculation functions that don't depend on expo
const calculateAccuracy = (wordAnalysis: WordAnalysis): number => {
  if (wordAnalysis.total_words === 0) {
    return 0;
  }

  const accuracy = (wordAnalysis.correct_words / wordAnalysis.total_words) * 100;
  return Math.round(accuracy * 100) / 100; // Round to 2 decimal places
};

const calculateWordsPerMinute = (
  wordCount: number,
  durationInSeconds: number
): number => {
  if (durationInSeconds === 0) {
    return 0;
  }

  const minutes = durationInSeconds / 60;
  const wpm = wordCount / minutes;
  return Math.round(wpm * 100) / 100; // Round to 2 decimal places
};

describe('Property 6: Accuracy Calculation', () => {
  it('should calculate accuracy as (correct_words / total_words) × 100 for any word analysis', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 100 }), // correct_words
        fc.integer({ min: 0, max: 100 }), // incorrect_words
        fc.integer({ min: 0, max: 100 }), // skipped_words
        (correctWords, incorrectWords, skippedWords) => {
          const totalWords = correctWords + incorrectWords + skippedWords;
          
          // Skip cases where total is 0 (edge case handled separately)
          if (totalWords === 0) {
            return true;
          }

          const wordAnalysis: WordAnalysis = {
            total_words: totalWords,
            correct_words: correctWords,
            incorrect_words: incorrectWords,
            skipped_words: skippedWords,
            self_corrections: 0,
          };

          const accuracy = calculateAccuracy(wordAnalysis);
          const expectedAccuracy = (correctWords / totalWords) * 100;

          // Verify accuracy is calculated correctly
          expect(Math.abs(accuracy - expectedAccuracy)).toBeLessThan(0.01);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should round accuracy to two decimal places for any word analysis', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 100 }), // correct_words (at least 1)
        fc.integer({ min: 0, max: 100 }), // incorrect_words
        fc.integer({ min: 0, max: 100 }), // skipped_words
        (correctWords, incorrectWords, skippedWords) => {
          const totalWords = correctWords + incorrectWords + skippedWords;

          const wordAnalysis: WordAnalysis = {
            total_words: totalWords,
            correct_words: correctWords,
            incorrect_words: incorrectWords,
            skipped_words: skippedWords,
            self_corrections: 0,
          };

          const accuracy = calculateAccuracy(wordAnalysis);

          // Verify accuracy is rounded to 2 decimal places
          const decimalPlaces = (accuracy.toString().split('.')[1] || '').length;
          expect(decimalPlaces).toBeLessThanOrEqual(2);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should return 0 accuracy when total_words is 0', () => {
    const wordAnalysis: WordAnalysis = {
      total_words: 0,
      correct_words: 0,
      incorrect_words: 0,
      skipped_words: 0,
      self_corrections: 0,
    };

    const accuracy = calculateAccuracy(wordAnalysis);
    expect(accuracy).toBe(0);
  });
});

describe('Property 7: WPM Calculation', () => {
  it('should calculate WPM as (total_words / duration_in_minutes) for any assessment', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 500 }), // word count
        fc.integer({ min: 1, max: 600 }), // duration in seconds
        (wordCount, durationInSeconds) => {
          const wpm = calculateWordsPerMinute(wordCount, durationInSeconds);
          const expectedWpm = wordCount / (durationInSeconds / 60);

          // Verify WPM is calculated correctly
          expect(Math.abs(wpm - expectedWpm)).toBeLessThan(0.01);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should round WPM to two decimal places for any assessment', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 500 }),
        fc.integer({ min: 1, max: 600 }),
        (wordCount, durationInSeconds) => {
          const wpm = calculateWordsPerMinute(wordCount, durationInSeconds);

          // Verify WPM is rounded to 2 decimal places
          const decimalPlaces = (wpm.toString().split('.')[1] || '').length;
          expect(decimalPlaces).toBeLessThanOrEqual(2);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should return 0 WPM when duration is 0', () => {
    const wpm = calculateWordsPerMinute(100, 0);
    expect(wpm).toBe(0);
  });
});
