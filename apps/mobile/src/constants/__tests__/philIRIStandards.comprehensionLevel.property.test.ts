/**
 * Property-Based Tests for Phil-IRI Comprehension Level Calculation
 * Feature: assessment-results-phil-iri-integration
 * Property 2: Phil-IRI Comprehension Level Calculation Consistency
 * Validates: Requirements 6.1, 12.2
 */

import * as fc from 'fast-check';
import {
  calculatePhilIRIComprehensionLevel,
  PHIL_IRI_COMPREHENSION_THRESHOLDS,
  ProficiencyLevel
} from '../philIRIStandards';

describe('Phil-IRI Comprehension Level Calculation Property Tests', () => {
  /**
   * Property 2: Phil-IRI Comprehension Level Calculation Consistency
   * 
   * For any comprehension accuracy percentage, the Oral Reading Level (Comprehension) 
   * should be calculated using Phil-IRI Comprehension Score thresholds (80% Independent, 
   * 59% Instructional, 58% Frustration) regardless of student grade level.
   */
  it('should calculate comprehension level consistently using Phil-IRI thresholds regardless of grade level', () => {
    fc.assert(
      fc.property(
        fc.float({ min: 0, max: 100, noNaN: true }),  // Random comprehension accuracy
        fc.integer({ min: 1, max: 6 }),  // Random grade level (1-6)
        (accuracy, gradeLevel) => {
          const level = calculatePhilIRIComprehensionLevel(accuracy);
          
          // Verify the level matches Phil-IRI thresholds
          if (accuracy >= PHIL_IRI_COMPREHENSION_THRESHOLDS.independent) {
            return level === 'Independent';
          } else if (accuracy >= PHIL_IRI_COMPREHENSION_THRESHOLDS.instructional) {
            return level === 'Instructional';
          } else {
            return level === 'Frustration';
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should classify exactly 80% as Independent', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 6 }),  // Random grade level
        (gradeLevel) => {
          const level = calculatePhilIRIComprehensionLevel(80);
          return level === 'Independent';
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should classify exactly 59% as Instructional', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 6 }),  // Random grade level
        (gradeLevel) => {
          const level = calculatePhilIRIComprehensionLevel(59);
          return level === 'Instructional';
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should classify exactly 58% as Frustration', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 6 }),  // Random grade level
        (gradeLevel) => {
          const level = calculatePhilIRIComprehensionLevel(58);
          return level === 'Frustration';
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle boundary values correctly', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(0, 58, 58.99, 59, 79.99, 80, 100),
        fc.integer({ min: 1, max: 6 }),
        (accuracy, gradeLevel) => {
          const level = calculatePhilIRIComprehensionLevel(accuracy);
          
          if (accuracy >= 80) {
            return level === 'Independent';
          } else if (accuracy >= 59) {
            return level === 'Instructional';
          } else {
            return level === 'Frustration';
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should return consistent results for the same accuracy across multiple calls', () => {
    fc.assert(
      fc.property(
        fc.float({ min: 0, max: 100, noNaN: true }),
        (accuracy) => {
          const level1 = calculatePhilIRIComprehensionLevel(accuracy);
          const level2 = calculatePhilIRIComprehensionLevel(accuracy);
          return level1 === level2;
        }
      ),
      { numRuns: 100 }
    );
  });
});
