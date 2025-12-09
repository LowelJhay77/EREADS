
export interface Student {
  id: string;
  name: string;
  student_id: string;
  year_level: string;
  section: string;
  age: number;
  teacher_id: string;
  created_at: string;
  updated_at?: string;
  // Legacy fields for compatibility
  gradeLevel?: string;
  dateAdded?: string;
}

export interface Assessment {
  id: string;
  storyTitle: string;
  story_title?: string;
  storyContent?: string;
  story_content?: string;
  duration: number;
  accuracy: number;
  fluencyScore?: number;
  fluency_score?: number;
  pronunciationScore?: number;
  pronunciation_score?: number;
  continuityRate?: number;
  continuity_rate?: number;
  mispronounced: string[] | string;
  date: string;
  student: string;
  student_name?: string;
  grade_level?: string;
  gradeLevel?: string;
  // Enhanced metrics
  totalWords?: number;
  total_words?: number;
  correctWords?: number;
  correct_words?: number;
  needsImprovementWords?: number;
  needs_improvement_words?: number;
  unspoken?: number;
  unspoken_words?: number;
  transcribedText?: string;
  transcribed_text?: string;
  // Additional properties for compatibility
  word_analysis?: WordAnalysis[];
  wordAnalysis?: WordAnalysis[];
  words_per_minute?: number;
  wordsPerMinute?: number;
  studentId?: string;
  studentDetails?: any;
  teacherId?: string;
  is_synced?: boolean;
}

export interface WordAnalysis {
  original: string;
  cleaned?: string;
  text?: string;
  index?: number;
  length?: number;
  status: 'correct' | 'mispronounced' | 'needs-improvement' | 'unspoken';
}

export interface Story {
  id: string;
  title: string;
  content: string;
  category: 'English' | 'Filipino';
}
