import { WordAnalysis, Token, WordStatus } from '../types/assessment';
import * as FileSystem from 'expo-file-system/legacy';
import { supabase } from '../api/supabaseClient';
import { 
  calculatePhilippineWPM, 
  getPhilippineStandardsConfig,
  checkPhilippineBenchmarks,
  WPMCalculationMethod 
} from '../constants/philippineStandards';
import { calculatePhilIRIReadingLevel } from '../constants/philIRIStandards';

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
 * Tokenize text into word and punctuation tokens
 * Treats each punctuation mark as a separate token with its own status
 * 
 * @param text - The text to tokenize
 * @param defaultStatus - Default status for all tokens (default: 'correct')
 * @returns Array of tokens with type, text, position, and status
 * 
 * Requirements: 3.1
 */
export const tokenizeWithPunctuation = (
  text: string,
  defaultStatus: WordStatus = 'correct'
): Token[] => {
  const tokens: Token[] = [];
  let position = 0;
  
  // Regular expression to match words and punctuation separately
  // \w+ matches word characters (letters, digits, underscore)
  // [^\w\s] matches punctuation (anything that's not a word character or whitespace)
  const tokenRegex = /\w+|[^\w\s]/g;
  
  let match;
  while ((match = tokenRegex.exec(text)) !== null) {
    const tokenText = match[0];
    
    // Determine if this is a word or punctuation
    const isWord = /\w+/.test(tokenText);
    
    tokens.push({
      text: tokenText,
      type: isWord ? 'word' : 'punctuation',
      status: defaultStatus,
      position: position++,
    });
  }
  
  return tokens;
};

/**
 * Calculate word analysis from transcribed text and original story
 * 
 * IMPORTANT LIMITATION:
 * This is a simplified position-by-position comparison for testing purposes.
 * It does NOT handle:
 * - Word substitutions (e.g., "Pig" → "Peg")
 * - Out-of-order reading (e.g., skipping around)
 * - Insertions/deletions that shift alignment
 * 
 * For production, implement a proper sequence alignment algorithm:
 * - Levenshtein Distance (edit distance)
 * - Smith-Waterman Algorithm (local alignment)
 * - Needleman-Wunsch Algorithm (global alignment)
 * 
 * These algorithms will correctly identify:
 * - Substitutions: "The Pig I BIG" → "The Peg I Beg" (2 substitutions)
 * - Insertions: "The Pig" → "The Big Pig" (1 insertion)
 * - Deletions: "The Big Pig" → "The Pig" (1 deletion)
 * - Transpositions: "The Pig" → "Pig The" (words swapped)
 */
export const calculateWordAnalysis = (
  storyContent: string,
  transcribedText: string
): WordAnalysis => {
  // Split story into words (removing punctuation and converting to lowercase)
  const storyWords = storyContent
    .toLowerCase()
    .replace(/[^\w\s]/g, '')
    .split(/\s+/)
    .filter(word => word.length > 0);

  // Split transcribed text into words
  const transcribedWords = transcribedText
    .toLowerCase()
    .replace(/[^\w\s]/g, '')
    .split(/\s+/)
    .filter(word => word.length > 0);

  const totalWords = storyWords.length;
  let correctWords = 0;
  let incorrectWords = 0;
  let skippedWords = 0;
  let selfCorrections = 0;

  // Use dynamic programming for sequence alignment
  // This handles substitutions, insertions, and deletions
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
      // Extra word read (not in story) - don't count
      j--;
    } else if (operation === 'mismatch') {
      incorrectWords++; // Completely different word
      i--;
      j--;
    } else {
      break;
    }
  }

  return {
    total_words: totalWords,
    correct_words: correctWords,
    incorrect_words: incorrectWords,
    skipped_words: skippedWords,
    self_corrections: selfCorrections,
  };
};

/**
 * Calculate reading accuracy percentage
 */
