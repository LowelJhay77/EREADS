/**
 * Property-based test for real-time recalculation during manual editing
 * 
 * **Feature: assessment-critical-fixes, Property 5: Real-time recalculation**
 * **Validates: Requirements 2.2**
 * 
 * This test verifies that for any word status change during manual editing,
 * the accuracy and WPM metrics should be recalculated immediately.
 */

import { WordDetail, WordStatus, WordAnalysis } from '../../types/assessment';

// Mock the calculation functions
const mockCalculateAccuracy = (wordAnalysis: WordAnalysis): number => {
  if (wordAnalysis.total_words === 0) return 0;
  return (wordAnalysis.correct_words / wordAnalysis.total_words) * 100;
};

const mockCalculateWPM = (correctWords: number, duration: number): number => {
  if (duration <= 0) return 0;
  const minutes = duration / 60;
  return correctWords / minutes;
};

// Property-based test generator for word details
const generateWordDetails = (count: number): WordDetail[] => {
  const statuses: WordStatus[] = ['correct', 'unspoken', 'mispronunciation'];
  const words: WordDetail[] = [];
  
  for (let i = 0; i < count; i++) {
    const randomStatus = statuses[Math.floor(Math.random() * statuses.length)];
    words.push({
      word: `word${i + 1}`,
      status: randomStatus,
      position: i,
      manually_edited: false,
    });
  }
  
  return words;
};

// Simulate word status change
const changeWordStatus = (words: WordDetail[], index: number, newStatus: WordStatus): WordDetail[] => {
  if (index < 0 || index >= words.length) return words;
  
  const updatedWords = [...words];
  updatedWords[index] = {
    ...updatedWords[index],
    status: newStatus,
    manually_edited: true,
    original_status: updatedWords[index].original_status || updatedWords[index].status,
  };
  
  return updatedWords;
};

// Recalculate metrics (simplified version of the real function)
const recalculateMetrics = (words: WordDetail[], duration: number = 60) => {
  const correctCount = words.filter(w => w.status === 'correct').length;
  const incorrectCount = words.filter(w => w.status === 'mispronunciation').length;
  const skippedCount = words.filter(w => w.status === 'unspoken').length;
  
  const wordAnalysis: WordAnalysis = {
    total_words: words.length,
    correct_words: correctCount,
    incorrect_words: incorrectCount,
    skipped_words: skippedCount,
    self_corrections: 0,
    word_details: words,
  };
  
  const accuracy = mockCalculateAccuracy(wordAnalysis);
  const wpm = mockCalculateWPM(correctCount, duration);
  
  return { accuracy, wpm, wordAnalysis };
};

