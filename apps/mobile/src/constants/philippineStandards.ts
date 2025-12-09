/**
 * Philippine Department of Education (DepEd) approved standards for reading assessment
 * Based on the Elementary Education Curriculum and DepEd Order No. 8, s. 2015
 * 
 * SYSTEM SCOPE: Elementary grades only (Grades 1-6)
 */

import { ProficiencyLevel } from '../types/assessment';

/**
 * WPM calculation method types
 */
export type WPMCalculationMethod = 'standard' | 'deped_approved';

/**
 * Philippine DepEd proficiency thresholds for a grade level
 */
export interface PhilippineProficiencyThresholds {
  independent: number;  // >= this is Independent level (Mastery)
  instructional: number;  // >= this is Instructional level (Developing)
  // < instructional is Frustration level (Beginning)
}

/**
 * Philippine DepEd benchmarks for grade levels
 */
export interface PhilippineBenchmarks {
  wpm_target: number;      // Target WPM for the grade level
  accuracy_target: number; // Target accuracy percentage
  fluency_descriptor: string; // DepEd fluency level description
}

/**
 * Complete Philippine standards configuration for a grade level
 */
export interface PhilippineStandardsConfig {
  grade_level: string;
  wpm_calculation_method: WPMCalculationMethod;
  accuracy_thresholds: PhilippineProficiencyThresholds;
  benchmarks: PhilippineBenchmarks;
}

/**
 * Philippine DepEd-approved accuracy thresholds
 * Based on DepEd's reading proficiency framework:
 * - Independent (Mastery): 95-100% accuracy
 * - Instructional (Developing): 90-94% accuracy  
 * - Frustration (Beginning): Below 90% accuracy
 * 
 * SYSTEM SCOPE: Elementary grades only (Grades 1-6)
 */
export const PHILIPPINE_ACCURACY_THRESHOLDS: Record<string, PhilippineProficiencyThresholds> = {
  // Elementary grades (Grades 1-6) - System scope
  '1': { independent: 95, instructional: 90 },
  '2': { independent: 95, instructional: 90 },
  '3': { independent: 95, instructional: 90 },
  '4': { independent: 96, instructional: 91 },
  '5': { independent: 96, instructional: 91 },
  '6': { independent: 96, instructional: 91 },
} as const;

/**
 * Philippine DepEd WPM benchmarks by grade level
 * Based on DepEd's oral reading fluency standards and research on Filipino students
 * 
 * SYSTEM SCOPE: Elementary grades only (Grades 1-6)
 */
export const PHILIPPINE_WPM_BENCHMARKS: Record<string, PhilippineBenchmarks> = {
  // Grade 1 - Beginning reading with simple words
  '1': { 
    wpm_target: 25, 
    accuracy_target: 90,
    fluency_descriptor: 'Beginning Reader - Simple word recognition'
  },
  
  // Grade 2 - Developing fluency with familiar texts
  '2': { 
    wpm_target: 45, 
    accuracy_target: 90,
    fluency_descriptor: 'Developing Reader - Familiar text fluency'
  },
  
  // Grade 3 - Transitional reading with expression
  '3': { 
    wpm_target: 65, 
    accuracy_target: 90,
    fluency_descriptor: 'Transitional Reader - Reading with expression'
  },
  
  // Grade 4 - Intermediate reading comprehension
  '4': { 
    wpm_target: 85, 
    accuracy_target: 91,
    fluency_descriptor: 'Intermediate Reader - Comprehension focus'
  },
  
  // Grade 5 - Advanced elementary reading
  '5': { 
    wpm_target: 105, 
    accuracy_target: 91,
    fluency_descriptor: 'Advanced Elementary - Complex text handling'
  },
  
  // Grade 6 - Elementary completion
  '6': { 
    wpm_target: 120, 
    accuracy_target: 91,
    fluency_descriptor: 'Elementary Completion - Academic text readiness'
  },
} as const;

/**
 * Default Philippine standards for grades not explicitly defined
 */
export const DEFAULT_PHILIPPINE_STANDARDS: PhilippineStandardsConfig = {
  grade_level: 'default',
  wpm_calculation_method: 'deped_approved',
  accuracy_thresholds: { independent: 95, instructional: 90 },
  benchmarks: { 
    wpm_target: 100, 
    accuracy_target: 90,
    fluency_descriptor: 'Standard Reader - Grade-appropriate fluency'
  },
} as const;

