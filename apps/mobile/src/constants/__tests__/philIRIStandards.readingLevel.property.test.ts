/**
 * Property-Based Tests for Phil-IRI Reading Level Calculation
 * Feature: assessment-results-phil-iri-integration
 * Property 1: Phil-IRI Reading Level Calculation Consistency
 * Validates: Requirements 4.1, 12.1
 */

import * as fc from 'fast-check';
import {
  calculatePhilIRIReadingLevel,
  PHIL_IRI_READING_THRESHOLDS,
  ProficiencyLevel
} from '../philIRIStandards';

describe('Phil-IRI Reading Level Calculation Property Tests', () => {
  /**
   * Property 1: Phil-IRI Reading Level Calculation Consistency
   * 
   * For any reading accuracy percentage, the Oral Reading Level (Reading) should be 
   * calculated using Phil-IRI Word Reading Score thresholds (97% Independent, 
   * 90% Instructional, 89% Frustration) regardless of student grade level.
   */
  it('should calculate reading level consistently using Phil-IRI thresholds regardless of grade level', () => {
    fc.assert(
      fc.property(
        fc.float({ min: 0, max: 100, noNaN: true }),  // Random accuracy
        fc.integer({ min: 1, max: 6 }),  // Random grade level (1-6)
        (accuracy, gradeLevel) => {
          const level = calculatePhilIRIReadingLevel(accuracy);
          
          // Verify the level matches Phil-IRI thresholds
          if (accuracy >= PHIL_IRI_READING_THRESHOLDS.independent) {
            return level === 'Independent';
          } else if (accuracy >= PHIL_IRI_READING_THRESHOLDS.instructional) {
            return level === 'Instructional';
          } else {
            return level === 'Frustration';
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should classify exactly 97% as Independent', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 6 }),  // Random grade level
        (gradeLevel) => {
          const level = calculatePhilIRIReadingLevel(97);
          return level === 'Independent';
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should classify exactly 90% as Instructional', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 6 }),  // Random grade level
        (gradeLevel) => {
          const level = calculatePhilIRIReadingLevel(90);
          return level === 'Instructional';
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should classify exactly 89% as Frustration', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 6 }),  // Random grade level
        (gradeLevel) => {
          const level = calculatePhilIRIReadingLevel(89);
          return level === 'Frustration';
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle boundary values correctly', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(0, 89, 89.99, 90, 96.99, 97, 100),
        fc.integer({ min: 1, max: 6 }),
        (accuracy, gradeLevel) => {
          const level = calculatePhilIRIReadingLevel(accuracy);
          
          if (accuracy >= 97) {
            return level === 'Independent';
          } else if (accuracy >= 90) {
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
          const level1 = calculatePhilIRIReadingLevel(accuracy);
          const level2 = calculatePhilIRIReadingLevel(accuracy);
          return level1 === level2;
        }
      ),
      { numRuns: 100 }
    );
  });
});
