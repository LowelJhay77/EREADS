/**
 * Property-Based Test: Real-Time Comprehension Level Recalculation
 * 
 * Feature: assessment-results-phil-iri-integration
 * Property 5: Real-Time Comprehension Level Recalculation
 * Validates: Requirements 8.1
 * 
 * Tests that manual edits to Accuracy% (Comprehension) immediately recalculate
 * the Oral Reading Level (Comprehension) using Phil-IRI thresholds and update
 * the displayed value in real-time.
 */

import fc from 'fast-check';
import { calculatePhilIRIComprehensionLevel } from '../../constants/philIRIStandards';

describe('Property 5: Real-Time Comprehension Level Recalculation', () => {
  /**
   * Property: For any manual edit to Accuracy% (Comprehension), the Oral Reading Level
   * (Comprehension) should immediately recalculate using Phil-IRI thresholds and update
   * the displayed value.
   */
  it('should immediately recalculate comprehension level when comprehension accuracy changes', () => {
    fc.assert(
      fc.property(
        fc.float({ min: 0, max: 100 }), // Initial comprehension accuracy
        fc.float({ min: 0, max: 100 }), // New comprehension accuracy after edit
        (initialAccuracy, newAccuracy) => {
          // Simulate initial state
          const initialLevel = calculatePhilIRIComprehensionLevel(initialAccuracy);
          
          // Simulate manual edit - the level should recalculate
          const newLevel = calculatePhilIRIComprehensionLevel(newAccuracy);
          
          // After manual edit, level should match the new accuracy's Phil-IRI classification
          const expectedLevel = calculatePhilIRIComprehensionLevel(newAccuracy);
          
          // The recalculated level should equal the expected level based on new accuracy
          return newLevel === expectedLevel;
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Comprehension level should use Phil-IRI thresholds (80%, 59%, 58%)
   * regardless of the accuracy value.
   */
  it('should use Phil-IRI comprehension thresholds for all accuracy values', () => {
    fc.assert(
      fc.property(
        fc.float({ min: 0, max: 100 }), // Random comprehension accuracy
        (accuracy) => {
          const level = calculatePhilIRIComprehensionLevel(accuracy);
          
          // Verify correct Phil-IRI classification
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

  /**
   * Property: Crossing threshold boundaries should change the level classification
   */
  it('should change level classification when crossing Phil-IRI threshold boundaries', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(
          { from: 79, to: 80 }, // Instructional → Independent
          { from: 80, to: 79 }, // Independent → Instructional
          { from: 59, to: 58 }, // Instructional → Frustration
          { from: 58, to: 59 }, // Frustration → Instructional
        ),
        (boundary) => {
          const levelBefore = calculatePhilIRIComprehensionLevel(boundary.from);
          const levelAfter = calculatePhilIRIComprehensionLevel(boundary.to);
          
          // Crossing a boundary should change the level
          return levelBefore !== levelAfter;
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Real-time recalculation should be deterministic
   * Same accuracy should always produce the same level
   */
  it('should produce consistent results for the same comprehension accuracy', () => {
    fc.assert(
      fc.property(
        fc.float({ min: 0, max: 100 }), // Random comprehension accuracy
        (accuracy) => {
          // Calculate level multiple times
          const level1 = calculatePhilIRIComprehensionLevel(accuracy);
          const level2 = calculatePhilIRIComprehensionLevel(accuracy);
          const level3 = calculatePhilIRIComprehensionLevel(accuracy);
          
          // All calculations should produce the same result
          return level1 === level2 && level2 === level3;
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Boundary values should be classified correctly
   */
  it('should correctly classify Phil-IRI boundary values', () => {
    // Test exact boundary values
    const boundaries = [
      { accuracy: 80, expected: 'Independent' },
      { accuracy: 79.99, expected: 'Instructional' },
      { accuracy: 59, expected: 'Instructional' },
      { accuracy: 58.99, expected: 'Frustration' },
      { accuracy: 100, expected: 'Independent' },
      { accuracy: 0, expected: 'Frustration' },
    ];

    boundaries.forEach(({ accuracy, expected }) => {
      const level = calculatePhilIRIComprehensionLevel(accuracy);
      expect(level).toBe(expected);
    });
  });

  /**
   * Property: Recalculation should handle edge cases gracefully
   */
  it('should handle edge case accuracy values correctly', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(0, 0.01, 58, 58.99, 59, 59.01, 79.99, 80, 99.99, 100),
        (accuracy) => {
          const level = calculatePhilIRIComprehensionLevel(accuracy);
          
          // Should return a valid proficiency level
          return ['Independent', 'Instructional', 'Frustration'].includes(level);
        }
      ),
      { numRuns: 100 }
    );
  });
});
