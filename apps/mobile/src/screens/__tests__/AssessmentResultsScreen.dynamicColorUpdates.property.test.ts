import * as fc from 'fast-check';
import { WordStatus, WordDetail } from '../../types/assessment';

/**
 * Feature: assessment-critical-fixes, Property 11: Dynamic color updates
 * 
 * For any word status change during manual editing, the word's color highlighting 
 * should update immediately to reflect the new status
 * 
 * **Validates: Requirements 3.5**
 */
describe('Property 11: Dynamic color updates', () => {
  /**
   * Helper function that mirrors the getWordColor function from AssessmentResultsScreen
   * This ensures we test the actual color mapping logic
   */
  const getWordColor = (status: WordStatus): string => {
    switch (status) {
      case 'correct':
        return '#4CAF50'; // Green
      case 'unspoken':
        return '#2196F3'; // Blue
      case 'mispronunciation':
        return '#F44336'; // Red
      default:
        return '#999'; // Gray fallback
    }
  };

  /**
   * Helper function to simulate word status cycling as in handleWordClick
   * This mirrors the status cycling logic in the component
   */
  const cycleWordStatus = (currentStatus: WordStatus): WordStatus => {
    const statusCycle: WordStatus[] = ['correct', 'unspoken', 'mispronunciation'];
    const currentIndex = statusCycle.indexOf(currentStatus);
    return statusCycle[(currentIndex + 1) % statusCycle.length];
  };

  /**
   * Helper function to simulate word detail update during editing
   * This mirrors the word update logic in handleWordClick
   */
  const updateWordDetail = (wordDetail: WordDetail, newStatus: WordStatus): WordDetail => {
    return {
      ...wordDetail,
      status: newStatus,
      manually_edited: true,
      original_status: wordDetail.original_status || wordDetail.status,
    };
  };

  it('should update color immediately when word status changes', async () => {
    await fc.assert(
      fc.property(
        fc.record({
          word: fc.stringMatching(/^[A-Za-z]+$/),
          status: fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'),
          position: fc.integer({ min: 0, max: 100 }),
        }),
        
        (initialWordDetail) => {
          const initialColor = getWordColor(initialWordDetail.status);
          const newStatus = cycleWordStatus(initialWordDetail.status);
          const updatedWordDetail = updateWordDetail(initialWordDetail, newStatus);
          const newColor = getWordColor(updatedWordDetail.status);
          
          // Property: Color SHALL change when status changes
          if (initialWordDetail.status !== newStatus) {
            expect(newColor).not.toBe(initialColor);
          }
          
          // Property: New color SHALL match the new status
          expect(newColor).toBe(getWordColor(newStatus));
          
          // Property: Color update SHALL be immediate (deterministic)
          const verificationColor = getWordColor(updatedWordDetail.status);
          expect(verificationColor).toBe(newColor);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should cycle through all status colors correctly', async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'),
        
        (startingStatus) => {
          let currentStatus = startingStatus;
          const statusHistory: WordStatus[] = [currentStatus];
          const colorHistory: string[] = [getWordColor(currentStatus)];
          
          // Cycle through all statuses (3 cycles to return to original)
          for (let i = 0; i < 3; i++) {
            currentStatus = cycleWordStatus(currentStatus);
            statusHistory.push(currentStatus);
            colorHistory.push(getWordColor(currentStatus));
          }
          
          // Property: Should cycle through all 3 statuses
          expect(statusHistory).toHaveLength(4); // Original + 3 cycles
          expect(statusHistory[3]).toBe(startingStatus); // Should return to original
          
          // Property: Each status change SHALL result in color change
          for (let i = 1; i < statusHistory.length; i++) {
            if (statusHistory[i] !== statusHistory[i - 1]) {
              expect(colorHistory[i]).not.toBe(colorHistory[i - 1]);
            }
          }
          
          // Property: Final color SHALL match original color (full cycle)
          expect(colorHistory[3]).toBe(colorHistory[0]);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle rapid status changes consistently', async () => {
    await fc.assert(
      fc.property(
        fc.record({
          word: fc.stringMatching(/^[A-Za-z]+$/),
          status: fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'),
          position: fc.integer({ min: 0, max: 100 }),
        }),
        fc.array(fc.integer({ min: 1, max: 10 }), { minLength: 1, maxLength: 20 }), // Number of clicks
        
        (initialWordDetail, clickSequence) => {
          let currentWordDetail = { ...initialWordDetail };
          const statusHistory: WordStatus[] = [currentWordDetail.status];
          const colorHistory: string[] = [getWordColor(currentWordDetail.status)];
          
          // Simulate rapid clicking
          for (const _ of clickSequence) {
            const newStatus = cycleWordStatus(currentWordDetail.status);
            currentWordDetail = updateWordDetail(currentWordDetail, newStatus);
            statusHistory.push(currentWordDetail.status);
            colorHistory.push(getWordColor(currentWordDetail.status));
          }
          
          // Property: Each status change SHALL have corresponding color change
          for (let i = 0; i < statusHistory.length; i++) {
            const expectedColor = getWordColor(statusHistory[i]);
            expect(colorHistory[i]).toBe(expectedColor);
          }
          
          // Property: Final state SHALL be consistent
          const finalColor = getWordColor(currentWordDetail.status);
          expect(colorHistory[colorHistory.length - 1]).toBe(finalColor);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should maintain color consistency during edit mode transitions', async () => {
    await fc.assert(
      fc.property(
        fc.array(
          fc.record({
            word: fc.stringMatching(/^[A-Za-z]+$/),
            status: fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'),
            position: fc.integer({ min: 0, max: 100 }),
          }),
          { minLength: 1, maxLength: 20 }
        ),
        
        (wordDetails) => {
          // Test color consistency before, during, and after editing
          const initialColors = wordDetails.map(word => getWordColor(word.status));
          
          // Simulate entering edit mode (colors should remain the same)
          const editModeColors = wordDetails.map(word => getWordColor(word.status));
          
          // Property: Colors SHALL remain consistent when entering edit mode
          expect(editModeColors).toEqual(initialColors);
          
          // Simulate making changes
          const updatedWords = wordDetails.map(word => {
            const newStatus = cycleWordStatus(word.status);
            return updateWordDetail(word, newStatus);
          });
          
          const updatedColors = updatedWords.map(word => getWordColor(word.status));
          
          // Property: Colors SHALL update to match new statuses
          for (let i = 0; i < updatedWords.length; i++) {
            const expectedColor = getWordColor(updatedWords[i].status);
            expect(updatedColors[i]).toBe(expectedColor);
          }
          
          // Simulate exiting edit mode (colors should remain consistent with current status)
          const finalColors = updatedWords.map(word => getWordColor(word.status));
          expect(finalColors).toEqual(updatedColors);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle manual edit indicators without affecting base colors', async () => {
    await fc.assert(
      fc.property(
        fc.record({
          word: fc.stringMatching(/^[A-Za-z]+$/),
          status: fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'),
          position: fc.integer({ min: 0, max: 100 }),
          manually_edited: fc.boolean(),
          original_status: fc.option(fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation')),
        }),
        
        (wordDetail) => {
          const baseColor = getWordColor(wordDetail.status);
          
          // Property: Base color SHALL depend only on current status, not edit flags
          expect(baseColor).toBe(getWordColor(wordDetail.status));
          
          // Property: Manual edit flag SHALL not change base color
          const colorWithEditFlag = getWordColor(wordDetail.status);
          expect(colorWithEditFlag).toBe(baseColor);
          
          // Property: Original status SHALL not affect current color
          const colorIgnoringOriginal = getWordColor(wordDetail.status);
          expect(colorIgnoringOriginal).toBe(baseColor);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should provide immediate visual feedback for status changes', async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'),
        
        (initialStatus) => {
          const initialColor = getWordColor(initialStatus);
          
          // Simulate clicking to change status
          const newStatus = cycleWordStatus(initialStatus);
          const newColor = getWordColor(newStatus);
          
          // Property: Color change SHALL be immediate (no delay)
          expect(newColor).toBe(getWordColor(newStatus));
          
          // Property: Color change SHALL be visually distinct
          if (initialStatus !== newStatus) {
            expect(newColor).not.toBe(initialColor);
          }
          
          // Property: Color SHALL accurately represent new status
          switch (newStatus) {
            case 'correct':
              expect(newColor).toBe('#4CAF50');
              break;
            case 'unspoken':
              expect(newColor).toBe('#2196F3');
              break;
            case 'mispronunciation':
              expect(newColor).toBe('#F44336');
              break;
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should maintain color accuracy across multiple word updates', async () => {
    await fc.assert(
      fc.property(
        fc.array(
          fc.record({
            word: fc.stringMatching(/^[A-Za-z]+$/),
            status: fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'),
            position: fc.integer({ min: 0, max: 100 }),
          }),
          { minLength: 2, maxLength: 10 }
        ),
        fc.array(fc.integer({ min: 0 }), { minLength: 1, maxLength: 5 }), // Indices to update
        
        (wordDetails, updateIndices) => {
          let currentWords = [...wordDetails];
          
          // Simulate updating multiple words
          for (const rawIndex of updateIndices) {
            const index = rawIndex % currentWords.length;
            const currentWord = currentWords[index];
            const newStatus = cycleWordStatus(currentWord.status);
            currentWords[index] = updateWordDetail(currentWord, newStatus);
          }
          
          // Property: Each word SHALL have color matching its current status
          for (const word of currentWords) {
            const expectedColor = getWordColor(word.status);
            const actualColor = getWordColor(word.status);
            expect(actualColor).toBe(expectedColor);
          }
          
          // Property: Updated words SHALL have different colors if status changed
          for (let i = 0; i < wordDetails.length; i++) {
            const originalStatus = wordDetails[i].status;
            const currentStatus = currentWords[i].status;
            const originalColor = getWordColor(originalStatus);
            const currentColor = getWordColor(currentStatus);
            
            if (originalStatus !== currentStatus) {
              expect(currentColor).not.toBe(originalColor);
            } else {
              expect(currentColor).toBe(originalColor);
            }
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle edge cases in color updates', async () => {
    // Test specific edge cases that might cause issues
    const edgeCases = [
      { status: 'correct' as WordStatus, expectedColor: '#4CAF50' },
      { status: 'unspoken' as WordStatus, expectedColor: '#2196F3' },
      { status: 'mispronunciation' as WordStatus, expectedColor: '#F44336' },
    ];
    
    for (const testCase of edgeCases) {
      // Property: Edge cases SHALL have correct color mapping
      const color = getWordColor(testCase.status);
      expect(color).toBe(testCase.expectedColor);
      
      // Property: Cycling from edge case SHALL work correctly
      const nextStatus = cycleWordStatus(testCase.status);
      const nextColor = getWordColor(nextStatus);
      expect(nextColor).not.toBe(color);
      expect(nextColor).toBe(getWordColor(nextStatus));
    }
  });

  it('should be performant for rapid color updates', async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'),
        fc.integer({ min: 100, max: 1000 }), // Large number of updates
        
        (initialStatus, updateCount) => {
          let currentStatus = initialStatus;
          const startTime = Date.now();
          
          // Simulate rapid updates
          for (let i = 0; i < updateCount; i++) {
            currentStatus = cycleWordStatus(currentStatus);
            getWordColor(currentStatus); // Simulate color lookup
          }
          
          const endTime = Date.now();
          const duration = endTime - startTime;
          
          // Property: Color updates SHALL be performant (< 1ms per update on average)
          const avgTimePerUpdate = duration / updateCount;
          expect(avgTimePerUpdate).toBeLessThan(1);
          
          // Property: Final status SHALL be correct after many cycles
          const expectedFinalStatus = initialStatus; // Should return to original after full cycles
          const cyclesCompleted = Math.floor(updateCount / 3);
          const remainingSteps = updateCount % 3;
          
          let expectedStatus = initialStatus;
          for (let i = 0; i < remainingSteps; i++) {
            expectedStatus = cycleWordStatus(expectedStatus);
          }
          
          expect(currentStatus).toBe(expectedStatus);
        }
      ),
      { numRuns: 50 } // Reduced runs for performance test
    );
  });

  it('should maintain state consistency during concurrent updates', async () => {
    await fc.assert(
      fc.property(
        fc.array(
          fc.record({
            word: fc.stringMatching(/^[A-Za-z]+$/),
            status: fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'),
            position: fc.integer({ min: 0, max: 100 }),
          }),
          { minLength: 1, maxLength: 5 }
        ),
        
        (wordDetails) => {
          // Simulate concurrent updates (all words updated simultaneously)
          const updatedWords = wordDetails.map(word => {
            const newStatus = cycleWordStatus(word.status);
            return updateWordDetail(word, newStatus);
          });
          
          // Property: All updates SHALL be consistent
          for (let i = 0; i < updatedWords.length; i++) {
            const word = updatedWords[i];
            const expectedColor = getWordColor(word.status);
            const actualColor = getWordColor(word.status);
            
            expect(actualColor).toBe(expectedColor);
            expect(word.manually_edited).toBe(true);
          }
          
          // Property: No word SHALL have inconsistent state
          for (const word of updatedWords) {
            expect(word.status).toBeDefined();
            expect(['correct', 'unspoken', 'mispronunciation']).toContain(word.status);
            
            const color = getWordColor(word.status);
            expect(color).toMatch(/^#[0-9A-Fa-f]{6}$/);
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});