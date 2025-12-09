import * as fc from 'fast-check';
import {
  calculateProficiencyLevel,
  SCORING_THRESHOLDS,
  DEFAULT_THRESHOLDS,
  ProficiencyLevel,
} from '../scoringThresholds';
import { PHIL_IRI_READING_THRESHOLDS } from '../philIRIStandards';

/**
 * Feature: assessment-results-phil-iri-integration, Property 11: Proficiency Level Calculation
 * 
 * For any assessment with an accuracy score, the proficiency level
 * SHALL be correctly classified as Independent, Instructional, or Frustration
 * based on Phil-IRI universal thresholds (not grade-specific).
 * 
 * Validates: Requirements 4.1, 4.2, 4.3, 4.4, 12.1, 12.3
 */
describe('Property 11: Proficiency Level Calculation', () => {
  it('should classify accuracy >= Phil-IRI independent threshold (97%) as Independent', async () => {
    await fc.assert(
      fc.property(
        // Generate any grade level
        fc.constantFrom(...Object.keys(SCORING_THRESHOLDS)),
        // Generate accuracy at or above Phil-IRI independent threshold
        fc.integer({ min: 0, max: 100 }),
        (gradeLevel, baseAccuracy) => {
          // Ensure accuracy is at or above Phil-IRI independent threshold (97%)
          const accuracy = Math.max(baseAccuracy, PHIL_IRI_READING_THRESHOLDS.independent);
          
          // Property: Accuracy >= 97% should be classified as Independent (regardless of grade)
          const result = calculateProficiencyLevel(accuracy, gradeLevel);
          expect(result).toBe('Independent');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should classify accuracy between Phil-IRI instructional (90%) and independent (96%) as Instructional', async () => {
    await fc.assert(
      fc.property(
        // Generate any grade level
        fc.constantFrom(...Object.keys(SCORING_THRESHOLDS)),
        (gradeLevel) => {
          // Generate accuracy in the Phil-IRI instructional range (90-96%)
          const accuracy = fc.sample(
            fc.integer({
              min: PHIL_IRI_READING_THRESHOLDS.instructional,
              max: PHIL_IRI_READING_THRESHOLDS.independent - 1,
            }),
            1
          )[0];
          
          // Property: Accuracy 90-96% should be classified as Instructional (regardless of grade)
          const result = calculateProficiencyLevel(accuracy, gradeLevel);
          expect(result).toBe('Instructional');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should classify accuracy below Phil-IRI instructional threshold (89% or less) as Frustration', async () => {
    await fc.assert(
      fc.property(
        // Generate any grade level
        fc.constantFrom(...Object.keys(SCORING_THRESHOLDS)),
        // Generate accuracy below Phil-IRI instructional threshold
        fc.integer({ min: 0, max: 100 }),
        (gradeLevel, baseAccuracy) => {
          // Ensure accuracy is at or below Phil-IRI frustration threshold (89%)
          const accuracy = Math.min(baseAccuracy, PHIL_IRI_READING_THRESHOLDS.frustration);
          
          // Property: Accuracy <= 89% should be classified as Frustration (regardless of grade)
          const result = calculateProficiencyLevel(accuracy, gradeLevel);
          expect(result).toBe('Frustration');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should use Phil-IRI thresholds for all grade levels (including undefined)', async () => {
    await fc.assert(
      fc.property(
        // Generate random grade levels (including ones not in SCORING_THRESHOLDS)
        fc.string({ minLength: 1, maxLength: 3 }),
        fc.integer({ min: 0, max: 100 }),
        (gradeLevel, accuracy) => {
          // Property: All grade levels should use Phil-IRI thresholds
          const result = calculateProficiencyLevel(accuracy, gradeLevel);
          
          let expected: ProficiencyLevel;
          if (accuracy >= PHIL_IRI_READING_THRESHOLDS.independent) {
            expected = 'Independent';
          } else if (accuracy >= PHIL_IRI_READING_THRESHOLDS.instructional) {
            expected = 'Instructional';
          } else {
            expected = 'Frustration';
          }
          
          expect(result).toBe(expected);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle boundary values correctly at Phil-IRI independent threshold (97%)', async () => {
    await fc.assert(
      fc.property(
        // Generate any grade level
        fc.constantFrom(...Object.keys(SCORING_THRESHOLDS)),
        (gradeLevel) => {
          // Test exactly at Phil-IRI independent threshold (97%)
          const resultAtThreshold = calculateProficiencyLevel(
            PHIL_IRI_READING_THRESHOLDS.independent,
            gradeLevel
          );
          expect(resultAtThreshold).toBe('Independent');
          
          // Test one below Phil-IRI independent threshold (96%)
          const resultBelowThreshold = calculateProficiencyLevel(
            PHIL_IRI_READING_THRESHOLDS.independent - 1,
            gradeLevel
          );
          expect(resultBelowThreshold).toBe('Instructional');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle boundary values correctly at Phil-IRI instructional threshold (90%)', async () => {
    await fc.assert(
      fc.property(
        // Generate any grade level
        fc.constantFrom(...Object.keys(SCORING_THRESHOLDS)),
        (gradeLevel) => {
          // Test exactly at Phil-IRI instructional threshold (90%)
          const resultAtThreshold = calculateProficiencyLevel(
            PHIL_IRI_READING_THRESHOLDS.instructional,
            gradeLevel
          );
          expect(resultAtThreshold).toBe('Instructional');
          
          // Test one below Phil-IRI instructional threshold (89%)
          const resultBelowThreshold = calculateProficiencyLevel(
            PHIL_IRI_READING_THRESHOLDS.instructional - 1,
            gradeLevel
          );
          expect(resultBelowThreshold).toBe('Frustration');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle extreme accuracy values correctly', async () => {
    await fc.assert(
      fc.property(
        // Generate grade levels from defined thresholds
        fc.constantFrom(...Object.keys(SCORING_THRESHOLDS)),
        (gradeLevel) => {
          // Test 0% accuracy - should always be Frustration
          const resultZero = calculateProficiencyLevel(0, gradeLevel);
          expect(resultZero).toBe('Frustration');
          
          // Test 100% accuracy - should always be Independent
          const resultHundred = calculateProficiencyLevel(100, gradeLevel);
          expect(resultHundred).toBe('Independent');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should return one of the three valid proficiency levels for any input', async () => {
    await fc.assert(
      fc.property(
        // Generate any grade level string
        fc.string({ minLength: 1, maxLength: 5 }),
        // Generate any accuracy value
        fc.integer({ min: 0, max: 100 }),
        (gradeLevel, accuracy) => {
          // Property: Result must always be one of the three valid proficiency levels
          const result = calculateProficiencyLevel(accuracy, gradeLevel);
          const validLevels: ProficiencyLevel[] = ['Independent', 'Instructional', 'Frustration'];
          expect(validLevels).toContain(result);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should be consistent - same inputs always produce same output', async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom(...Object.keys(SCORING_THRESHOLDS)),
        fc.integer({ min: 0, max: 100 }),
        (gradeLevel, accuracy) => {
          // Property: Function should be deterministic
          const result1 = calculateProficiencyLevel(accuracy, gradeLevel);
          const result2 = calculateProficiencyLevel(accuracy, gradeLevel);
          expect(result1).toBe(result2);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should classify higher accuracy as equal or better proficiency level', async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom(...Object.keys(SCORING_THRESHOLDS)),
        fc.integer({ min: 0, max: 99 }),
        (gradeLevel, accuracy1) => {
          const accuracy2 = accuracy1 + 1;
          
          const level1 = calculateProficiencyLevel(accuracy1, gradeLevel);
          const level2 = calculateProficiencyLevel(accuracy2, gradeLevel);
          
          // Define ordering: Frustration < Instructional < Independent
          const levelOrder = { 'Frustration': 0, 'Instructional': 1, 'Independent': 2 };
          
          // Property: Higher accuracy should never result in lower proficiency
          expect(levelOrder[level2]).toBeGreaterThanOrEqual(levelOrder[level1]);
        }
      ),
      { numRuns: 100 }
    );
  });
});
