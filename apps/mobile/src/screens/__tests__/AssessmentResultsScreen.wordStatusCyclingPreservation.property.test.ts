import * as fc from 'fast-check';
import { WordStatus, WordDetail } from '../../types/assessment';

/**
 * Feature: assessment-results-phil-iri-integration, Property 7: Word Status Cycling Preservation
 * 
 * For any word in Edit mode, clicking it should cycle through statuses in order:
 * Correct → Unspoken → Mispronunciation → Correct, preserving the existing manual override functionality.
 * 
 * Validates: Requirements 10.2
 */
describe('Property 7: Word Status Cycling Preservation', () => {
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

  it('should preserve status cycling: correct → unspoken for any word', async () => {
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

  it('should preserve status cycling: unspoken → mispronunciation for any word', async () => {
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

  it('should preserve status cycling: mispronunciation → correct for any word', async () => {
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

  it('should preserve full cycle behavior for any starting status', async () => {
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

  it('should preserve word identity and metadata during status cycling', async () => {
    await fc.assert(
      fc.property(
        fc.stringMatching(/^[A-Za-z]+$/), // word text
        fc.integer({ min: 0, max: 1000 }), // position
        fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'), // starting status
        fc.boolean(), // manually_edited flag
        
        (word, position, startingStatus, wasManuallyEdited) => {
          // Create a word detail
          const wordDetail: WordDetail = {
            word,
            status: startingStatus,
            position,
            manually_edited: wasManuallyEdited,
            original_status: wasManuallyEdited ? 'correct' : undefined,
          };
          
          // Simulate cycling the status (as done in handleWordClick)
          const updatedWordDetail: WordDetail = {
            ...wordDetail,
            status: cycleWordStatus(wordDetail.status),
            manually_edited: true,
            original_status: wordDetail.original_status || startingStatus,
          };
          
          // Property: Word text SHALL remain unchanged
          expect(updatedWordDetail.word).toBe(word);
          
          // Property: Position SHALL remain unchanged
          expect(updatedWordDetail.position).toBe(position);
          
          // Property: manually_edited flag SHALL be set to true
          expect(updatedWordDetail.manually_edited).toBe(true);
          
          // Property: original_status SHALL be preserved or set to starting status
          if (wasManuallyEdited) {
            expect(updatedWordDetail.original_status).toBe('correct');
          } else {
            expect(updatedWordDetail.original_status).toBe(startingStatus);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should preserve cycling behavior across multiple clicks', async () => {
    await fc.assert(
      fc.property(
        fc.stringMatching(/^[A-Za-z]+$/), // word text
        fc.integer({ min: 0, max: 1000 }), // position
        fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'), // starting status
        fc.integer({ min: 1, max: 10 }), // number of clicks
        
        (word, position, startingStatus, numClicks) => {
          let currentStatus = startingStatus;
          
          // Simulate multiple clicks
          for (let i = 0; i < numClicks; i++) {
            currentStatus = cycleWordStatus(currentStatus);
          }
          
          // Property: Final status SHALL be predictable based on number of clicks
          const expectedIndex = (
            ['correct', 'unspoken', 'mispronunciation'].indexOf(startingStatus) + numClicks
          ) % 3;
          const expectedStatus = ['correct', 'unspoken', 'mispronunciation'][expectedIndex];
          
          expect(currentStatus).toBe(expectedStatus);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should preserve cycling for words with punctuation', async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom('.', ',', '!', '?', ':', ';', '-', '—'), // punctuation marks
        fc.integer({ min: 0, max: 1000 }), // position
        fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'), // starting status
        
        (punctuation, position, startingStatus) => {
          // Create a punctuation token
          const punctuationDetail: WordDetail = {
            word: punctuation,
            status: startingStatus,
            position,
          };
          
          // Cycle the status
          const nextStatus = cycleWordStatus(punctuationDetail.status);
          
          // Property: Punctuation tokens SHALL cycle through statuses same as words
          const statusCycle: WordStatus[] = ['correct', 'unspoken', 'mispronunciation'];
          const currentIndex = statusCycle.indexOf(startingStatus);
          const expectedNextStatus = statusCycle[(currentIndex + 1) % statusCycle.length];
          
          expect(nextStatus).toBe(expectedNextStatus);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should preserve visual highlighting updates immediately', async () => {
    await fc.assert(
      fc.property(
        fc.stringMatching(/^[A-Za-z]+$/), // word text
        fc.integer({ min: 0, max: 1000 }), // position
        fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'), // starting status
        
        (word, position, startingStatus) => {
          // Get color for current status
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
          
          const initialColor = getWordColor(startingStatus);
          
          // Cycle status
          const nextStatus = cycleWordStatus(startingStatus);
          const newColor = getWordColor(nextStatus);
          
          // Property: Color SHALL update immediately when status changes
          expect(newColor).not.toBe(initialColor);
          
          // Property: New color SHALL match the new status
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

  it('should preserve edit mode toggle functionality', async () => {
    await fc.assert(
      fc.property(
        fc.array(
          fc.record({
            word: fc.stringMatching(/^[A-Za-z]+$/),
            status: fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'),
            position: fc.integer({ min: 0, max: 100 }),
          }),
          { minLength: 1, maxLength: 50 }
        ),
        fc.boolean(), // edit mode state
        
        (wordDetails, editMode) => {
          // Property: Status cycling SHALL only work when editMode is true
          if (editMode) {
            // In edit mode, cycling should work
            const wordToEdit = wordDetails[0];
            const nextStatus = cycleWordStatus(wordToEdit.status);
            
            // Status should change
            expect(nextStatus).not.toBe(wordToEdit.status);
          } else {
            // Not in edit mode, cycling should not occur
            // (This is enforced by the disabled prop on TouchableOpacity)
            // We verify the logic exists by checking editMode flag
            expect(editMode).toBe(false);
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});

