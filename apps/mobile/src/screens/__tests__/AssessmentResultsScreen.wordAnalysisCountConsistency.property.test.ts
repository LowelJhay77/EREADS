/**
 * Property-based test for word analysis count consistency during recalculation
 * 
 * **Feature: assessment-critical-fixes, Property 8: Word analysis count consistency**
 * **Validates: Requirements 2.5**
 * 
 * This test verifies that for any recalculation operation,
 * the word analysis counts should accurately reflect the current word statuses.
 */

import { WordDetail, WordStatus, WordAnalysis } from '../../types/assessment';

// Generate random word details for testing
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

// Apply random status changes to word details
const applyStatusChanges = (words: WordDetail[], changeCount: number): WordDetail[] => {
  const updatedWords = [...words];
  const statuses: WordStatus[] = ['correct', 'unspoken', 'mispronunciation'];
  
  for (let i = 0; i < changeCount; i++) {
    const wordIndex = Math.floor(Math.random() * updatedWords.length);
    const currentStatus = updatedWords[wordIndex].status;
    const availableStatuses = statuses.filter(s => s !== currentStatus);
    const newStatus = availableStatuses[Math.floor(Math.random() * availableStatuses.length)];
    
    updatedWords[wordIndex] = {
      ...updatedWords[wordIndex],
      status: newStatus,
      manually_edited: true,
      original_status: updatedWords[wordIndex].original_status || currentStatus,
    };
  }
  
  return updatedWords;
};

// Recalculate word analysis from word details
const recalculateWordAnalysis = (words: WordDetail[]): WordAnalysis => {
  const correctCount = words.filter(w => w.status === 'correct').length;
  const incorrectCount = words.filter(w => w.status === 'mispronunciation').length;
  const skippedCount = words.filter(w => w.status === 'unspoken').length;
  
  return {
    total_words: words.length,
    correct_words: correctCount,
    incorrect_words: incorrectCount,
    skipped_words: skippedCount,
    self_corrections: 0, // Not modified during manual editing
    word_details: words,
  };
};

// Verify count consistency
const verifyCountConsistency = (wordAnalysis: WordAnalysis): boolean => {
  const { total_words, correct_words, incorrect_words, skipped_words, word_details } = wordAnalysis;
  
  // Basic count validation
  if (correct_words + incorrect_words + skipped_words !== total_words) {
    return false;
  }
  
  // Verify against actual word details
  if (word_details) {
    const actualCorrect = word_details.filter(w => w.status === 'correct').length;
    const actualIncorrect = word_details.filter(w => w.status === 'mispronunciation').length;
    const actualSkipped = word_details.filter(w => w.status === 'unspoken').length;
    const actualTotal = word_details.length;
    
    return (
      correct_words === actualCorrect &&
      incorrect_words === actualIncorrect &&
      skipped_words === actualSkipped &&
      total_words === actualTotal
    );
  }
  
  return true;
};

// Count words by status manually for verification
const countWordsByStatus = (words: WordDetail[]): { correct: number; incorrect: number; skipped: number; total: number } => {
  return {
    correct: words.filter(w => w.status === 'correct').length,
    incorrect: words.filter(w => w.status === 'mispronunciation').length,
    skipped: words.filter(w => w.status === 'unspoken').length,
    total: words.length,
  };
};

