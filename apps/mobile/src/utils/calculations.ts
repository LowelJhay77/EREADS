// utils/calculations.ts
import { WordAnalysis, ProficiencyLevel } from '../types/assessment';
import { 
  calculatePhilippineWPM,
  checkPhilippineBenchmarks,
  getPhilippineStandardsConfig 
} from '../constants/philippineStandards';
import { calculatePhilIRIReadingLevel } from '../constants/philIRIStandards';

export interface AssessmentMetrics {
  accuracy: number;
  wpm: number;
  totalWords: number;
  correctWords: number;
  incorrectWords: number;
  unspokenWords: number;
  wordAnalysis: WordAnalysis;
  oralReadingLevel: ProficiencyLevel;
  benchmarkResults?: ReturnType<typeof checkPhilippineBenchmarks>;
  standardsConfig?: ReturnType<typeof getPhilippineStandardsConfig>;
}

/**
 * Calculate Levenshtein distance between two strings
 * Used to measure similarity between words (e.g., "pig" vs "peg" = distance of 1)
 */
const levenshteinDistance = (str1: string, str2: string): number => {
  const len1 = str1.length;
  const len2 = str2.length;
  const matrix: number[][] = [];

  // Initialize matrix
  for (let i = 0; i <= len1; i++) {
    matrix[i] = [i];
  }
  for (let j = 0; j <= len2; j++) {
    matrix[0][j] = j;
  }

  // Fill matrix
  for (let i = 1; i <= len1; i++) {
    for (let j = 1; j <= len2; j++) {
      if (str1[i - 1] === str2[j - 1]) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1, // substitution
          matrix[i][j - 1] + 1,     // insertion
          matrix[i - 1][j] + 1      // deletion
        );
      }
    }
  }

  return matrix[len1][len2];
};

/**
 * Check if two words are similar enough to be considered a substitution
 * Uses Levenshtein distance with a threshold
 */
const areSimilarWords = (word1: string, word2: string): boolean => {
  if (word1 === word2) return true;
  
  const distance = levenshteinDistance(word1, word2);
  const maxLength = Math.max(word1.length, word2.length);
  
  // Allow 1-2 character differences for words longer than 3 characters
  if (maxLength > 3) {
    return distance <= 2;
  }
  
  // For short words, allow only 1 character difference
  return distance <= 1;
};

/**
 * Normalize text for comparison
 * @param text - Input text to normalize
 * @returns Array of normalized words
 */
const normalizeText = (text: string): string[] => {
  return text
    .toLowerCase()
    .replace(/[^\w\s]/g, '') // Remove punctuation
    .replace(/\s+/g, ' ')     // Normalize whitespace
    .trim()
    .split(' ')
    .filter(word => word.length > 0);
};

/**
 * Calculate reading assessment metrics using proper sequence alignment
 * @param storyText - Original story text
 * @param transcribedText - Speech-to-text transcription
 * @param durationSeconds - Recording duration in seconds
 * @param gradeLevel - Student's grade level (optional, for Philippine standards)
 */
