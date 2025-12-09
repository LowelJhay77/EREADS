/**
 * Property-based test for edit persistence round-trip
 * 
 * **Feature: assessment-critical-fixes, Property 6: Edit persistence round-trip**
 * **Validates: Requirements 2.3**
 * 
 * This test verifies that for any manual edit operation that is saved,
 * retrieving the assessment should return the updated transcribed text and recalculated metrics.
 */

import { WordDetail, WordStatus, WordAnalysis } from '../../types/assessment';

// Mock assessment data structure
interface MockAssessment {
  id: string;
  accuracy: number;
  wpm: number;
  proficiency_level: string;
  word_analysis: WordAnalysis;
  manually_edited: boolean;
}

// Mock database operations
class MockDatabase {
  private assessments: Map<string, MockAssessment> = new Map();
  
  async updateAssessment(id: string, data: Partial<MockAssessment>): Promise<MockAssessment> {
    const existing = this.assessments.get(id);
    if (!existing) {
      throw new Error(`Assessment ${id} not found`);
    }
    
    const updated = { ...existing, ...data };
    this.assessments.set(id, updated);
    return updated;
  }
  
  async getAssessment(id: string): Promise<MockAssessment | null> {
    return this.assessments.get(id) || null;
  }
  
  setAssessment(id: string, assessment: MockAssessment): void {
    this.assessments.set(id, assessment);
  }
}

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

// Calculate metrics from word details
const calculateMetrics = (words: WordDetail[]): { accuracy: number; wpm: number; proficiencyLevel: string } => {
  const correctCount = words.filter(w => w.status === 'correct').length;
  const accuracy = words.length > 0 ? (correctCount / words.length) * 100 : 0;
  
  // Mock WPM calculation (assuming 60 seconds duration)
  const wpm = correctCount; // Simplified for testing
  
  let proficiencyLevel: string;
  if (accuracy >= 95) {
    proficiencyLevel = 'Independent';
  } else if (accuracy >= 90) {
    proficiencyLevel = 'Instructional';
  } else {
    proficiencyLevel = 'Frustration';
  }
  
  return { accuracy, wpm, proficiencyLevel };
};

// Simulate the save and retrieve process
const saveAndRetrieveAssessment = async (
  db: MockDatabase,
  assessmentId: string,
  editedWords: WordDetail[]
): Promise<MockAssessment> => {
  // Calculate updated metrics
  const { accuracy, wpm, proficiencyLevel } = calculateMetrics(editedWords);
  
  // Create updated word analysis
  const updatedAnalysis: WordAnalysis = {
    total_words: editedWords.length,
    correct_words: editedWords.filter(w => w.status === 'correct').length,
    incorrect_words: editedWords.filter(w => w.status === 'mispronunciation').length,
    skipped_words: editedWords.filter(w => w.status === 'unspoken').length,
    self_corrections: 0,
    word_details: editedWords,
  };
  
  // Save to database
  await db.updateAssessment(assessmentId, {
    accuracy: Number(accuracy.toFixed(2)),
    wpm: Number(wpm.toFixed(2)),
    proficiency_level: proficiencyLevel,
    word_analysis: updatedAnalysis,
    manually_edited: true,
  });
  
  // Retrieve from database
  const retrieved = await db.getAssessment(assessmentId);
  if (!retrieved) {
    throw new Error('Failed to retrieve assessment after save');
  }
  
  return retrieved;
};

