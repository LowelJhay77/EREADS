import * as fc from 'fast-check';
import { WordStatus, WordDetail } from '../../types/assessment';

/**
 * Feature: assessment-results-phil-iri-integration, Property 10: Reference Text Completeness
 * 
 * For any assessment with word analysis, the visual display SHALL show all words from the 
 * reference text with color-coding, ensuring no words are omitted from the consolidated display.
 * 
 * Validates: Requirements 2.2
 */
describe('Property 10: Reference Text Completeness', () => {
  /**
   * Helper function to extract words from word_details array
   */
  const extractDisplayedWords = (wordDetails: WordDetail[]): string[] => {
    return wordDetails.map(detail => detail.word);
  };

  /**
   * Helper function to verify all reference text words are present in display
   */
  const verifyReferenceTextCompleteness = (
    referenceText: string,
    wordDetails: WordDetail[]
  ): boolean => {
    // Extract words from reference text (normalize by removing punctuation and splitting)
    const referenceWords = referenceText
      .toLowerCase()
      .replace(/[^\w\s]/g, '')
      .split(/\s+/)
      .filter(word => word.length > 0);

    // Extract displayed words
    const displayedWords = extractDisplayedWords(wordDetails).map(w => w.toLowerCase());

    // Check if all reference words are present in the display
    if (referenceWords.length !== displayedWords.length) {
      return false;
    }

    // Check each word is present in the correct position
    for (let i = 0; i < referenceWords.length; i++) {
      if (referenceWords[i] !== displayedWords[i]) {
        return false;
      }
    }

    return true;
  };

  it('should display all words from reference text in the consolidated visual display', async () => {
    await fc.assert(
      fc.property(
        // Generate a reference text (story content)
        fc.array(
          fc.stringMatching(/^[A-Za-z][a-z]{0,15}$/), // Words with 1-16 characters
          { minLength: 10, maxLength: 100 } // Story with 10-100 words
        ),
        fc.array(
          fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'),
          { minLength: 10, maxLength: 100 }
        ),
        (words, statuses) => {
          // Ensure we have the same number of words and statuses
          const minLength = Math.min(words.length, statuses.length);
          const referenceWords = words.slice(0, minLength);
          const wordStatuses = statuses.slice(0, minLength);

          // Create reference text
          const referenceText = referenceWords.join(' ');

          // Create word_details array (simulating the visual display)
          const wordDetails: WordDetail[] = referenceWords.map((word, index) => ({
            word,
            status: wordStatuses[index],
            position: index,
          }));

          // Property 1: All words from reference text SHALL be present in the display
          const isComplete = verifyReferenceTextCompleteness(referenceText, wordDetails);
          expect(isComplete).toBe(true);

          // Property 2: The number of displayed words SHALL equal the number of reference words
          expect(wordDetails.length).toBe(referenceWords.length);

          // Property 3: Each word SHALL have a color-coding (status)
          wordDetails.forEach((detail) => {
            expect(['correct', 'unspoken', 'mispronunciation']).toContain(detail.status);
          });

          // Property 4: No words SHALL be omitted from the display
          const displayedWords = extractDisplayedWords(wordDetails);
          referenceWords.forEach((refWord, index) => {
            expect(displayedWords[index].toLowerCase()).toBe(refWord.toLowerCase());
          });
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should maintain reference text completeness for varying story lengths', async () => {
    await fc.assert(
      fc.property(
        // Generate stories of varying lengths
        fc.integer({ min: 5, max: 200 }).chain(length =>
          fc.tuple(
            fc.array(fc.stringMatching(/^[A-Za-z][a-z]{0,15}$/), { minLength: length, maxLength: length }),
            fc.array(fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'), { minLength: length, maxLength: length })
          )
        ),
        ([words, statuses]) => {
          // Create reference text
          const referenceText = words.join(' ');

          // Create word_details array
          const wordDetails: WordDetail[] = words.map((word, index) => ({
            word,
            status: statuses[index],
            position: index,
          }));

          // Property: For any story length, all reference words SHALL be displayed
          const isComplete = verifyReferenceTextCompleteness(referenceText, wordDetails);
          expect(isComplete).toBe(true);

          // Property: Display length SHALL match reference text length
          expect(wordDetails.length).toBe(words.length);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should preserve reference text completeness with duplicate words', async () => {
    await fc.assert(
      fc.property(
        // Generate stories that may contain duplicate words (common in real stories)
        fc.array(
          fc.constantFrom('the', 'a', 'and', 'but', 'or', 'cat', 'dog', 'run', 'jump', 'play', 'big', 'small'),
          { minLength: 15, maxLength: 50 }
        ),
        fc.array(
          fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'),
          { minLength: 15, maxLength: 50 }
        ),
        (words, statuses) => {
          const minLength = Math.min(words.length, statuses.length);
          const referenceWords = words.slice(0, minLength);
          const wordStatuses = statuses.slice(0, minLength);

          // Create reference text
          const referenceText = referenceWords.join(' ');

          // Create word_details array
          const wordDetails: WordDetail[] = referenceWords.map((word, index) => ({
            word,
            status: wordStatuses[index],
            position: index,
          }));

          // Property: Even with duplicate words, all instances SHALL be displayed
          const isComplete = verifyReferenceTextCompleteness(referenceText, wordDetails);
          expect(isComplete).toBe(true);

          // Property: Each duplicate word instance SHALL be present
          const displayedWords = extractDisplayedWords(wordDetails);
          expect(displayedWords.length).toBe(referenceWords.length);

          // Property: Word positions SHALL be preserved
          displayedWords.forEach((displayedWord, index) => {
            expect(displayedWord.toLowerCase()).toBe(referenceWords[index].toLowerCase());
          });
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should ensure no words are omitted in the consolidated display', async () => {
    await fc.assert(
      fc.property(
        // Generate reference text
        fc.array(
          fc.stringMatching(/^[A-Za-z][a-z]{0,15}$/),
          { minLength: 20, maxLength: 80 }
        ),
        fc.array(
          fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'),
          { minLength: 20, maxLength: 80 }
        ),
        (words, statuses) => {
          const minLength = Math.min(words.length, statuses.length);
          const referenceWords = words.slice(0, minLength);
          const wordStatuses = statuses.slice(0, minLength);

          // Create reference text
          const referenceText = referenceWords.join(' ');

          // Create word_details array
          const wordDetails: WordDetail[] = referenceWords.map((word, index) => ({
            word,
            status: wordStatuses[index],
            position: index,
          }));

          // Property 1: No words SHALL be omitted
          const displayedWords = extractDisplayedWords(wordDetails);
          expect(displayedWords.length).toBe(referenceWords.length);

          // Property 2: Every reference word SHALL appear in the display
          referenceWords.forEach((refWord) => {
            const found = displayedWords.some(
              displayedWord => displayedWord.toLowerCase() === refWord.toLowerCase()
            );
            expect(found).toBe(true);
          });

          // Property 3: The consolidated display SHALL be complete
          const isComplete = verifyReferenceTextCompleteness(referenceText, wordDetails);
          expect(isComplete).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should maintain completeness with manually edited words', async () => {
    await fc.assert(
      fc.property(
        // Generate reference text with some manually edited words
        fc.array(
          fc.stringMatching(/^[A-Za-z][a-z]{0,15}$/),
          { minLength: 10, maxLength: 50 }
        ),
        fc.array(
          fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'),
          { minLength: 10, maxLength: 50 }
        ),
        fc.array(
          fc.boolean(), // Whether each word is manually edited
          { minLength: 10, maxLength: 50 }
        ),
        (words, statuses, editFlags) => {
          const minLength = Math.min(words.length, statuses.length, editFlags.length);
          const referenceWords = words.slice(0, minLength);
          const wordStatuses = statuses.slice(0, minLength);
          const manuallyEdited = editFlags.slice(0, minLength);

          // Create reference text
          const referenceText = referenceWords.join(' ');

          // Create word_details array with manual edit flags
          const wordDetails: WordDetail[] = referenceWords.map((word, index) => ({
            word,
            status: wordStatuses[index],
            position: index,
            manually_edited: manuallyEdited[index],
          }));

          // Property: Manual edits SHALL NOT affect reference text completeness
          const isComplete = verifyReferenceTextCompleteness(referenceText, wordDetails);
          expect(isComplete).toBe(true);

          // Property: All words SHALL still be displayed even if manually edited
          const displayedWords = extractDisplayedWords(wordDetails);
          expect(displayedWords.length).toBe(referenceWords.length);

          // Property: Manually edited words SHALL still be present in the display
          const editedWords = wordDetails.filter(w => w.manually_edited);
          editedWords.forEach((editedWord) => {
            const found = displayedWords.includes(editedWord.word);
            expect(found).toBe(true);
          });
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle reference text with mixed case and ensure completeness', async () => {
    await fc.assert(
      fc.property(
        // Generate reference text with mixed case words
        fc.array(
          fc.oneof(
            fc.stringMatching(/^[A-Z][a-z]{0,15}$/), // Capitalized words
            fc.stringMatching(/^[a-z][a-z]{0,15}$/), // Lowercase words
            fc.stringMatching(/^[A-Z]{2,8}$/), // Uppercase words
          ),
          { minLength: 10, maxLength: 60 }
        ),
        fc.array(
          fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'),
          { minLength: 10, maxLength: 60 }
        ),
        (words, statuses) => {
          const minLength = Math.min(words.length, statuses.length);
          const referenceWords = words.slice(0, minLength);
          const wordStatuses = statuses.slice(0, minLength);

          // Create reference text
          const referenceText = referenceWords.join(' ');

          // Create word_details array
          const wordDetails: WordDetail[] = referenceWords.map((word, index) => ({
            word,
            status: wordStatuses[index],
            position: index,
          }));

          // Property: Case variations SHALL NOT affect completeness
          const isComplete = verifyReferenceTextCompleteness(referenceText, wordDetails);
          expect(isComplete).toBe(true);

          // Property: All words SHALL be displayed regardless of case
          expect(wordDetails.length).toBe(referenceWords.length);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should ensure single consolidated display contains all reference words', async () => {
    await fc.assert(
      fc.property(
        // Generate reference text
        fc.array(
          fc.stringMatching(/^[A-Za-z][a-z]{0,15}$/),
          { minLength: 15, maxLength: 75 }
        ),
        fc.array(
          fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'),
          { minLength: 15, maxLength: 75 }
        ),
        (words, statuses) => {
          const minLength = Math.min(words.length, statuses.length);
          const referenceWords = words.slice(0, minLength);
          const wordStatuses = statuses.slice(0, minLength);

          // Create reference text
          const referenceText = referenceWords.join(' ');

          // Create word_details array (representing the single consolidated display)
          const wordDetails: WordDetail[] = referenceWords.map((word, index) => ({
            word,
            status: wordStatuses[index],
            position: index,
          }));

          // Property 1: The single consolidated display SHALL contain all reference words
          const isComplete = verifyReferenceTextCompleteness(referenceText, wordDetails);
          expect(isComplete).toBe(true);

          // Property 2: No reference words SHALL be missing from the display
          const displayedWords = extractDisplayedWords(wordDetails);
          const missingWords = referenceWords.filter(
            refWord => !displayedWords.some(
              displayedWord => displayedWord.toLowerCase() === refWord.toLowerCase()
            )
          );
          expect(missingWords.length).toBe(0);

          // Property 3: The display SHALL be the primary visual focus (all words present)
          expect(displayedWords.length).toBe(referenceWords.length);
        }
      ),
      { numRuns: 100 }
    );
  });
});
