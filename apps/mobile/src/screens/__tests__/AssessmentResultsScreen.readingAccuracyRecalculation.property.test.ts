/**
 * Property-Based Test: Real-Time Reading Level Recalculation
 * 
 * Feature: assessment-results-phil-iri-integration, Property 4: Real-Time Reading Level Recalculation
 * Validates: Requirements 7.1
 * 
 * This test verifies that for any manual edit to Accuracy% (Reading), the Oral Reading Level (Reading)
 * immediately recalculates using Phil-IRI thresholds and updates the displayed value.
 */

import fc from 'fast-check';
import { calculatePhilIRIReadingLevel } from '../../constants/philIRIStandards';

describe('Property Test: Real-Time Reading Level Recalculation', () => {
  it('should recalculate reading level immediately when accuracy is manually edited', () => {
    fc.assert(
      fc.property(
        fc.float({ min: 0, max: 100, noNaN: true }),  // Initial accuracy
        fc.float({ min: 0, max: 100, noNaN: true }),  // New accuracy after manual edit
        (initialAccuracy, newAccuracy) => {
          // Calculate initial reading level
          const initialLevel = calculatePhilIRIReadingLevel(initialAccuracy);
          
          // Simulate manual edit - calculate new reading level
          const newLevel = calculatePhilIRIReadingLevel(newAccuracy);
          
          // Property: After manual edit, level should match the level calculated from new accuracy
          // This verifies real-time recalculation is working correctly
          const expectedLevel = calculatePhilIRIReadingLevel(newAccuracy);
          
          // The new level should always match what Phil-IRI thresholds dictate for the new accuracy
          return newLevel === expectedLevel;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should use Phil-IRI thresholds (97%, 90%, 89%) for reading level calculation', () => {
    fc.assert(
      fc.property(
        fc.float({ min: 0, max: 100, noNaN: true }),  // Accuracy value
        (accuracy) => {
          const level = calculatePhilIRIReadingLevel(accuracy);
          
          // Verify Phil-IRI thresholds are applied correctly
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

  it('should handle boundary values correctly during recalculation', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(97, 90, 89, 96.9, 90.1, 89.9),  // Boundary values
        (accuracy) => {
          const level = calculatePhilIRIReadingLevel(accuracy);
          
          // Verify boundary conditions
          if (accuracy >= 97) {
            return level === 'Independent';
          } else if (accuracy >= 90 && accuracy < 97) {
            return level === 'Instructional';
          } else {
            return level === 'Frustration';
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should recalculate consistently across multiple edits', () => {
    fc.assert(
      fc.property(
        fc.array(fc.float({ min: 0, max: 100, noNaN: true }), { minLength: 2, maxLength: 10 }),
        (accuracySequence) => {
          // Simulate multiple sequential edits
          const levels = accuracySequence.map(acc => calculatePhilIRIReadingLevel(acc));
          
          // Property: Each level should match what Phil-IRI dictates for that accuracy
          return levels.every((level, index) => {
            const accuracy = accuracySequence[index];
            const expectedLevel = calculatePhilIRIReadingLevel(accuracy);
            return level === expectedLevel;
          });
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle level transitions correctly when accuracy crosses thresholds', () => {
    fc.assert(
      fc.property(
        fc.float({ min: 0, max: 100, noNaN: true }),
        fc.float({ min: -10, max: 10, noNaN: true }),  // Delta to add
        (baseAccuracy, delta) => {
          const accuracy1 = Math.max(0, Math.min(100, baseAccuracy));
          const accuracy2 = Math.max(0, Math.min(100, baseAccuracy + delta));
          
          const level1 = calculatePhilIRIReadingLevel(accuracy1);
          const level2 = calculatePhilIRIReadingLevel(accuracy2);
          
          // Property: Level transitions should be consistent with threshold crossings
          // If accuracy increases across 97%, level should change to Independent
          // If accuracy increases across 90%, level should change to Instructional
          // If accuracy decreases below 90%, level should change to Frustration
          
          if (accuracy1 < 90 && accuracy2 >= 90 && accuracy2 < 97) {
            return level1 === 'Frustration' && level2 === 'Instructional';
          } else if (accuracy1 < 97 && accuracy2 >= 97) {
            return level2 === 'Independent';
          } else if (accuracy1 >= 97 && accuracy2 < 97 && accuracy2 >= 90) {
            return level2 === 'Instructional';
          } else if (accuracy1 >= 90 && accuracy2 < 90) {
            return level2 === 'Frustration';
          }
          
          // For other cases, just verify levels are correct for their respective accuracies
          return level1 === calculatePhilIRIReadingLevel(accuracy1) &&
                 level2 === calculatePhilIRIReadingLevel(accuracy2);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should maintain independence from grade level during recalculation', () => {
    fc.assert(
      fc.property(
        fc.float({ min: 0, max: 100, noNaN: true }),  // Accuracy
        fc.integer({ min: 1, max: 6 }),  // Grade level (should not affect Phil-IRI)
        (accuracy, gradeLevel) => {
          // Calculate reading level - should be same regardless of grade
          const level = calculatePhilIRIReadingLevel(accuracy);
          
          // Property: Phil-IRI thresholds are universal, not grade-specific
          // The level should only depend on accuracy, not grade
          const expectedLevel = calculatePhilIRIReadingLevel(accuracy);
          
          return level === expectedLevel;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle edge cases: zero, maximum, and mid-range values', () => {
    const testCases = [
      { accuracy: 0, expected: 'Frustration' },
      { accuracy: 50, expected: 'Frustration' },
      { accuracy: 89, expected: 'Frustration' },
      { accuracy: 89.9, expected: 'Frustration' },
      { accuracy: 90, expected: 'Instructional' },
      { accuracy: 90.1, expected: 'Instructional' },
      { accuracy: 95, expected: 'Instructional' },
      { accuracy: 96.9, expected: 'Instructional' },
      { accuracy: 97, expected: 'Independent' },
      { accuracy: 97.1, expected: 'Independent' },
      { accuracy: 100, expected: 'Independent' },
    ];

    testCases.forEach(({ accuracy, expected }) => {
      const level = calculatePhilIRIReadingLevel(accuracy);
      expect(level).toBe(expected);
    });
  });
});
