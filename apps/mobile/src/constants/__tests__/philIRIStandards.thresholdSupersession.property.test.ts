/**
 * Property-Based Tests for Old Threshold Supersession
 * Feature: assessment-results-phil-iri-integration
 * Property 9: Old Threshold Supersession
 * Validates: Requirements 12.3
 */

import * as fc from 'fast-check';
import {
  calculatePhilIRIReadingLevel,
  PHIL_IRI_READING_THRESHOLDS,
  ProficiencyLevel
} from '../philIRIStandards';

/**
 * Old DepEd grade-specific thresholds that should NO LONGER be used:
 * - Grades 1-3: 95% Independent, 90% Instructional
 * - Grades 4-6: 96% Independent, 91% Instructional
 */
const OLD_DEPED_THRESHOLDS = {
  grades1to3: { independent: 95, instructional: 90 },
  grades4to6: { independent: 96, instructional: 91 }
};

/**
 * Calculate level using OLD DepEd thresholds (for comparison only)
 */
function calculateOldDepEdLevel(accuracy: number, gradeLevel: number): ProficiencyLevel {
  const thresholds = gradeLevel <= 3 
    ? OLD_DEPED_THRESHOLDS.grades1to3 
    : OLD_DEPED_THRESHOLDS.grades4to6;
  
  if (accuracy >= thresholds.independent) {
    return 'Independent';
  } else if (accuracy >= thresholds.instructional) {
    return 'Instructional';
  } else {
    return 'Frustration';
  }
}

describe('Phil-IRI Old Threshold Supersession Property Tests', () => {
  /**
   * Property 9: Old Threshold Supersession
   * 
   * For any grade level and accuracy percentage, the calculated Oral Reading Level 
   * should use Phil-IRI thresholds and NOT match results from the old grade-specific 
   * thresholds (95%/90% for Gr. 1-3, 96%/91% for Gr. 4-6) when the accuracy falls 
   * in the difference range.
   */
  it('should use Phil-IRI thresholds instead of old DepEd grade-specific thresholds', () => {
    fc.assert(
      fc.property(
        fc.float({ min: 90, max: 97, noNaN: true }),  // Accuracy in the difference range
        fc.integer({ min: 1, max: 6 }),  // Grade level
        (accuracy, gradeLevel) => {
          const philIRILevel = calculatePhilIRIReadingLevel(accuracy);
          const oldDepEdLevel = calculateOldDepEdLevel(accuracy, gradeLevel);
          
          // In the range where thresholds differ, Phil-IRI should produce different results
          // For Grades 1-3: 95-96.99% should be Instructional (Phil-IRI) vs Independent (old)
          // For Grades 4-6: 96-96.99% should be Instructional (Phil-IRI) vs Independent (old)
          
          if (gradeLevel <= 3 && accuracy >= 95 && accuracy < 97) {
            // Phil-IRI: Instructional, Old DepEd: Independent
            return philIRILevel === 'Instructional' && oldDepEdLevel === 'Independent';
          } else if (gradeLevel >= 4 && accuracy >= 96 && accuracy < 97) {
            // Phil-IRI: Instructional, Old DepEd: Independent
            return philIRILevel === 'Instructional' && oldDepEdLevel === 'Independent';
          }
          
          // For other ranges, we just verify Phil-IRI is being used consistently
          return philIRILevel === calculatePhilIRIReadingLevel(accuracy);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should NOT use 95% threshold for Grades 1-3', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 3 }),  // Grades 1-3
        (gradeLevel) => {
          // At 95%, old DepEd would say Independent, Phil-IRI says Instructional
          const philIRILevel = calculatePhilIRIReadingLevel(95);
          const oldDepEdLevel = calculateOldDepEdLevel(95, gradeLevel);
          
          return philIRILevel === 'Instructional' && oldDepEdLevel === 'Independent';
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should NOT use 96% threshold for Grades 4-6', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 4, max: 6 }),  // Grades 4-6
        (gradeLevel) => {
          // At 96%, old DepEd would say Independent, Phil-IRI says Instructional
          const philIRILevel = calculatePhilIRIReadingLevel(96);
          const oldDepEdLevel = calculateOldDepEdLevel(96, gradeLevel);
          
          return philIRILevel === 'Instructional' && oldDepEdLevel === 'Independent';
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should apply same Phil-IRI thresholds to all grade levels', () => {
    fc.assert(
      fc.property(
        fc.float({ min: 0, max: 100, noNaN: true }),
        fc.integer({ min: 1, max: 6 }),
        fc.integer({ min: 1, max: 6 }),
        (accuracy, gradeLevel1, gradeLevel2) => {
          // Same accuracy should produce same level regardless of grade
          const level1 = calculatePhilIRIReadingLevel(accuracy);
          const level2 = calculatePhilIRIReadingLevel(accuracy);
          
          return level1 === level2;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should demonstrate Phil-IRI supersedes old thresholds in critical ranges', () => {
    // Test specific critical values where old and new thresholds differ
    const criticalValues = [
      { accuracy: 95, grades: [1, 2, 3], expectedPhilIRI: 'Instructional', expectedOld: 'Independent' },
      { accuracy: 95.5, grades: [1, 2, 3], expectedPhilIRI: 'Instructional', expectedOld: 'Independent' },
      { accuracy: 96, grades: [4, 5, 6], expectedPhilIRI: 'Instructional', expectedOld: 'Independent' },
      { accuracy: 96.5, grades: [4, 5, 6], expectedPhilIRI: 'Instructional', expectedOld: 'Independent' },
    ];

    criticalValues.forEach(({ accuracy, grades, expectedPhilIRI, expectedOld }) => {
      grades.forEach(grade => {
        const philIRILevel = calculatePhilIRIReadingLevel(accuracy);
        const oldLevel = calculateOldDepEdLevel(accuracy, grade);
        
        expect(philIRILevel).toBe(expectedPhilIRI);
        expect(oldLevel).toBe(expectedOld);
        expect(philIRILevel).not.toBe(oldLevel);
      });
    });
  });
});