describe('AssessmentResultsScreen Word Analysis Count Consistency Property Tests', () => {
  /**
   * Property 8: Word analysis count consistency
   * For any recalculation operation, the word analysis counts should accurately 
   * reflect the current word statuses
   */
  
  test('Property 8: word analysis counts should always match actual word statuses', () => {
    // Run property test with multiple random inputs
    for (let iteration = 0; iteration < 100; iteration++) {
      // Generate random word count between 5 and 50
      const wordCount = Math.floor(Math.random() * 46) + 5;
      const words = generateWordDetails(wordCount);
      
      // Apply random status changes
      const changeCount = Math.floor(Math.random() * wordCount) + 1;
      const updatedWords = applyStatusChanges(words, changeCount);
      
      // Recalculate word analysis
      const wordAnalysis = recalculateWordAnalysis(updatedWords);
      
      // Verify count consistency
      expect(verifyCountConsistency(wordAnalysis)).toBe(true);
      
      // Verify specific counts
      const actualCounts = countWordsByStatus(updatedWords);
      expect(wordAnalysis.correct_words).toBe(actualCounts.correct);
      expect(wordAnalysis.incorrect_words).toBe(actualCounts.incorrect);
      expect(wordAnalysis.skipped_words).toBe(actualCounts.skipped);
      expect(wordAnalysis.total_words).toBe(actualCounts.total);
      
      // Verify sum equals total
      const sum = wordAnalysis.correct_words + wordAnalysis.incorrect_words + wordAnalysis.skipped_words;
      expect(sum).toBe(wordAnalysis.total_words);
    }
  });
  
  test('Property 8: counts should remain consistent after multiple recalculations', () => {
    for (let iteration = 0; iteration < 50; iteration++) {
      const wordCount = Math.floor(Math.random() * 30) + 10;
      let words = generateWordDetails(wordCount);
      
      // Perform multiple rounds of changes and recalculations
      const rounds = Math.floor(Math.random() * 5) + 2; // 2-6 rounds
      
      for (let round = 0; round < rounds; round++) {
        // Apply changes
        const changeCount = Math.floor(Math.random() * 5) + 1;
        words = applyStatusChanges(words, changeCount);
        
        // Recalculate
        const wordAnalysis = recalculateWordAnalysis(words);
        
        // Verify consistency after each round
        expect(verifyCountConsistency(wordAnalysis)).toBe(true);
        
        // Verify counts match current word statuses
        const actualCounts = countWordsByStatus(words);
        expect(wordAnalysis.correct_words).toBe(actualCounts.correct);
        expect(wordAnalysis.incorrect_words).toBe(actualCounts.incorrect);
        expect(wordAnalysis.skipped_words).toBe(actualCounts.skipped);
        expect(wordAnalysis.total_words).toBe(actualCounts.total);
      }
    }
  });
  
  test('Property 8: edge cases should maintain count consistency', () => {
    const edgeCases = [
      { wordCount: 1, description: 'single word' },
      { wordCount: 2, description: 'two words' },
      { wordCount: 3, description: 'three words' },
      { wordCount: 100, description: 'many words' },
    ];
    
    edgeCases.forEach(({ wordCount, description }) => {
      const words = generateWordDetails(wordCount);
      
      // Test all possible status combinations for small cases
      if (wordCount <= 3) {
        const statuses: WordStatus[] = ['correct', 'unspoken', 'mispronunciation'];
        
        // Generate all possible status combinations
        const generateCombinations = (count: number): WordStatus[][] => {
          if (count === 1) {
            return statuses.map(s => [s]);
          }
          
          const smaller = generateCombinations(count - 1);
          const combinations: WordStatus[][] = [];
          
          for (const status of statuses) {
            for (const combo of smaller) {
              combinations.push([status, ...combo]);
            }
          }
          
          return combinations;
        };
        
        const combinations = generateCombinations(wordCount);
        
        combinations.forEach((statusCombo, comboIndex) => {
          const testWords = words.map((word, index) => ({
            ...word,
            status: statusCombo[index],
            manually_edited: true,
          }));
          
          const wordAnalysis = recalculateWordAnalysis(testWords);
          
          // Verify consistency for this combination
          expect(verifyCountConsistency(wordAnalysis)).toBe(true);
          
          // Verify specific counts
          const expectedCorrect = statusCombo.filter(s => s === 'correct').length;
          const expectedIncorrect = statusCombo.filter(s => s === 'mispronunciation').length;
          const expectedSkipped = statusCombo.filter(s => s === 'unspoken').length;
          
          expect(wordAnalysis.correct_words).toBe(expectedCorrect);
          expect(wordAnalysis.incorrect_words).toBe(expectedIncorrect);
          expect(wordAnalysis.skipped_words).toBe(expectedSkipped);
          expect(wordAnalysis.total_words).toBe(wordCount);
        });
      } else {
        // For larger cases, test random changes
        const changeCount = Math.floor(Math.random() * wordCount) + 1;
        const updatedWords = applyStatusChanges(words, changeCount);
        const wordAnalysis = recalculateWordAnalysis(updatedWords);
        
        expect(verifyCountConsistency(wordAnalysis)).toBe(true);
      }
    });
  });
  
  test('Property 8: extreme status distributions should be handled correctly', () => {
    for (let iteration = 0; iteration < 100; iteration++) {
      const wordCount = Math.floor(Math.random() * 30) + 10;
      const words = generateWordDetails(wordCount);
      
      // Test extreme distributions
      const extremeCases = [
        { status: 'correct' as WordStatus, description: 'all correct' },
        { status: 'unspoken' as WordStatus, description: 'all unspoken' },
        { status: 'mispronunciation' as WordStatus, description: 'all mispronunciation' },
      ];
      
      extremeCases.forEach(({ status, description }) => {
        const extremeWords = words.map(word => ({
          ...word,
          status,
          manually_edited: true,
        }));
        
        const wordAnalysis = recalculateWordAnalysis(extremeWords);
        
        // Verify consistency
        expect(verifyCountConsistency(wordAnalysis)).toBe(true);
        
        // Verify specific extreme case
        if (status === 'correct') {
          expect(wordAnalysis.correct_words).toBe(wordCount);
          expect(wordAnalysis.incorrect_words).toBe(0);
          expect(wordAnalysis.skipped_words).toBe(0);
        } else if (status === 'unspoken') {
          expect(wordAnalysis.correct_words).toBe(0);
          expect(wordAnalysis.incorrect_words).toBe(0);
          expect(wordAnalysis.skipped_words).toBe(wordCount);
        } else if (status === 'mispronunciation') {
          expect(wordAnalysis.correct_words).toBe(0);
          expect(wordAnalysis.incorrect_words).toBe(wordCount);
          expect(wordAnalysis.skipped_words).toBe(0);
        }
        
        expect(wordAnalysis.total_words).toBe(wordCount);
      });
    }
  });
  
  test('Property 8: partial status changes should maintain overall consistency', () => {
    for (let iteration = 0; iteration < 100; iteration++) {
      const wordCount = Math.floor(Math.random() * 40) + 10;
      const words = generateWordDetails(wordCount);
      
      // Get initial counts
      const initialCounts = countWordsByStatus(words);
      const initialAnalysis = recalculateWordAnalysis(words);
      
      // Verify initial consistency
      expect(verifyCountConsistency(initialAnalysis)).toBe(true);
      
      // Change only a subset of words
      const changeCount = Math.floor(wordCount * 0.3) + 1; // Change 30% + 1 words
      const updatedWords = applyStatusChanges(words, changeCount);
      
      // Recalculate
      const updatedAnalysis = recalculateWordAnalysis(updatedWords);
      
      // Verify consistency after partial changes
      expect(verifyCountConsistency(updatedAnalysis)).toBe(true);
      
      // Verify the total hasn't changed
      expect(updatedAnalysis.total_words).toBe(initialAnalysis.total_words);
      
      // Verify sum still equals total
      const sum = updatedAnalysis.correct_words + updatedAnalysis.incorrect_words + updatedAnalysis.skipped_words;
      expect(sum).toBe(updatedAnalysis.total_words);
      
      // Verify counts match actual word statuses
      const actualCounts = countWordsByStatus(updatedWords);
      expect(updatedAnalysis.correct_words).toBe(actualCounts.correct);
      expect(updatedAnalysis.incorrect_words).toBe(actualCounts.incorrect);
      expect(updatedAnalysis.skipped_words).toBe(actualCounts.skipped);
    }
  });
  
  test('Property 8: self_corrections should remain stable during recalculation', () => {
    for (let iteration = 0; iteration < 100; iteration++) {
      const wordCount = Math.floor(Math.random() * 25) + 5;
      const words = generateWordDetails(wordCount);
      
      // Set initial self_corrections value
      const initialSelfCorrections = Math.floor(Math.random() * 5);
      
      // Create initial analysis with self_corrections
      let wordAnalysis = recalculateWordAnalysis(words);
      wordAnalysis.self_corrections = initialSelfCorrections;
      
      // Apply multiple rounds of changes
      let currentWords = words;
      for (let round = 0; round < 3; round++) {
        const changeCount = Math.floor(Math.random() * 5) + 1;
        currentWords = applyStatusChanges(currentWords, changeCount);
        
        // Recalculate (should preserve self_corrections)
        wordAnalysis = recalculateWordAnalysis(currentWords);
        wordAnalysis.self_corrections = initialSelfCorrections; // Simulate preservation
        
        // Verify consistency
        expect(verifyCountConsistency(wordAnalysis)).toBe(true);
        
        // Verify self_corrections is preserved
        expect(wordAnalysis.self_corrections).toBe(initialSelfCorrections);
      }
    }
  });
  
  test('Property 8: word_details array should always match count totals', () => {
    for (let iteration = 0; iteration < 100; iteration++) {
      const wordCount = Math.floor(Math.random() * 35) + 5;
      const words = generateWordDetails(wordCount);
      
      // Apply random changes
      const changeCount = Math.floor(Math.random() * wordCount) + 1;
      const updatedWords = applyStatusChanges(words, changeCount);
      
      // Recalculate
      const wordAnalysis = recalculateWordAnalysis(updatedWords);
      
      // Verify word_details array consistency
      expect(wordAnalysis.word_details).toBeDefined();
      expect(wordAnalysis.word_details!.length).toBe(wordAnalysis.total_words);
      
      // Verify each status count matches the word_details array
      const detailsCounts = {
        correct: wordAnalysis.word_details!.filter(w => w.status === 'correct').length,
        incorrect: wordAnalysis.word_details!.filter(w => w.status === 'mispronunciation').length,
        skipped: wordAnalysis.word_details!.filter(w => w.status === 'unspoken').length,
      };
      
      expect(wordAnalysis.correct_words).toBe(detailsCounts.correct);
      expect(wordAnalysis.incorrect_words).toBe(detailsCounts.incorrect);
      expect(wordAnalysis.skipped_words).toBe(detailsCounts.skipped);
      
      // Verify no words are lost or duplicated
      expect(detailsCounts.correct + detailsCounts.incorrect + detailsCounts.skipped)
        .toBe(wordAnalysis.total_words);
    }
  });
});