/**
 * Calculate proficiency level using Philippine DepEd standards
 * 
 * @param accuracy - Accuracy percentage (0-100)
 * @param gradeLevel - Student's grade level
 * @returns Proficiency level classification according to DepEd standards
 */
export const calculatePhilippineProficiencyLevel = (
  accuracy: number,
  gradeLevel: string
): ProficiencyLevel => {
  // Get thresholds for the grade level, or use defaults
  const thresholds = PHILIPPINE_ACCURACY_THRESHOLDS[gradeLevel] || DEFAULT_PHILIPPINE_STANDARDS.accuracy_thresholds;
  
  // Classify based on DepEd thresholds
  if (accuracy >= thresholds.independent) {
    return 'Independent'; // DepEd: Mastery Level
  } else if (accuracy >= thresholds.instructional) {
    return 'Instructional'; // DepEd: Developing Level
  } else {
    return 'Frustration'; // DepEd: Beginning Level
  }
};

/**
 * Calculate WPM using Philippine DepEd approved method
 * DepEd method accounts for self-corrections and reading behaviors specific to Filipino students
 * 
 * @param totalWords - Total number of words in the text
 * @param correctWords - Number of correctly read words
 * @param durationInSeconds - Reading duration in seconds
 * @param selfCorrections - Number of self-corrections made (optional)
 * @returns WPM calculated using DepEd methodology
 */
export const calculatePhilippineWPM = (
  totalWords: number,
  correctWords: number,
  durationInSeconds: number,
  selfCorrections: number = 0
): number => {
  if (durationInSeconds === 0) {
    return 0;
  }

  const minutes = durationInSeconds / 60;
  
  // DepEd method: Use correct words only, but add back self-corrections
  // as they indicate reading engagement and comprehension monitoring
  const effectiveWords = correctWords + (selfCorrections * 0.5);
  
  const wpm = effectiveWords / minutes;
  return Math.round(wpm * 100) / 100; // Round to 2 decimal places
};

/**
 * Get complete Philippine standards configuration for a grade level
 * 
 * @param gradeLevel - Student's grade level
 * @returns Complete Philippine standards configuration
 */
export const getPhilippineStandardsConfig = (gradeLevel: string): PhilippineStandardsConfig => {
  const accuracy_thresholds = PHILIPPINE_ACCURACY_THRESHOLDS[gradeLevel] || DEFAULT_PHILIPPINE_STANDARDS.accuracy_thresholds;
  const benchmarks = PHILIPPINE_WPM_BENCHMARKS[gradeLevel] || DEFAULT_PHILIPPINE_STANDARDS.benchmarks;
  
  return {
    grade_level: gradeLevel,
    wpm_calculation_method: 'deped_approved',
    accuracy_thresholds,
    benchmarks,
  };
};

/**
 * Check if student performance meets Philippine DepEd benchmarks
 * 
 * @param accuracy - Student's accuracy percentage
 * @param wpm - Student's words per minute
 * @param gradeLevel - Student's grade level
 * @returns Object indicating if benchmarks are met
 */
export const checkPhilippineBenchmarks = (
  accuracy: number,
  wpm: number,
  gradeLevel: string
): {
  meetsAccuracyBenchmark: boolean;
  meetsWPMBenchmark: boolean;
  meetsBothBenchmarks: boolean;
  proficiencyLevel: ProficiencyLevel;
  benchmarks: PhilippineBenchmarks;
} => {
  const config = getPhilippineStandardsConfig(gradeLevel);
  const proficiencyLevel = calculatePhilippineProficiencyLevel(accuracy, gradeLevel);
  
  const meetsAccuracyBenchmark = accuracy >= config.benchmarks.accuracy_target;
  const meetsWPMBenchmark = wpm >= config.benchmarks.wpm_target;
  
  return {
    meetsAccuracyBenchmark,
    meetsWPMBenchmark,
    meetsBothBenchmarks: meetsAccuracyBenchmark && meetsWPMBenchmark,
    proficiencyLevel,
    benchmarks: config.benchmarks,
  };
};