export const calculateAccuracy = (wordAnalysis: WordAnalysis): number => {
  if (wordAnalysis.total_words === 0) {
    return 0;
  }

  const accuracy = (wordAnalysis.correct_words / wordAnalysis.total_words) * 100;
  return Math.round(accuracy * 100) / 100; // Round to 2 decimal places
};

/**
 * Calculate words per minute (WPM) using specified method
 * 
 * @param wordCount - Total number of words in the text
 * @param correctWords - Number of correctly read words (for Philippine method)
 * @param durationInSeconds - Reading duration in seconds
 * @param method - Calculation method ('standard' or 'deped_approved')
 * @param selfCorrections - Number of self-corrections (for Philippine method)
 * @returns WPM calculated using the specified method
 */
export const calculateWordsPerMinute = (
  wordCount: number,
  durationInSeconds: number,
  method: WPMCalculationMethod = 'standard',
  correctWords?: number,
  selfCorrections?: number
): number => {
  // Validate inputs
  if (durationInSeconds <= 0) {
    console.warn('Invalid duration for WPM calculation:', durationInSeconds);
    return 0;
  }

  if (wordCount <= 0) {
    console.warn('Invalid word count for WPM calculation:', wordCount);
    return 0;
  }

  if (method === 'deped_approved' && correctWords !== undefined) {
    return calculatePhilippineWPM(wordCount, correctWords, durationInSeconds, selfCorrections);
  }

  // Standard method: word_count / (duration_in_seconds / 60)
  const minutes = durationInSeconds / 60;
  const wpm = wordCount / minutes;
  return Math.round(wpm * 100) / 100; // Round to 2 decimal places
};

/**
 * Calculate assessment results using Philippine DepEd standards
 * 
 * @param wordAnalysis - Word analysis results
 * @param durationInSeconds - Reading duration in seconds
 * @param gradeLevel - Student's grade level
 * @returns Complete assessment results with Philippine standards
 */
export const calculatePhilippineAssessmentResults = (
  wordAnalysis: WordAnalysis,
  durationInSeconds: number,
  gradeLevel: string
): {
  accuracy: number;
  wpm: number;
  proficiencyLevel: string;
  benchmarkResults: ReturnType<typeof checkPhilippineBenchmarks>;
  standardsConfig: ReturnType<typeof getPhilippineStandardsConfig>;
} => {
  // Validate grade level input
  if (!gradeLevel || gradeLevel.trim() === '') {
    console.warn('Invalid grade level provided to calculatePhilippineAssessmentResults:', gradeLevel);
    gradeLevel = '1'; // Default to Grade 1 if invalid
  }

  // Calculate accuracy
  const accuracy = calculateAccuracy(wordAnalysis);
  
  // Calculate WPM using Philippine DepEd method with grade-specific considerations
  const wpm = calculatePhilippineWPM(
    wordAnalysis.total_words,
    wordAnalysis.correct_words,
    durationInSeconds,
    wordAnalysis.self_corrections
  );
  
  // Get proficiency level using Phil-IRI standards (universal, not grade-specific)
  const proficiencyLevel = calculatePhilIRIReadingLevel(accuracy);
  
  // Check benchmark performance against grade-specific targets
  const benchmarkResults = checkPhilippineBenchmarks(accuracy, wpm, gradeLevel);
  
  // Get complete standards configuration for the grade
  const standardsConfig = getPhilippineStandardsConfig(gradeLevel);
  
  console.log(`Grade ${gradeLevel} Assessment Results:`, {
    accuracy: `${accuracy}%`,
    wpm: `${wpm} WPM`,
    proficiencyLevel,
    benchmarkTargets: {
      accuracy: `${standardsConfig.benchmarks.accuracy_target}%`,
      wpm: `${standardsConfig.benchmarks.wpm_target} WPM`
    },
    meetsTargets: benchmarkResults.meetsBothBenchmarks
  });
  
  return {
    accuracy,
    wpm,
    proficiencyLevel,
    benchmarkResults,
    standardsConfig,
  };
};



/**
 * Error types for audio processing
 */