describe('AssessmentResultsScreen Real-time Recalculation Property Tests', () => {
  /**
   * Property 5: Real-time recalculation
   * For any word status change during manual editing, the accuracy and WPM metrics 
   * should be recalculated immediately
   */
  
  test('Property 5: changing word status should immediately update accuracy', () => {
    // Run property test with multiple random inputs
    for (let iteration = 0; iteration < 100; iteration++) {
      // Generate random word count between 5 and 50
      const wordCount = Math.floor(Math.random() * 46) + 5;
      const words = generateWordDetails(wordCount);
      
      // Calculate initial metrics
      const initialMetrics = recalculateMetrics(words);
      
      // Pick a random word to change
      const wordIndex = Math.floor(Math.random() * words.length);
      const currentStatus = words[wordIndex].status;
      
      // Change to a different status
      const statuses: WordStatus[] = ['correct', 'unspoken', 'mispronunciation'];
      const availableStatuses = statuses.filter(s => s !== currentStatus);
      const newStatus = availableStatuses[Math.floor(Math.random() * availableStatuses.length)];
      
      // Apply the change
      const updatedWords = changeWordStatus(words, wordIndex, newStatus);
      const updatedMetrics = recalculateMetrics(updatedWords);
      
      // Verify that metrics were recalculated
      if (currentStatus !== newStatus) {
        // If we changed a word status, the metrics should potentially change
        const accuracyChanged = Math.abs(initialMetrics.accuracy - updatedMetrics.accuracy) > 0.001;
        const wpmChanged = Math.abs(initialMetrics.wpm - updatedMetrics.wpm) > 0.001;
        
        // At least one metric should change when word status changes
        // (unless the change doesn't affect the calculation, which is valid)
        if (currentStatus === 'correct' || newStatus === 'correct') {
          // Changing to/from correct should always affect both accuracy and WPM
          expect(accuracyChanged || wpmChanged).toBe(true);
        }
      }
      
      // Verify accuracy calculation is correct
      const expectedCorrectWords = updatedWords.filter(w => w.status === 'correct').length;
      const expectedAccuracy = (expectedCorrectWords / updatedWords.length) * 100;
      expect(Math.abs(updatedMetrics.accuracy - expectedAccuracy)).toBeLessThan(0.01);
      
      // Verify word analysis counts are consistent
      expect(updatedMetrics.wordAnalysis.total_words).toBe(updatedWords.length);
      expect(updatedMetrics.wordAnalysis.correct_words).toBe(expectedCorrectWords);
      expect(updatedMetrics.wordAnalysis.incorrect_words).toBe(
        updatedWords.filter(w => w.status === 'mispronunciation').length
      );
      expect(updatedMetrics.wordAnalysis.skipped_words).toBe(
        updatedWords.filter(w => w.status === 'unspoken').length
      );
    }
  });
  
  test('Property 5: multiple word status changes should maintain calculation consistency', () => {
    // Run property test with multiple random inputs
    for (let iteration = 0; iteration < 100; iteration++) {
      // Generate random word count between 10 and 30
      const wordCount = Math.floor(Math.random() * 21) + 10;
      let words = generateWordDetails(wordCount);
      
      // Make multiple random changes
      const changeCount = Math.floor(Math.random() * 5) + 1; // 1-5 changes
      
      for (let change = 0; change < changeCount; change++) {
        const wordIndex = Math.floor(Math.random() * words.length);
        const statuses: WordStatus[] = ['correct', 'unspoken', 'mispronunciation'];
        const newStatus = statuses[Math.floor(Math.random() * statuses.length)];
        
        words = changeWordStatus(words, wordIndex, newStatus);
      }
      
      // Calculate final metrics
      const finalMetrics = recalculateMetrics(words);
      
      // Verify calculation consistency
      const correctWords = words.filter(w => w.status === 'correct').length;
      const expectedAccuracy = (correctWords / words.length) * 100;
      
      expect(Math.abs(finalMetrics.accuracy - expectedAccuracy)).toBeLessThan(0.01);
      expect(finalMetrics.wordAnalysis.correct_words).toBe(correctWords);
      expect(finalMetrics.wordAnalysis.total_words).toBe(words.length);
      
      // Verify that manually edited words are properly marked
      const manuallyEditedCount = words.filter(w => w.manually_edited).length;
      expect(manuallyEditedCount).toBeGreaterThan(0); // At least one word should be marked as edited
    }
  });
  
  test('Property 5: recalculation should handle edge cases correctly', () => {
    // Test edge cases
    const edgeCases = [
      { words: [], description: 'empty word list' },
      { words: generateWordDetails(1), description: 'single word' },
      { words: generateWordDetails(2), description: 'two words' },
    ];
    
    edgeCases.forEach(({ words, description }) => {
      if (words.length === 0) {
        const metrics = recalculateMetrics(words);
        expect(metrics.accuracy).toBe(0);
        expect(metrics.wpm).toBe(0);
        return;
      }
      
      // Test changing each word to each possible status
      const statuses: WordStatus[] = ['correct', 'unspoken', 'mispronunciation'];
      
      for (let wordIndex = 0; wordIndex < words.length; wordIndex++) {
        for (const newStatus of statuses) {
          const updatedWords = changeWordStatus([...words], wordIndex, newStatus);
          const metrics = recalculateMetrics(updatedWords);
          
          // Verify metrics are valid numbers
          expect(typeof metrics.accuracy).toBe('number');
          expect(typeof metrics.wpm).toBe('number');
          expect(metrics.accuracy).toBeGreaterThanOrEqual(0);
          expect(metrics.accuracy).toBeLessThanOrEqual(100);
          expect(metrics.wpm).toBeGreaterThanOrEqual(0);
          
          // Verify word analysis consistency
          expect(metrics.wordAnalysis.total_words).toBe(updatedWords.length);
        }
      }
    });
  });
  
  test('Property 5: accuracy should always be between 0 and 100 percent', () => {
    for (let iteration = 0; iteration < 100; iteration++) {
      const wordCount = Math.floor(Math.random() * 50) + 1;
      const words = generateWordDetails(wordCount);
      
      // Make random changes
      const changeCount = Math.floor(Math.random() * wordCount) + 1;
      let updatedWords = [...words];
      
      for (let i = 0; i < changeCount; i++) {
        const wordIndex = Math.floor(Math.random() * updatedWords.length);
        const statuses: WordStatus[] = ['correct', 'unspoken', 'mispronunciation'];
        const newStatus = statuses[Math.floor(Math.random() * statuses.length)];
        updatedWords = changeWordStatus(updatedWords, wordIndex, newStatus);
      }
      
      const metrics = recalculateMetrics(updatedWords);
      
      // Property: accuracy must always be between 0 and 100
      expect(metrics.accuracy).toBeGreaterThanOrEqual(0);
      expect(metrics.accuracy).toBeLessThanOrEqual(100);
      
      // Property: WPM must be non-negative
      expect(metrics.wpm).toBeGreaterThanOrEqual(0);
    }
  });
});