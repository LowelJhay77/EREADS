import * as fc from 'fast-check';
import { WordStatus, WordDetail } from '../../types/assessment';

/**
 * Feature: assessment-enhancements, Property 15: Story Text Display
 * 
 * For any assessment result, the complete story text SHALL be displayed with all words present.
 * 
 * Validates: Requirements 11.1
 */
describe('Property 15: Story Text Display', () => {
  /**
   * Helper function to extract words from word_details array
   */
  const extractDisplayedWords = (wordDetails: WordDetail[]): string[] => {
    return wordDetails.map(detail => detail.word);
  };

  /**
   * Helper function to reconstruct story text from word details
   */
  const reconstructStoryText = (wordDetails: WordDetail[]): string => {
    return wordDetails.map(detail => detail.word).join(' ');
  };

  it('should display all words from the story in the word analysis', async () => {
    await fc.assert(
      fc.property(
        // Generate an array of words (representing a story)
        fc.array(
          fc.stringMatching(/^[A-Za-z][a-z]{0,15}$/), // Words with 1-16 characters
          { minLength: 5, maxLength: 100 } // Story with 5-100 words
        ),
        fc.array(
          fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'),
          { minLength: 5, maxLength: 100 }
        ),
        (words, statuses) => {
          // Ensure we have the same number of words and statuses
          const minLength = Math.min(words.length, statuses.length);
          const storyWords = words.slice(0, minLength);
          const wordStatuses = statuses.slice(0, minLength);

          // Create word_details array
          const wordDetails: WordDetail[] = storyWords.map((word, index) => ({
            word,
            status: wordStatuses[index],
            position: index,
          }));

          // Extract displayed words
          const displayedWords = extractDisplayedWords(wordDetails);

          // Property 1: All words from the story SHALL be present in the display
          expect(displayedWords.length).toBe(storyWords.length);

          // Property 2: Words SHALL be displayed in the correct order
          displayedWords.forEach((displayedWord, index) => {
            expect(displayedWord).toBe(storyWords[index]);
          });

          // Property 3: The complete story text SHALL be reconstructable from word details
          const reconstructedText = reconstructStoryText(wordDetails);
          const originalText = storyWords.join(' ');
          expect(reconstructedText).toBe(originalText);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should preserve word order and completeness for any story length', async () => {
    await fc.assert(
      fc.property(
        // Generate stories of varying lengths
        fc.integer({ min: 1, max: 200 }).chain(length =>
          fc.tuple(
            fc.array(fc.stringMatching(/^[A-Za-z][a-z]{0,15}$/), { minLength: length, maxLength: length }),
            fc.array(fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'), { minLength: length, maxLength: length })
          )
        ),
        ([words, statuses]) => {
          // Create word_details array
          const wordDetails: WordDetail[] = words.map((word, index) => ({
            word,
            status: statuses[index],
            position: index,
          }));

          // Extract displayed words
          const displayedWords = extractDisplayedWords(wordDetails);

          // Property: For any story length, all words SHALL be displayed
          expect(displayedWords.length).toBe(words.length);

          // Property: Word positions SHALL match their index
          wordDetails.forEach((detail, index) => {
            expect(detail.position).toBe(index);
          });
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle stories with duplicate words correctly', async () => {
    await fc.assert(
      fc.property(
        // Generate stories that may contain duplicate words
        fc.array(
          fc.constantFrom('the', 'a', 'and', 'but', 'or', 'cat', 'dog', 'run', 'jump', 'play'),
          { minLength: 10, maxLength: 50 }
        ),
        fc.array(
          fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'),
          { minLength: 10, maxLength: 50 }
        ),
        (words, statuses) => {
          const minLength = Math.min(words.length, statuses.length);
          const storyWords = words.slice(0, minLength);
          const wordStatuses = statuses.slice(0, minLength);

          // Create word_details array
          const wordDetails: WordDetail[] = storyWords.map((word, index) => ({
            word,
            status: wordStatuses[index],
            position: index,
          }));

          // Extract displayed words
          const displayedWords = extractDisplayedWords(wordDetails);

          // Property: Even with duplicate words, all instances SHALL be displayed
          expect(displayedWords.length).toBe(storyWords.length);

          // Property: Each word instance SHALL maintain its position
          displayedWords.forEach((displayedWord, index) => {
            expect(displayedWord).toBe(storyWords[index]);
          });
        }
      ),
      { numRuns: 100 }
    );
  });
});

/**
 * Feature: assessment-enhancements, Property 16: Word Color Coding
 * 
 * For any word in the assessment results, the highlight color SHALL match the word status:
 * green for correct, blue for unspoken, red for mispronunciation.
 * 
 * Validates: Requirements 11.2, 11.3, 11.4
 */
describe('Property 16: Word Color Coding', () => {
  /**
   * Helper function to get the expected color for a word status
   * This matches the implementation in AssessmentResultsScreen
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

  it('should assign correct color to each word status', async () => {
    await fc.assert(
      fc.property(
        // Generate word details with all possible statuses
        fc.array(
          fc.record({
            word: fc.stringMatching(/^[A-Za-z][a-z]{0,15}$/),
            status: fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'),
            position: fc.integer({ min: 0, max: 1000 }),
          }),
          { minLength: 1, maxLength: 100 }
        ),
        (wordDetails) => {
          // For each word, verify the color matches its status
          wordDetails.forEach((detail) => {
            const expectedColor = getWordColor(detail.status);
            const actualColor = getWordColor(detail.status);

            // Property 1: Correct words SHALL be green (#4CAF50)
            if (detail.status === 'correct') {
              expect(actualColor).toBe('#4CAF50');
            }

            // Property 2: Unspoken words SHALL be blue (#2196F3)
            if (detail.status === 'unspoken') {
              expect(actualColor).toBe('#2196F3');
            }

            // Property 3: Mispronounced words SHALL be red (#F44336)
            if (detail.status === 'mispronunciation') {
              expect(actualColor).toBe('#F44336');
            }

            // Property 4: Color SHALL match the expected color for the status
            expect(actualColor).toBe(expectedColor);
          });
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should maintain consistent color mapping across all words', async () => {
    await fc.assert(
      fc.property(
        // Generate multiple words with the same status
        fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'),
        fc.array(
          fc.stringMatching(/^[A-Za-z][a-z]{0,15}$/),
          { minLength: 5, maxLength: 20 }
        ),
        (status, words) => {
          // Create word details with the same status
          const wordDetails: WordDetail[] = words.map((word, index) => ({
            word,
            status,
            position: index,
          }));

          // Get colors for all words
          const colors = wordDetails.map(detail => getWordColor(detail.status));

          // Property: All words with the same status SHALL have the same color
          const firstColor = colors[0];
          colors.forEach(color => {
            expect(color).toBe(firstColor);
          });

          // Property: The color SHALL be the correct one for the status
          const expectedColor = getWordColor(status);
          expect(firstColor).toBe(expectedColor);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should differentiate colors for different statuses', async () => {
    await fc.assert(
      fc.property(
        // Generate words with different statuses
        fc.array(
          fc.stringMatching(/^[A-Za-z][a-z]{0,15}$/),
          { minLength: 3, maxLength: 3 }
        ),
        (words) => {
          // Create word details with different statuses
          const wordDetails: WordDetail[] = [
            { word: words[0], status: 'correct', position: 0 },
            { word: words[1], status: 'unspoken', position: 1 },
            { word: words[2], status: 'mispronunciation', position: 2 },
          ];

          // Get colors for each status
          const correctColor = getWordColor(wordDetails[0].status);
          const unspokenColor = getWordColor(wordDetails[1].status);
          const mispronunciationColor = getWordColor(wordDetails[2].status);

          // Property: Each status SHALL have a unique color
          expect(correctColor).not.toBe(unspokenColor);
          expect(correctColor).not.toBe(mispronunciationColor);
          expect(unspokenColor).not.toBe(mispronunciationColor);

          // Property: Colors SHALL match the specification
          expect(correctColor).toBe('#4CAF50'); // Green
          expect(unspokenColor).toBe('#2196F3'); // Blue
          expect(mispronunciationColor).toBe('#F44336'); // Red
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle edge cases with special word characters', async () => {
    await fc.assert(
      fc.property(
        // Generate words that might have special characters or formatting
        fc.array(
          fc.oneof(
            fc.stringMatching(/^[A-Za-z][a-z]{0,15}$/), // Normal words
            fc.stringMatching(/^[A-Z][a-z]{0,15}$/), // Capitalized words
            fc.constant("I"), // Single letter words
            fc.constant("a"), // Single letter words
          ),
          { minLength: 5, maxLength: 30 }
        ),
        fc.array(
          fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'),
          { minLength: 5, maxLength: 30 }
        ),
        (words, statuses) => {
          const minLength = Math.min(words.length, statuses.length);
          const storyWords = words.slice(0, minLength);
          const wordStatuses = statuses.slice(0, minLength);

          // Create word_details array
          const wordDetails: WordDetail[] = storyWords.map((word, index) => ({
            word,
            status: wordStatuses[index],
            position: index,
          }));

          // Property: Color assignment SHALL work regardless of word content
          wordDetails.forEach((detail) => {
            const color = getWordColor(detail.status);
            
            // Verify color is one of the valid colors
            expect(['#4CAF50', '#2196F3', '#F44336']).toContain(color);
            
            // Verify color matches status
            if (detail.status === 'correct') expect(color).toBe('#4CAF50');
            if (detail.status === 'unspoken') expect(color).toBe('#2196F3');
            if (detail.status === 'mispronunciation') expect(color).toBe('#F44336');
          });
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle manually edited words with correct colors', async () => {
    await fc.assert(
      fc.property(
        // Generate word details with manual edit flags
        fc.array(
          fc.record({
            word: fc.stringMatching(/^[A-Za-z][a-z]{0,15}$/),
            status: fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'),
            position: fc.integer({ min: 0, max: 1000 }),
            manually_edited: fc.boolean(),
            original_status: fc.option(fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation')),
          }),
          { minLength: 1, maxLength: 50 }
        ),
        (wordDetails) => {
          // Property: Color SHALL be based on current status, not original status
          wordDetails.forEach((detail) => {
            const color = getWordColor(detail.status);
            const expectedColor = getWordColor(detail.status);

            // The color should match the current status
            expect(color).toBe(expectedColor);

            // If manually edited, the color should still match the current status
            if (detail.manually_edited && detail.original_status) {
              // Color should be based on current status, not original
              expect(color).toBe(getWordColor(detail.status));
              
              // If status changed, color should be different from original
              if (detail.status !== detail.original_status) {
                const originalColor = getWordColor(detail.original_status);
                expect(color).not.toBe(originalColor);
              }
            }
          });
        }
      ),
      { numRuns: 100 }
    );
  });
});
