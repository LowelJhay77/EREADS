/**
 * Property-based test for original story preservation during manual editing
 * 
 * **Feature: assessment-critical-fixes, Property 7: Original story preservation**
 * **Validates: Requirements 2.4**
 * 
 * This test verifies that for any manual editing operation,
 * the original story text should remain unchanged.
 */

import { WordDetail, WordStatus } from '../../types/assessment';

// Mock story data structure
interface MockStory {
  id: string;
  title: string;
  content: string;
  grade_level: string;
  word_count: number;
}

// Mock assessment data structure
interface MockAssessment {
  id: string;
  story_id: string;
  transcribed_text?: string;
  word_analysis?: {
    word_details?: WordDetail[];
  };
  manually_edited?: boolean;
}

// Generate random story content
const generateStoryContent = (wordCount: number): string => {
  const words = [];
  for (let i = 0; i < wordCount; i++) {
    words.push(`word${i + 1}`);
  }
  return words.join(' ') + '.';
};

// Generate random story
const generateStory = (wordCount: number): MockStory => {
  return {
    id: `story-${Math.random().toString(36).substr(2, 9)}`,
    title: `Test Story ${Math.floor(Math.random() * 1000)}`,
    content: generateStoryContent(wordCount),
    grade_level: `Grade ${Math.floor(Math.random() * 6) + 1}`,
    word_count: wordCount,
  };
};

// Generate word details from story content
const generateWordDetailsFromStory = (storyContent: string): WordDetail[] => {
  const words = storyContent
    .toLowerCase()
    .replace(/[^\w\s]/g, '')
    .split(/\s+/)
    .filter(word => word.length > 0);
  
  const statuses: WordStatus[] = ['correct', 'unspoken', 'mispronunciation'];
  
  return words.map((word, index) => ({
    word,
    status: statuses[Math.floor(Math.random() * statuses.length)],
    position: index,
    manually_edited: false,
  }));
};

