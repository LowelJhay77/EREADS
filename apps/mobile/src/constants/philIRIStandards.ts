/**
 * Phil-IRI (Philippine Informal Reading Inventory) Oral Reading Profile Standards
 * 
 * These thresholds define proficiency levels for both Reading Accuracy and Comprehension
 * based on the Philippine educational assessment framework.
 */

export type ProficiencyLevel = 'Independent' | 'Instructional' | 'Frustration';

/**
 * Phil-IRI Reading Accuracy Thresholds
 * - Independent: >= 97% (student can read without assistance)
 * - Instructional: 90-96% (student can read with teacher support)
 * - Frustration: <= 89% (material is too difficult)
 */
export const PHIL_IRI_READING_THRESHOLDS = {
  independent: 97,
  instructional: 90,
  frustration: 89
} as const;

/**
 * Phil-IRI Comprehension Thresholds
 * - Independent: >= 80% (student comprehends without assistance)
 * - Instructional: 59-79% (student comprehends with teacher support)
 * - Frustration: <= 58% (comprehension is too difficult)
 */
export const PHIL_IRI_COMPREHENSION_THRESHOLDS = {
  independent: 80,
  instructional: 59,
  frustration: 58
} as const;

/**
 * Calculate Phil-IRI proficiency level based on accuracy percentage
 * 
 * @param accuracy - Percentage score (0-100)
 * @param thresholds - Phil-IRI threshold object (reading or comprehension)
 * @returns Proficiency level classification
 * @throws Error if accuracy is invalid or thresholds are malformed
 */
export function calculatePhilIRILevel(
  accuracy: number,
  thresholds: typeof PHIL_IRI_READING_THRESHOLDS | typeof PHIL_IRI_COMPREHENSION_THRESHOLDS
): ProficiencyLevel {
  try {
    // Validate input accuracy
    if (typeof accuracy !== 'number' || isNaN(accuracy)) {
      throw new Error(`Invalid accuracy value: ${accuracy}. Expected a number between 0 and 100.`);
    }

    if (accuracy < 0 || accuracy > 100) {
      throw new Error(`Accuracy out of range: ${accuracy}. Expected a value between 0 and 100.`);
    }

    // Validate thresholds object
    if (!thresholds || typeof thresholds !== 'object') {
      throw new Error('Invalid thresholds object provided.');
    }

    if (typeof thresholds.independent !== 'number' || 
        typeof thresholds.instructional !== 'number' || 
        typeof thresholds.frustration !== 'number') {
      throw new Error('Thresholds object is malformed. Expected numeric values for independent, instructional, and frustration.');
    }

    // Perform classification
    if (accuracy >= thresholds.independent) {
      return 'Independent';
    } else if (accuracy >= thresholds.instructional) {
      return 'Instructional';
    } else {
      return 'Frustration';
    }
  } catch (error) {
    // Log error with context for debugging
    console.error('Phil-IRI calculation error:', {
      accuracy,
      thresholds,
      error: error instanceof Error ? error.message : String(error),
      timestamp: new Date().toISOString(),
    });
    
    // Re-throw with enhanced context
    if (error instanceof Error) {
      throw new Error(`Phil-IRI calculation failed: ${error.message}`);
    }
    throw new Error('Phil-IRI calculation failed due to an unknown error.');
  }
}

/**
 * Calculate Phil-IRI Reading Level based on reading accuracy
 * 
 * @param accuracy - Reading accuracy percentage (0-100)
 * @returns Proficiency level for reading
 * @throws Error if calculation fails
 */
export function calculatePhilIRIReadingLevel(accuracy: number): ProficiencyLevel {
  try {
    return calculatePhilIRILevel(accuracy, PHIL_IRI_READING_THRESHOLDS);
  } catch (error) {
    console.error('Phil-IRI Reading Level calculation error:', {
      accuracy,
      error: error instanceof Error ? error.message : String(error),
      timestamp: new Date().toISOString(),
    });
    throw error;
  }
}

/**
 * Calculate Phil-IRI Comprehension Level based on comprehension accuracy
 * 
 * @param accuracy - Comprehension accuracy percentage (0-100)
 * @returns Proficiency level for comprehension
 * @throws Error if calculation fails
 */
export function calculatePhilIRIComprehensionLevel(accuracy: number): ProficiencyLevel {
  try {
    return calculatePhilIRILevel(accuracy, PHIL_IRI_COMPREHENSION_THRESHOLDS);
  } catch (error) {
    console.error('Phil-IRI Comprehension Level calculation error:', {
      accuracy,
      error: error instanceof Error ? error.message : String(error),
      timestamp: new Date().toISOString(),
    });
    throw error;
  }
}