export enum AudioProcessingErrorType {
  NETWORK_ERROR = 'NETWORK_ERROR',
  API_KEY_ERROR = 'API_KEY_ERROR',
  TRANSCRIPTION_ERROR = 'TRANSCRIPTION_ERROR',
  TIMEOUT_ERROR = 'TIMEOUT_ERROR',
  FILE_READ_ERROR = 'FILE_READ_ERROR',
  UNKNOWN_ERROR = 'UNKNOWN_ERROR',
}

/**
 * Custom error class for audio processing
 */
export class AudioProcessingError extends Error {
  type: AudioProcessingErrorType;
  originalError?: Error;
  userMessage: string;

  constructor(
    type: AudioProcessingErrorType,
    message: string,
    userMessage: string,
    originalError?: Error
  ) {
    super(message);
    this.name = 'AudioProcessingError';
    this.type = type;
    this.userMessage = userMessage;
    this.originalError = originalError;
  }
}

/**
 * Classify error type based on error message and properties
 */
const classifyError = (error: any): AudioProcessingErrorType => {
  const errorMessage = error?.message?.toLowerCase() || '';
  
  // Network errors
  if (
    errorMessage.includes('network') ||
    errorMessage.includes('fetch') ||
    errorMessage.includes('connection') ||
    errorMessage.includes('offline') ||
    error?.code === 'NETWORK_ERROR'
  ) {
    return AudioProcessingErrorType.NETWORK_ERROR;
  }
  
  // API key errors
  if (
    errorMessage.includes('api_key') ||
    errorMessage.includes('api key') ||
    errorMessage.includes('assemblyai_api_key') ||
    errorMessage.includes('unauthorized') ||
    errorMessage.includes('authentication') ||
    error?.status === 401
  ) {
    return AudioProcessingErrorType.API_KEY_ERROR;
  }
  
  // Timeout errors
  if (
    errorMessage.includes('timeout') ||
    errorMessage.includes('timed out') ||
    errorMessage.includes('time out') ||
    error?.code === 'TIMEOUT'
  ) {
    return AudioProcessingErrorType.TIMEOUT_ERROR;
  }
  
  // Transcription errors
  if (
    errorMessage.includes('transcription') ||
    errorMessage.includes('audio quality') ||
    errorMessage.includes('unable to analyze') ||
    errorMessage.includes('processing failed')
  ) {
    return AudioProcessingErrorType.TRANSCRIPTION_ERROR;
  }
  
  // File read errors
  if (
    errorMessage.includes('file') ||
    errorMessage.includes('read') ||
    errorMessage.includes('uri')
  ) {
    return AudioProcessingErrorType.FILE_READ_ERROR;
  }
  
  return AudioProcessingErrorType.UNKNOWN_ERROR;
};

/**
 * Get user-friendly error message based on error type
 */
const getUserFriendlyMessage = (errorType: AudioProcessingErrorType): string => {
  switch (errorType) {
    case AudioProcessingErrorType.NETWORK_ERROR:
      return 'No internet connection. Please check your network and try again.';
    
    case AudioProcessingErrorType.API_KEY_ERROR:
      return 'Speech analysis is not properly configured. Please contact support.';
    
    case AudioProcessingErrorType.TRANSCRIPTION_ERROR:
      return 'Unable to analyze the recording. The audio may be unclear or too short. Please try recording again.';
    
    case AudioProcessingErrorType.TIMEOUT_ERROR:
      return 'The analysis is taking longer than expected. Please try again with a shorter recording.';
    
    case AudioProcessingErrorType.FILE_READ_ERROR:
      return 'Unable to read the audio file. Please try recording again.';
    
    case AudioProcessingErrorType.UNKNOWN_ERROR:
    default:
      return 'An unexpected error occurred. Please try again.';
  }
};

/**
 * Log error to system logs with full details
 */
