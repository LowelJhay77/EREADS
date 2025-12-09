/**
 * Scoring thresholds configuration for reading proficiency levels
 * Updated to use Philippine Department of Education (DepEd) standards
 */

import { 
  PHILIPPINE_ACCURACY_THRESHOLDS, 
  DEFAULT_PHILIPPINE_STANDARDS
} from './philippineStandards';
import { calculatePhilIRIReadingLevel } from './philIRIStandards';

/**
 * Proficiency thresholds for a grade level
 */
export interface ProficiencyThresholds {
  independent: number;  // >= this is Independent level
  instructional: number;  // >= this is Instructional level, < independent
  // < instructional is Frustration level
}

/**
 * Proficiency level classification
 */
export type ProficiencyLevel = 'Independent' | 'Instructional' | 'Frustration';

/**
 * Grade-specific scoring thresholds
 * Now using Philippine DepEd approved standards
 */
export const SCORING_THRESHOLDS: Record<string, ProficiencyThresholds> = PHILIPPINE_ACCURACY_THRESHOLDS;

/**
 * Default thresholds for grades not explicitly defined
 * Using Philippine DepEd standards
 */
export const DEFAULT_THRESHOLDS: ProficiencyThresholds = DEFAULT_PHILIPPINE_STANDARDS.accuracy_thresholds;

/**
 * Calculate proficiency level based on accuracy
 * Now uses Phil-IRI standards (universal, not grade-specific)
 * 
 * @param accuracy - Accuracy percentage (0-100)
 * @param gradeLevel - Student's grade level (kept for backward compatibility but not used)
 * @returns Proficiency level classification according to Phil-IRI standards
 */
export const calculateProficiencyLevel = (
  accuracy: number,
  gradeLevel: string
): ProficiencyLevel => {
  return calculatePhilIRIReadingLevel(accuracy);
};