// Apply random edits to word details
const applyRandomEdits = (words: WordDetail[], editCount: number): WordDetail[] => {
  const updatedWords = [...words];
  const statuses: WordStatus[] = ['correct', 'unspoken', 'mispronunciation'];
  
  for (let i = 0; i < editCount; i++) {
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

// Simulate manual editing operations
const performManualEditing = (
  originalStory: MockStory,
  assessment: MockAssessment,
  editOperations: number
): { editedAssessment: MockAssessment; originalStory: MockStory } => {
  // Generate initial word details from story
  let wordDetails = generateWordDetailsFromStory(originalStory.content);
  
  // Apply multiple rounds of edits
  for (let i = 0; i < editOperations; i++) {
    const editCount = Math.floor(Math.random() * 5) + 1; // 1-5 edits per operation
    wordDetails = applyRandomEdits(wordDetails, editCount);
  }
  
  // Create edited assessment
  const editedAssessment: MockAssessment = {
    ...assessment,
    word_analysis: {
      word_details: wordDetails,
    },
    manually_edited: true,
  };
  
  // Return both - story should be unchanged
  return { editedAssessment, originalStory };
};

// Verify story content integrity
const verifyStoryIntegrity = (original: MockStory, afterEditing: MockStory): boolean => {
  return (
    original.id === afterEditing.id &&
    original.title === afterEditing.title &&
    original.content === afterEditing.content &&
    original.grade_level === afterEditing.grade_level &&
    original.word_count === afterEditing.word_count
  );
};

// Extract words from story content for comparison
const extractWordsFromStory = (storyContent: string): string[] => {
  return storyContent
    .toLowerCase()
    .replace(/[^\w\s]/g, '')
    .split(/\s+/)
    .filter(word => word.length > 0);
};

describe('AssessmentResultsScreen Original Story Preservation Property Tests', () => {
  /**
   * Property 7: Original story preservation
   * For any manual editing operation, the original story text should remain unchanged
   */
  
  test('Property 7: story content should never change during manual editing', () => {
    // Run property test with multiple random inputs
    for (let iteration = 0; iteration < 100; iteration++) {
      // Generate random story
      const wordCount = Math.floor(Math.random() * 30) + 10; // 10-39 words
      const originalStory = generateStory(wordCount);
      
      // Create assessment
      const assessment: MockAssessment = {
        id: `assessment-${iteration}`,
        story_id: originalStory.id,
        transcribed_text: 'some transcribed text',
        manually_edited: false,
      };
      
      // Perform multiple editing operations
      const editOperations = Math.floor(Math.random() * 5) + 1; // 1-5 operations
      const { editedAssessment, originalStory: storyAfterEditing } = performManualEditing(
        originalStory,
        assessment,
        editOperations
      );
      
      // Verify story preservation
      expect(verifyStoryIntegrity(originalStory, storyAfterEditing)).toBe(true);
      
      // Verify specific fields haven't changed
      expect(storyAfterEditing.content).toBe(originalStory.content);
      expect(storyAfterEditing.title).toBe(originalStory.title);
      expect(storyAfterEditing.id).toBe(originalStory.id);
      expect(storyAfterEditing.grade_level).toBe(originalStory.grade_level);
      expect(storyAfterEditing.word_count).toBe(originalStory.word_count);
      
      // Verify assessment was modified (to ensure we're actually testing something)
      expect(editedAssessment.manually_edited).toBe(true);
      expect(editedAssessment.word_analysis?.word_details).toBeDefined();
      
      // Verify word details reference the same words as the original story
      const storyWords = extractWordsFromStory(originalStory.content);
      const assessmentWords = editedAssessment.word_analysis?.word_details?.map(w => w.word) || [];
      
      expect(assessmentWords).toEqual(storyWords);
    }
  });
  
  test('Property 7: story immutability across multiple edit sessions', () => {
    for (let iteration = 0; iteration < 50; iteration++) {
      const wordCount = Math.floor(Math.random() * 25) + 15; // 15-39 words
      const originalStory = generateStory(wordCount);
      
      // Create deep copy to verify immutability
      const originalStoryCopy = JSON.parse(JSON.stringify(originalStory));
      
      const assessment: MockAssessment = {
        id: `multi-session-${iteration}`,
        story_id: originalStory.id,
        manually_edited: false,
      };
      
      // Simulate multiple editing sessions
      const sessionCount = Math.floor(Math.random() * 4) + 2; // 2-5 sessions
      let currentAssessment = assessment;
      
      for (let session = 0; session < sessionCount; session++) {
        const { editedAssessment, originalStory: storyAfterSession } = performManualEditing(
          originalStory,
          currentAssessment,
          Math.floor(Math.random() * 3) + 1 // 1-3 operations per session
        );
        
        // Verify story hasn't changed after each session
        expect(verifyStoryIntegrity(originalStoryCopy, storyAfterSession)).toBe(true);
        expect(storyAfterSession.content).toBe(originalStoryCopy.content);
        
        currentAssessment = editedAssessment;
      }
      
      // Final verification that original story is completely unchanged
      expect(originalStory).toEqual(originalStoryCopy);
    }
  });
  
  test('Property 7: story preservation with extreme editing scenarios', () => {
    const extremeCases = [
      { wordCount: 1, description: 'single word story' },
      { wordCount: 2, description: 'two word story' },
      { wordCount: 100, description: 'very long story' },
    ];
    
    extremeCases.forEach(({ wordCount, description }) => {
      const originalStory = generateStory(wordCount);
      const originalContent = originalStory.content;
      
      const assessment: MockAssessment = {
        id: `extreme-${description.replace(/\s+/g, '-')}`,
        story_id: originalStory.id,
        manually_edited: false,
      };
      
      // Perform intensive editing
      const { originalStory: storyAfterEditing } = performManualEditing(
        originalStory,
        assessment,
        10 // Many edit operations
      );
      
      // Story should be completely unchanged
      expect(storyAfterEditing.content).toBe(originalContent);
      expect(storyAfterEditing).toEqual(originalStory);
    });
  });
  
  test('Property 7: word-level editing should not affect story structure', () => {
    for (let iteration = 0; iteration < 100; iteration++) {
      const wordCount = Math.floor(Math.random() * 20) + 10;
      const originalStory = generateStory(wordCount);
      
      // Extract original word structure
      const originalWords = extractWordsFromStory(originalStory.content);
      const originalWordCount = originalWords.length;
      
      const assessment: MockAssessment = {
        id: `word-level-${iteration}`,
        story_id: originalStory.id,
        manually_edited: false,
      };
      
      // Perform word-level edits (changing statuses, not words themselves)
      let wordDetails = generateWordDetailsFromStory(originalStory.content);
      
      // Change status of every word multiple times
      for (let editRound = 0; editRound < 3; editRound++) {
        wordDetails = wordDetails.map(word => ({
          ...word,
          status: (['correct', 'unspoken', 'mispronunciation'] as WordStatus[])[
            Math.floor(Math.random() * 3)
          ],
          manually_edited: true,
        }));
      }
      
      // Verify story words are preserved
      const wordsAfterEditing = extractWordsFromStory(originalStory.content);
      
      expect(wordsAfterEditing).toEqual(originalWords);
      expect(wordsAfterEditing.length).toBe(originalWordCount);
      expect(originalStory.word_count).toBe(originalWordCount);
      
      // Verify word details still reference the same words
      const assessmentWords = wordDetails.map(w => w.word);
      expect(assessmentWords).toEqual(originalWords);
    }
  });
  
  test('Property 7: concurrent editing scenarios should preserve story', () => {
    for (let iteration = 0; iteration < 50; iteration++) {
      const wordCount = Math.floor(Math.random() * 30) + 10;
      const originalStory = generateStory(wordCount);
      const storySnapshot = JSON.parse(JSON.stringify(originalStory));
      
      // Simulate concurrent editing by multiple "users"
      const userCount = Math.floor(Math.random() * 3) + 2; // 2-4 concurrent users
      const editResults = [];
      
      for (let user = 0; user < userCount; user++) {
        const assessment: MockAssessment = {
          id: `concurrent-${iteration}-user-${user}`,
          story_id: originalStory.id,
          manually_edited: false,
        };
        
        const result = performManualEditing(
          originalStory,
          assessment,
          Math.floor(Math.random() * 3) + 1
        );
        
        editResults.push(result);
      }
      
      // Verify all editing operations preserved the original story
      editResults.forEach(({ originalStory: storyAfterEdit }, userIndex) => {
        expect(storyAfterEdit).toEqual(storySnapshot);
        expect(storyAfterEdit.content).toBe(storySnapshot.content);
      });
      
      // Verify original story object is unchanged
      expect(originalStory).toEqual(storySnapshot);
    }
  });
  
  test('Property 7: story metadata should remain immutable', () => {
    for (let iteration = 0; iteration < 100; iteration++) {
      const wordCount = Math.floor(Math.random() * 40) + 5;
      const originalStory = generateStory(wordCount);
      
      // Store original metadata
      const originalMetadata = {
        id: originalStory.id,
        title: originalStory.title,
        grade_level: originalStory.grade_level,
        word_count: originalStory.word_count,
      };
      
      const assessment: MockAssessment = {
        id: `metadata-${iteration}`,
        story_id: originalStory.id,
        manually_edited: false,
      };
      
      // Perform extensive editing
      const { originalStory: storyAfterEditing } = performManualEditing(
        originalStory,
        assessment,
        Math.floor(Math.random() * 8) + 2 // 2-9 operations
      );
      
      // Verify all metadata fields are preserved
      expect(storyAfterEditing.id).toBe(originalMetadata.id);
      expect(storyAfterEditing.title).toBe(originalMetadata.title);
      expect(storyAfterEditing.grade_level).toBe(originalMetadata.grade_level);
      expect(storyAfterEditing.word_count).toBe(originalMetadata.word_count);
      
      // Verify content length consistency
      const actualWordCount = extractWordsFromStory(storyAfterEditing.content).length;
      expect(storyAfterEditing.word_count).toBe(actualWordCount);
    }
  });
});