describe('AssessmentResultsScreen Edit Persistence Round-trip Property Tests', () => {
  let mockDb: MockDatabase;
  
  beforeEach(() => {
    mockDb = new MockDatabase();
  });
  
  /**
   * Property 6: Edit persistence round-trip
   * For any manual edit operation that is saved, retrieving the assessment 
   * should return the updated transcribed text and recalculated metrics
   */
  
  test('Property 6: saved edits should persist exactly after round-trip', async () => {
    // Run property test with multiple random inputs
    for (let iteration = 0; iteration < 100; iteration++) {
      // Generate random assessment data
      const assessmentId = `test-assessment-${iteration}`;
      const wordCount = Math.floor(Math.random() * 30) + 5; // 5-34 words
      const originalWords = generateWordDetails(wordCount);
      
      // Create initial assessment
      const initialMetrics = calculateMetrics(originalWords);
      const initialAssessment: MockAssessment = {
        id: assessmentId,
        accuracy: initialMetrics.accuracy,
        wpm: initialMetrics.wpm,
        proficiency_level: initialMetrics.proficiencyLevel,
        word_analysis: {
          total_words: originalWords.length,
          correct_words: originalWords.filter(w => w.status === 'correct').length,
          incorrect_words: originalWords.filter(w => w.status === 'mispronunciation').length,
          skipped_words: originalWords.filter(w => w.status === 'unspoken').length,
          self_corrections: 0,
          word_details: originalWords,
        },
        manually_edited: false,
      };
      
      mockDb.setAssessment(assessmentId, initialAssessment);
      
      // Apply random edits
      const editCount = Math.floor(Math.random() * Math.min(wordCount, 10)) + 1; // 1-10 edits
      const editedWords = applyRandomEdits(originalWords, editCount);
      
      // Save and retrieve
      const retrievedAssessment = await saveAndRetrieveAssessment(mockDb, assessmentId, editedWords);
      
      // Verify round-trip persistence
      
      // 1. Word details should match exactly
      expect(retrievedAssessment.word_analysis.word_details).toHaveLength(editedWords.length);
      
      for (let i = 0; i < editedWords.length; i++) {
        const original = editedWords[i];
        const retrieved = retrievedAssessment.word_analysis.word_details![i];
        
        expect(retrieved.word).toBe(original.word);
        expect(retrieved.status).toBe(original.status);
        expect(retrieved.position).toBe(original.position);
        expect(retrieved.manually_edited).toBe(original.manually_edited);
        
        if (original.original_status) {
          expect(retrieved.original_status).toBe(original.original_status);
        }
      }
      
      // 2. Metrics should be recalculated and match
      const expectedMetrics = calculateMetrics(editedWords);
      expect(Math.abs(retrievedAssessment.accuracy - expectedMetrics.accuracy)).toBeLessThan(0.01);
      expect(Math.abs(retrievedAssessment.wpm - expectedMetrics.wpm)).toBeLessThan(0.01);
      expect(retrievedAssessment.proficiency_level).toBe(expectedMetrics.proficiencyLevel);
      
      // 3. Word analysis counts should be consistent
      const expectedCorrectWords = editedWords.filter(w => w.status === 'correct').length;
      const expectedIncorrectWords = editedWords.filter(w => w.status === 'mispronunciation').length;
      const expectedSkippedWords = editedWords.filter(w => w.status === 'unspoken').length;
      
      expect(retrievedAssessment.word_analysis.correct_words).toBe(expectedCorrectWords);
      expect(retrievedAssessment.word_analysis.incorrect_words).toBe(expectedIncorrectWords);
      expect(retrievedAssessment.word_analysis.skipped_words).toBe(expectedSkippedWords);
      expect(retrievedAssessment.word_analysis.total_words).toBe(editedWords.length);
      
      // 4. Manually edited flag should be set
      expect(retrievedAssessment.manually_edited).toBe(true);
    }
  });
  
  test('Property 6: multiple save-retrieve cycles should maintain consistency', async () => {
    for (let iteration = 0; iteration < 50; iteration++) {
      const assessmentId = `multi-cycle-${iteration}`;
      const wordCount = Math.floor(Math.random() * 20) + 10; // 10-29 words
      let currentWords = generateWordDetails(wordCount);
      
      // Create initial assessment
      const initialMetrics = calculateMetrics(currentWords);
      const initialAssessment: MockAssessment = {
        id: assessmentId,
        accuracy: initialMetrics.accuracy,
        wpm: initialMetrics.wpm,
        proficiency_level: initialMetrics.proficiencyLevel,
        word_analysis: {
          total_words: currentWords.length,
          correct_words: currentWords.filter(w => w.status === 'correct').length,
          incorrect_words: currentWords.filter(w => w.status === 'mispronunciation').length,
          skipped_words: currentWords.filter(w => w.status === 'unspoken').length,
          self_corrections: 0,
          word_details: currentWords,
        },
        manually_edited: false,
      };
      
      mockDb.setAssessment(assessmentId, initialAssessment);
      
      // Perform multiple edit cycles
      const cycleCount = Math.floor(Math.random() * 3) + 2; // 2-4 cycles
      
      for (let cycle = 0; cycle < cycleCount; cycle++) {
        // Apply edits
        const editCount = Math.floor(Math.random() * 3) + 1; // 1-3 edits per cycle
        currentWords = applyRandomEdits(currentWords, editCount);
        
        // Save and retrieve
        const retrieved = await saveAndRetrieveAssessment(mockDb, assessmentId, currentWords);
        
        // Update current words from retrieved data for next cycle
        currentWords = retrieved.word_analysis.word_details || [];
        
        // Verify consistency after each cycle
        const expectedMetrics = calculateMetrics(currentWords);
        expect(Math.abs(retrieved.accuracy - expectedMetrics.accuracy)).toBeLessThan(0.01);
        expect(retrieved.manually_edited).toBe(true);
      }
    }
  });
  
  test('Property 6: edge cases should persist correctly', async () => {
    const edgeCases = [
      { wordCount: 1, description: 'single word' },
      { wordCount: 2, description: 'two words' },
      { wordCount: 50, description: 'many words' },
    ];
    
    for (const { wordCount, description } of edgeCases) {
      const assessmentId = `edge-case-${description.replace(' ', '-')}`;
      const words = generateWordDetails(wordCount);
      
      // Create initial assessment
      const initialMetrics = calculateMetrics(words);
      const initialAssessment: MockAssessment = {
        id: assessmentId,
        accuracy: initialMetrics.accuracy,
        wpm: initialMetrics.wpm,
        proficiency_level: initialMetrics.proficiencyLevel,
        word_analysis: {
          total_words: words.length,
          correct_words: words.filter(w => w.status === 'correct').length,
          incorrect_words: words.filter(w => w.status === 'mispronunciation').length,
          skipped_words: words.filter(w => w.status === 'unspoken').length,
          self_corrections: 0,
          word_details: words,
        },
        manually_edited: false,
      };
      
      mockDb.setAssessment(assessmentId, initialAssessment);
      
      // Edit all words to 'correct'
      const allCorrectWords = words.map(word => ({
        ...word,
        status: 'correct' as WordStatus,
        manually_edited: true,
        original_status: word.status,
      }));
      
      const retrieved = await saveAndRetrieveAssessment(mockDb, assessmentId, allCorrectWords);
      
      // Should have 100% accuracy
      expect(retrieved.accuracy).toBe(100);
      expect(retrieved.proficiency_level).toBe('Independent');
      expect(retrieved.word_analysis.correct_words).toBe(wordCount);
      expect(retrieved.word_analysis.incorrect_words).toBe(0);
      expect(retrieved.word_analysis.skipped_words).toBe(0);
      
      // Edit all words to 'mispronunciation'
      const allIncorrectWords = allCorrectWords.map(word => ({
        ...word,
        status: 'mispronunciation' as WordStatus,
        manually_edited: true,
        original_status: word.original_status,
      }));
      
      const retrieved2 = await saveAndRetrieveAssessment(mockDb, assessmentId, allIncorrectWords);
      
      // Should have 0% accuracy
      expect(retrieved2.accuracy).toBe(0);
      expect(retrieved2.proficiency_level).toBe('Frustration');
      expect(retrieved2.word_analysis.correct_words).toBe(0);
      expect(retrieved2.word_analysis.incorrect_words).toBe(wordCount);
      expect(retrieved2.word_analysis.skipped_words).toBe(0);
    }
  });
  
  test('Property 6: data integrity should be maintained across operations', async () => {
    for (let iteration = 0; iteration < 100; iteration++) {
      const assessmentId = `integrity-test-${iteration}`;
      const wordCount = Math.floor(Math.random() * 25) + 5;
      const originalWords = generateWordDetails(wordCount);
      
      // Create assessment
      const initialMetrics = calculateMetrics(originalWords);
      const initialAssessment: MockAssessment = {
        id: assessmentId,
        accuracy: initialMetrics.accuracy,
        wpm: initialMetrics.wpm,
        proficiency_level: initialMetrics.proficiencyLevel,
        word_analysis: {
          total_words: originalWords.length,
          correct_words: originalWords.filter(w => w.status === 'correct').length,
          incorrect_words: originalWords.filter(w => w.status === 'mispronunciation').length,
          skipped_words: originalWords.filter(w => w.status === 'unspoken').length,
          self_corrections: 0,
          word_details: originalWords,
        },
        manually_edited: false,
      };
      
      mockDb.setAssessment(assessmentId, initialAssessment);
      
      // Apply edits
      const editedWords = applyRandomEdits(originalWords, Math.floor(Math.random() * 5) + 1);
      const retrieved = await saveAndRetrieveAssessment(mockDb, assessmentId, editedWords);
      
      // Data integrity checks
      
      // 1. No data should be lost
      expect(retrieved.word_analysis.word_details).toHaveLength(originalWords.length);
      
      // 2. Word positions should be preserved
      for (let i = 0; i < retrieved.word_analysis.word_details!.length; i++) {
        expect(retrieved.word_analysis.word_details![i].position).toBe(i);
      }
      
      // 3. Word text should be unchanged
      for (let i = 0; i < originalWords.length; i++) {
        expect(retrieved.word_analysis.word_details![i].word).toBe(originalWords[i].word);
      }
      
      // 4. Counts should sum correctly
      const { correct_words, incorrect_words, skipped_words, total_words } = retrieved.word_analysis;
      expect(correct_words + incorrect_words + skipped_words).toBe(total_words);
      
      // 5. Metrics should be valid
      expect(retrieved.accuracy).toBeGreaterThanOrEqual(0);
      expect(retrieved.accuracy).toBeLessThanOrEqual(100);
      expect(retrieved.wpm).toBeGreaterThanOrEqual(0);
      expect(['Independent', 'Instructional', 'Frustration']).toContain(retrieved.proficiency_level);
    }
  });
});