export function calculateAssessmentMetrics(
  storyText: string,
  transcribedText: string,
  durationSeconds: number,
  gradeLevel?: string
): AssessmentMetrics {
  // Normalize and tokenize
  const storyWords = normalizeText(storyText);
  const transcribedWords = normalizeText(transcribedText);

  // Use dynamic programming for sequence alignment
  const m = storyWords.length;
  const n = transcribedWords.length;
  
  // Create alignment matrix
  const dp: number[][] = Array(m + 1).fill(0).map(() => Array(n + 1).fill(0));
  const trace: string[][] = Array(m + 1).fill('').map(() => Array(n + 1).fill(''));
  
  // Initialize first row and column
  for (let i = 0; i <= m; i++) {
    dp[i][0] = i;
    trace[i][0] = 'skip';
  }
  for (let j = 0; j <= n; j++) {
    dp[0][j] = j;
    trace[0][j] = 'insert';
  }
  
  // Fill the matrix
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const storyWord = storyWords[i - 1];
      const transcribedWord = transcribedWords[j - 1];
      
      if (storyWord === transcribedWord) {
        // Exact match
        dp[i][j] = dp[i - 1][j - 1];
        trace[i][j] = 'match';
      } else if (areSimilarWords(storyWord, transcribedWord)) {
        // Similar word (substitution)
        dp[i][j] = dp[i - 1][j - 1] + 1;
        trace[i][j] = 'substitute';
      } else {
        // Choose best option: skip, insert, or mismatch
        const skipCost = dp[i - 1][j] + 1;
        const insertCost = dp[i][j - 1] + 1;
        const mismatchCost = dp[i - 1][j - 1] + 2;
        
        const minCost = Math.min(skipCost, insertCost, mismatchCost);
        dp[i][j] = minCost;
        
        if (minCost === skipCost) {
          trace[i][j] = 'skip';
        } else if (minCost === insertCost) {
          trace[i][j] = 'insert';
        } else {
          trace[i][j] = 'mismatch';
        }
      }
    }
  }
  
  // Backtrack to count correct, incorrect, and skipped words
  let i = m;
  let j = n;
  let correctWords = 0;
  let incorrectWords = 0;
  let skippedWords = 0;
  
  while (i > 0 || j > 0) {
    const operation = trace[i][j];
    
    if (operation === 'match') {
      correctWords++;
      i--;
      j--;
    } else if (operation === 'substitute') {
      incorrectWords++; // Similar but not exact
      i--;
      j--;
    } else if (operation === 'skip') {
      skippedWords++; // Word in story not read
      i--;
    } else if (operation === 'insert') {
      // Extra word read (not in story) - don't count against total
      j--;
    } else if (operation === 'mismatch') {
      incorrectWords++; // Completely different word
      i--;
      j--;
    } else {
      break;
    }
  }

  // Calculate metrics
  const totalWords = storyWords.length;
  const unspokenWords = skippedWords; // Alias for consistency

  // Create WordAnalysis object matching existing interface
  const wordAnalysis: WordAnalysis = {
    total_words: totalWords,
    correct_words: correctWords,
    incorrect_words: incorrectWords,
    skipped_words: skippedWords,
    self_corrections: 0, // Not detectable from simple comparison
  };

  // Calculate accuracy: (correct words / total story words) × 100
  const accuracy = totalWords > 0 ? 
    Math.round((correctWords / totalWords) * 1000) / 10 : 0; // Round to 1 decimal

  // Calculate WPM
  let wpm: number;
  if (gradeLevel) {
    // Use Philippine DepEd method if grade level provided
    wpm = calculatePhilippineWPM(totalWords, correctWords, durationSeconds, 0);
  } else {
    // Standard method: total transcribed words divided by time
    const minutes = durationSeconds / 60;
    wpm = minutes > 0 ? Math.round((transcribedWords.length / minutes) * 100) / 100 : 0;
  }

  // Determine oral reading level using Phil-IRI standards (universal, not grade-specific)
  const oralReadingLevel: ProficiencyLevel = calculatePhilIRIReadingLevel(accuracy);

  // Get Philippine standards if grade level provided
  let benchmarkResults: ReturnType<typeof checkPhilippineBenchmarks> | undefined;
  let standardsConfig: ReturnType<typeof getPhilippineStandardsConfig> | undefined;
  
  if (gradeLevel) {
    benchmarkResults = checkPhilippineBenchmarks(accuracy, wpm, gradeLevel);
    standardsConfig = getPhilippineStandardsConfig(gradeLevel);
  }

  return {
    accuracy,
    wpm,
    totalWords,
    correctWords,
    incorrectWords,
    unspokenWords,
    wordAnalysis,
    oralReadingLevel,
    benchmarkResults,
    standardsConfig,
  };
}

/**
 * Calculate accuracy percentage from word analysis
 * @param wordAnalysis - Word analysis object
 * @returns Accuracy percentage (0-100)
 */
export const calculateAccuracy = (wordAnalysis: WordAnalysis): number => {
  if (wordAnalysis.total_words === 0) {
    return 0;
  }

  const accuracy = (wordAnalysis.correct_words / wordAnalysis.total_words) * 100;
  return Math.round(accuracy * 100) / 100; // Round to 2 decimal places
};

/**
 * Calculate words per minute
 * @param wordCount - Total number of words read
 * @param durationInSeconds - Reading duration in seconds
 * @param method - Calculation method ('standard' or 'philippine')
 * @param correctWords - Number of correct words (for Philippine method)
 * @param selfCorrections - Number of self-corrections (for Philippine method)
 * @returns WPM value
 */
export const calculateWordsPerMinute = (
  wordCount: number,
  durationInSeconds: number,
  method: 'standard' | 'philippine' = 'standard',
  correctWords?: number,
  selfCorrections?: number
): number => {
  if (durationInSeconds === 0) {
    return 0;
  }

  if (method === 'philippine' && correctWords !== undefined) {
    return calculatePhilippineWPM(wordCount, correctWords, durationInSeconds, selfCorrections);
  }

  // Standard method: total words divided by time
  const minutes = durationInSeconds / 60;
  const wpm = wordCount / minutes;
  return Math.round(wpm * 100) / 100; // Round to 2 decimal places
};