// Assessment-related types

/**
 * Proficiency level classification
 */
export type ProficiencyLevel = 'Independent' | 'Instructional' | 'Frustration';

export interface WordAnalysis {
  total_words: number;
  correct_words: number;
  incorrect_words: number;
  skipped_words: number;
  self_corrections: number;
  word_details?: WordDetail[]; // Detailed word-by-word analysis
}

export type WordStatus = 'correct' | 'unspoken' | 'mispronunciation' | 'omission';

export interface WordDetail {
  word: string;
  status: WordStatus;
  position: number;
  accuracyScore?: number;  // Azure word-level accuracy score (0-100)
  errorType?: string;      // Azure error type: None, Mispronunciation, Omission, Insertion
  original_status?: WordStatus;  // Track original AI classification
  manually_edited?: boolean;  // Flag for manual overrides
}

/**
 * Token interface for punctuation handling
 * Represents a single word or punctuation mark in the reference text
 */
export interface Token {
  text: string;                    // The actual text (word or punctuation)
  type: 'word' | 'punctuation';   // Token type
  status: WordStatus;              // 'correct' | 'unspoken' | 'mispronunciation'
  position: number;                // Position in the text
  manually_edited?: boolean;       // Flag for manual overrides
  original_status?: WordStatus;    // Original AI classification
}

/**
 * Comprehension metrics for Phil-IRI assessment
 */
export interface ComprehensionMetrics {
  accuracy: number | null;              // Percentage of correct comprehension answers (0-100)
  oral_reading_level: ProficiencyLevel | null;  // Phil-IRI classification
}

export interface Assessment {
  id: string;
  student_id: string;
  story_id: string;
  language: string;
  accuracy: number;
  wpm: number;
  proficiency_level?: ProficiencyLevel;
  word_analysis: WordAnalysis;
  duration?: number;  // Duration in seconds for WPM recalculation
  transcribed_text?: string;  // Transcribed text from Azure for debugging
  pronunciation_score?: number;  // Azure pronunciation score (0-100)
  fluency_score?: number;        // Azure fluency score (0-100)
  completeness_score?: number;   // Azure completeness score (0-100)
  comprehension_accuracy?: number | null;  // Phil-IRI Comprehension Score (0-100)
  comprehension_level?: string | null;  // Phil-IRI Oral Reading Level (Comprehension)
  is_deleted?: boolean;  // Soft delete flag
  deleted_at?: string;  // Timestamp when deleted
  deleted_by?: string;  // User ID who deleted the record
  created_at: string;
}

export interface AssessmentFormData {
  student_id: string;
  student_name: string;
  story_id: string;
  story_title: string;
  story_content: string;
  grade_level: string;
  language: string;
  accuracy: number;
  words_per_minute: number;
  proficiency_level?: ProficiencyLevel;
  duration: number;
  word_analysis: WordAnalysis;
  transcribed_text?: string;  // Transcribed text from AssemblyAI for debugging
  user_id: string;
}

export interface Story {
  id: string;
  title: string;
  content: string;
  grade_level: string;
  language: string;
  word_count: number;
  created_at?: string;
  is_active?: boolean;
}