const logProcessingError = async (
  errorType: AudioProcessingErrorType,
  error: Error,
  context: {
    audioUri: string;
    duration: number;
    storyLength: number;
    attempt?: number;
  }
): Promise<void> => {
  try {
    await supabase.from('system_logs').insert({
      level: 'error',
      message: `Audio processing failed: ${errorType}`,
      details: {
        errorType,
        errorMessage: error.message,
        errorStack: error.stack,
        audioUri: context.audioUri,
        duration: context.duration,
        storyLength: context.storyLength,
        attempt: context.attempt,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (logError) {
    console.error('Failed to log error to system_logs:', logError);
  }
};

/**
 * Check if error is retryable
 */
const isRetryableError = (errorType: AudioProcessingErrorType): boolean => {
  // Don't retry configuration errors
  if (errorType === AudioProcessingErrorType.API_KEY_ERROR) {
    return false;
  }
  
  // Don't retry file read errors (file won't magically appear)
  if (errorType === AudioProcessingErrorType.FILE_READ_ERROR) {
    return false;
  }
  
  // Retry network, timeout, and transcription errors
  return true;
};

/**
 * Process audio recording with retry logic
 * Internal function that performs a single attempt
 */
const processAudioRecordingAttempt = async (
  audioUri: string,
  storyContent: string,
  duration: number
): Promise<{
  wordAnalysis: WordAnalysis;
  accuracy: number;
  wordsPerMinute: number;
  transcribedText?: string;
}> => {
  console.log('=== PROCESSING REAL AUDIO ===');
  console.log('Audio URI:', audioUri);
  console.log('Duration:', duration, 'seconds');
  console.log('Expected text length:', storyContent.length);

  // Read audio file and convert to base64
  let audioBase64: string;
  try {
    audioBase64 = await FileSystem.readAsStringAsync(audioUri, {
      encoding: 'base64',
    });
    console.log('Audio file read, size:', audioBase64.length, 'bytes (base64)');
  } catch (error) {
    const errorType = AudioProcessingErrorType.FILE_READ_ERROR;
    throw new AudioProcessingError(
      errorType,
      `Failed to read audio file: ${error instanceof Error ? error.message : String(error)}`,
      getUserFriendlyMessage(errorType),
      error instanceof Error ? error : undefined
    );
  }

  // Call Supabase Edge Function
  const { data: functionData, error: functionError } = await supabase.functions.invoke(
    'analyze-speech',
    {
      body: {
        audio: audioBase64,
        expectedText: storyContent,
        duration: duration,
      },
    }
  );

  if (functionError) {
    console.error('Edge function error:', functionError);
    const errorType = classifyError(functionError);
    throw new AudioProcessingError(
      errorType,
      `Speech analysis failed: ${functionError.message}`,
      getUserFriendlyMessage(errorType),
      functionError instanceof Error ? functionError : undefined
    );
  }

  if (!functionData) {
    const errorType = AudioProcessingErrorType.TRANSCRIPTION_ERROR;
    throw new AudioProcessingError(
      errorType,
      'No data returned from speech analysis',
      getUserFriendlyMessage(errorType)
    );
  }

  console.log('Analysis complete');
  console.log('Accuracy:', functionData.accuracy + '%');
  console.log('WPM:', functionData.wpm);
  console.log('Words analyzed:', functionData.wordAnalysis?.length || 0);

  // Convert Edge Function response to mobile app format
  const wordAnalysis: WordAnalysis = {
    total_words: functionData.wordAnalysis.length,
    correct_words: functionData.wordAnalysis.filter((w: any) => w.status === 'correct').length,
    incorrect_words: functionData.wordAnalysis.filter((w: any) => w.status === 'mispronunciation').length,
    skipped_words: functionData.wordAnalysis.filter((w: any) => w.status === 'unspoken').length,
    self_corrections: 0, // Not tracked by AssemblyAI
  };

  console.log('Word analysis:', wordAnalysis);
  console.log('===========================');

  return {
    wordAnalysis,
    accuracy: functionData.accuracy,
    wordsPerMinute: functionData.wpm,
    transcribedText: functionData.transcribedText,
  };
};

/**
 * Process audio recording using real AssemblyAI analysis
 * Sends audio to Supabase Edge Function which calls AssemblyAI
 * Implements retry logic with exponential backoff for transient failures
 * 
 * @param audioUri - URI of the audio file to process
 * @param storyContent - Expected text content for comparison
 * @param duration - Duration of the recording in seconds
 * @param maxRetries - Maximum number of retry attempts (default: 3)
 * @returns Word analysis, accuracy, WPM, and transcribed text
 * @throws AudioProcessingError with user-friendly message
 */
export const processAudioRecording = async (
  audioUri: string,
  storyContent: string,
  duration: number,
  maxRetries: number = 3
): Promise<{
  wordAnalysis: WordAnalysis;
  accuracy: number;
  wordsPerMinute: number;
  transcribedText?: string;
}> => {
  let lastError: AudioProcessingError | null = null;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      console.log(`Processing attempt ${attempt}/${maxRetries}`);
      
      const result = await processAudioRecordingAttempt(
        audioUri,
        storyContent,
        duration
      );
      
      // Success - return result
      return result;
      
    } catch (error) {
      console.error(`Attempt ${attempt} failed:`, error);
      
      // Convert to AudioProcessingError if it's not already
      if (error instanceof AudioProcessingError) {
        lastError = error;
      } else {
        const errorType = classifyError(error);
        lastError = new AudioProcessingError(
          errorType,
          error instanceof Error ? error.message : String(error),
          getUserFriendlyMessage(errorType),
          error instanceof Error ? error : undefined
        );
      }
      
      // Log error to system logs
      await logProcessingError(
        lastError.type,
        lastError,
        {
          audioUri,
          duration,
          storyLength: storyContent.length,
          attempt,
        }
      );
      
      // Check if error is retryable
      if (!isRetryableError(lastError.type)) {
        console.log(`Error type ${lastError.type} is not retryable, failing immediately`);
        throw lastError;
      }
      
      // If this was the last attempt, throw the error
      if (attempt >= maxRetries) {
        console.log(`Max retries (${maxRetries}) reached, failing`);
        throw lastError;
      }
      
      // Wait before retry with exponential backoff
      // Attempt 1: 2s, Attempt 2: 4s, Attempt 3: 8s
      const waitTime = Math.pow(2, attempt) * 1000;
      console.log(`Waiting ${waitTime}ms before retry...`);
      await new Promise<void>(resolve => setTimeout(resolve, waitTime));
    }
  }

  // This should never be reached, but TypeScript needs it
  throw lastError || new AudioProcessingError(
    AudioProcessingErrorType.UNKNOWN_ERROR,
    'Processing failed after retries',
    getUserFriendlyMessage(AudioProcessingErrorType.UNKNOWN_ERROR)
  );
};

/**
 * Estimate duration from existing WPM and word count
 * Used when duration data is missing but WPM is available
 * 
 * @param wordCount - Total number of words
 * @param wpm - Words per minute
 * @returns Estimated duration in seconds
 */
export const estimateDurationFromWPM = (wordCount: number, wpm: number): number => {
  if (wpm <= 0 || wordCount <= 0) {
    return 0;
  }
  
  // duration = (word_count / wpm) * 60
  const estimatedDuration = (wordCount / wpm) * 60;
  return Math.round(estimatedDuration * 100) / 100; // Round to 2 decimal places
};

/**
 * Validate assessment data before saving
 */
export const validateAssessmentData = (data: {
  studentId: string;
  storyId: string;
  duration: number;
  audioUri: string;
}): { isValid: boolean; errors: string[] } => {
  const errors: string[] = [];

  if (!data.studentId || data.studentId.trim() === '') {
    errors.push('Student ID is required');
  }

  if (!data.storyId || data.storyId.trim() === '') {
    errors.push('Story ID is required');
  }

  if (data.duration <= 0) {
    errors.push('Duration must be greater than 0');
  }

  if (!data.audioUri || data.audioUri.trim() === '') {
    errors.push('Audio recording is required');
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
};

