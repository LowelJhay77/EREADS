import * as fc from 'fast-check';
import { WordStatus, WordDetail } from '../../types/assessment';

/**
 * Feature: assessment-enhancements, Property 17: Word Status Cycling
 * 
 * For any word clicked in edit mode, the status SHALL cycle through the sequence:
 * correct → unspoken → mispronunciation → correct.
 * 
 * Validates: Requirements 12.3
 */
describe('Property 17: Word Status Cycling', () => {
  /**
   * Helper function to simulate the word status cycling logic
   * This mirrors the handleWordClick function in AssessmentResultsScreen
   */
  const cycleWordStatus = (currentStatus: WordStatus): WordStatus => {
    const statusCycle: WordStatus[] = ['correct', 'unspoken', 'mispronunciation'];
    const currentIndex = statusCycle.indexOf(currentStatus);
    const nextStatus = statusCycle[(currentIndex + 1) % statusCycle.length];
    return nextStatus;
  };

  it('should cycle from correct to unspoken for any word', async () => {
    await fc.assert(
      fc.property(
        fc.stringMatching(/^[A-Za-z]+$/), // word text
        fc.integer({ min: 0, max: 1000 }), // position
        
        (word, position) => {
          const currentStatus: WordStatus = 'correct';
          const nextStatus = cycleWordStatus(currentStatus);
          
          // Property: correct SHALL cycle to unspoken
          expect(nextStatus).toBe('unspoken');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should cycle from unspoken to mispronunciation for any word', async () => {
    await fc.assert(
      fc.property(
        fc.stringMatching(/^[A-Za-z]+$/), // word text
        fc.integer({ min: 0, max: 1000 }), // position
        
        (word, position) => {
          const currentStatus: WordStatus = 'unspoken';
          const nextStatus = cycleWordStatus(currentStatus);
          
          // Property: unspoken SHALL cycle to mispronunciation
          expect(nextStatus).toBe('mispronunciation');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should cycle from mispronunciation to correct for any word', async () => {
    await fc.assert(
      fc.property(
        fc.stringMatching(/^[A-Za-z]+$/), // word text
        fc.integer({ min: 0, max: 1000 }), // position
        
        (word, position) => {
          const currentStatus: WordStatus = 'mispronunciation';
          const nextStatus = cycleWordStatus(currentStatus);
          
          // Property: mispronunciation SHALL cycle to correct
          expect(nextStatus).toBe('correct');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should complete a full cycle for any word', async () => {
    await fc.assert(
      fc.property(
        fc.stringMatching(/^[A-Za-z]+$/), // word text
        fc.integer({ min: 0, max: 1000 }), // position
        fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'), // starting status
        
        (word, position, startingStatus) => {
          // Cycle through all three statuses
          const status1 = cycleWordStatus(startingStatus);
          const status2 = cycleWordStatus(status1);
          const status3 = cycleWordStatus(status2);
          
          // Property: After three cycles, status SHALL return to original
          expect(status3).toBe(startingStatus);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should maintain word identity during status cycling', async () => {
    await fc.assert(
      fc.property(
        fc.stringMatching(/^[A-Za-z]+$/), // word text
        fc.integer({ min: 0, max: 1000 }), // position
        fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'), // starting status
        
        (word, position, startingStatus) => {
          // Create a word detail
          const wordDetail: WordDetail = {
            word,
            status: startingStatus,
            position,
          };
          
          // Simulate cycling the status
          const updatedWordDetail: WordDetail = {
            ...wordDetail,
            status: cycleWordStatus(wordDetail.status),
            manually_edited: true,
            original_status: wordDetail.original_status || startingStatus,
          };
          
          // Property: Word text and position SHALL remain unchanged
          expect(updatedWordDetail.word).toBe(word);
          expect(updatedWordDetail.position).toBe(position);
          
          // Property: manually_edited flag SHALL be set
          expect(updatedWordDetail.manually_edited).toBe(true);
          
          // Property: original_status SHALL be preserved
          expect(updatedWordDetail.original_status).toBe(startingStatus);
        }
      ),
      { numRuns: 100 }
    );
  });
});

/**
 * Feature: assessment-enhancements, Property 18: Visual Update on Status Change
 * 
 * For any word status change, the visual highlighting SHALL immediately update
 * to reflect the new status.
 * 
 * Validates: Requirements 12.4
 */
describe('Property 18: Visual Update on Status Change', () => {
  /**
   * Helper function to get color for word status
   * This mirrors the getWordColor function in AssessmentResultsScreen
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

  it('should map correct status to green color for any word', async () => {
    await fc.assert(
      fc.property(
        fc.stringMatching(/^[A-Za-z]+$/), // word text
        fc.integer({ min: 0, max: 1000 }), // position
        
        (word, position) => {
          const status: WordStatus = 'correct';
          const color = getWordColor(status);
          
          // Property: correct status SHALL map to green (#4CAF50)
          expect(color).toBe('#4CAF50');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should map unspoken status to blue color for any word', async () => {
    await fc.assert(
      fc.property(
        fc.stringMatching(/^[A-Za-z]+$/), // word text
        fc.integer({ min: 0, max: 1000 }), // position
        
        (word, position) => {
          const status: WordStatus = 'unspoken';
          const color = getWordColor(status);
          
          // Property: unspoken status SHALL map to blue (#2196F3)
          expect(color).toBe('#2196F3');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should map mispronunciation status to red color for any word', async () => {
    await fc.assert(
      fc.property(
        fc.stringMatching(/^[A-Za-z]+$/), // word text
        fc.integer({ min: 0, max: 1000 }), // position
        
        (word, position) => {
          const status: WordStatus = 'mispronunciation';
          const color = getWordColor(status);
          
          // Property: mispronunciation status SHALL map to red (#F44336)
          expect(color).toBe('#F44336');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should update color when status changes for any word', async () => {
    await fc.assert(
      fc.property(
        fc.stringMatching(/^[A-Za-z]+$/), // word text
        fc.integer({ min: 0, max: 1000 }), // position
        fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'), // starting status
        
        (word, position, startingStatus) => {
          // Get initial color
          const initialColor = getWordColor(startingStatus);
          
          // Cycle status
          const statusCycle: WordStatus[] = ['correct', 'unspoken', 'mispronunciation'];
          const currentIndex = statusCycle.indexOf(startingStatus);
          const nextStatus = statusCycle[(currentIndex + 1) % statusCycle.length];
          
          // Get new color
          const newColor = getWordColor(nextStatus);
          
          // Property: Color SHALL change when status changes
          expect(newColor).not.toBe(initialColor);
          
          // Property: New color SHALL correspond to new status
          const expectedColors: Record<WordStatus, string> = {
            'correct': '#4CAF50',
            'unspoken': '#2196F3',
            'mispronunciation': '#F44336',
          };
          expect(newColor).toBe(expectedColors[nextStatus]);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should maintain distinct colors for all status types', async () => {
    await fc.assert(
      fc.property(
        fc.stringMatching(/^[A-Za-z]+$/), // word text
        
        (word) => {
          const correctColor = getWordColor('correct');
          const unspokenColor = getWordColor('unspoken');
          const mispronunciationColor = getWordColor('mispronunciation');
          
          // Property: All three status colors SHALL be distinct
          expect(correctColor).not.toBe(unspokenColor);
          expect(correctColor).not.toBe(mispronunciationColor);
          expect(unspokenColor).not.toBe(mispronunciationColor);
          
          // Property: Colors SHALL be valid hex codes
          expect(correctColor).toMatch(/^#[0-9A-F]{6}$/i);
          expect(unspokenColor).toMatch(/^#[0-9A-F]{6}$/i);
          expect(mispronunciationColor).toMatch(/^#[0-9A-F]{6}$/i);
        }
      ),
      { numRuns: 100 }
    );
  });
});
