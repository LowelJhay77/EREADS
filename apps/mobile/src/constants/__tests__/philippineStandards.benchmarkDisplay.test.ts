/**
 * **Feature: mobile-app-comprehensive-fixes, Property 10: Grade-Level Benchmark Display**
 * **Validates: Requirements 1.3, 1.5**
 * 
 * Property-based tests for grade-level benchmark display functionality
 */

import * as fc from 'fast-check';
import {
  getPhilippineStandardsConfig,
  checkPhilippineBenchmarks,
  PHILIPPINE_WPM_BENCHMARKS,
  PHILIPPINE_ACCURACY_THRESHOLDS,
} from '../philippineStandards';

describe('Grade-Level Benchmark Display Property Tests', () => {
  /**
   * Property 10: Grade-Level Benchmark Display
   * For any grade level, the system should display appropriate Philippine educational 
   * benchmarks and proficiency thresholds
   */
  it('should display appropriate benchmarks for all Philippine grade levels', async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom('1', '2', '3', '4', '5', '6'), // System scope: Elementary grades only
        (gradeLevel) => {
          const config = getPhilippineStandardsConfig(gradeLevel);
          const benchmarks = PHILIPPINE_WPM_BENCHMARKS[gradeLevel];
          const thresholds = PHILIPPINE_ACCURACY_THRESHOLDS[gradeLevel];
          
          // Verify benchmark display includes all required information
          expect(config.benchmarks).toEqual(benchmarks);
          expect(config.accuracy_thresholds).toEqual(thresholds);
          
          // Verify benchmarks have appropriate values for educational context
          expect(config.benchmarks.wpm_target).toBeGreaterThan(0);
          expect(config.benchmarks.wpm_target).toBeLessThan(500); // Reasonable upper bound
          expect(config.benchmarks.accuracy_target).toBeGreaterThanOrEqual(80);
          expect(config.benchmarks.accuracy_target).toBeLessThanOrEqual(100);
          
          // Verify fluency descriptor is meaningful
          expect(config.benchmarks.fluency_descriptor).toBeTruthy();
          expect(config.benchmarks.fluency_descriptor.length).toBeGreaterThan(10);
          
          // Verify thresholds are educationally appropriate
          expect(config.accuracy_thresholds.independent).toBeGreaterThan(config.accuracy_thresholds.instructional);
          expect(config.accuracy_thresholds.instructional).toBeGreaterThanOrEqual(80);
          expect(config.accuracy_thresholds.independent).toBeLessThanOrEqual(100);
        }
      ),
      { numRuns: 50 }
    );
  });

  it('should show progressive difficulty across grade levels', async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom('1', '2', '3', '4', '5', '6'), // System scope: Elementary grades only
        (gradeLevel) => {
          const currentGrade = parseInt(gradeLevel);
          const currentConfig = getPhilippineStandardsConfig(gradeLevel);
          
          // Compare with previous grade if it exists
          if (currentGrade > 1) {
            const previousGrade = (currentGrade - 1).toString();
            const previousConfig = getPhilippineStandardsConfig(previousGrade);
            
            // WPM targets should generally increase with grade level
            // (allowing for some flexibility in the progression)
            expect(currentConfig.benchmarks.wpm_target).toBeGreaterThanOrEqual(
              previousConfig.benchmarks.wpm_target - 5 // Allow small decreases
            );
            
            // Accuracy expectations should remain high or increase
            expect(currentConfig.benchmarks.accuracy_target).toBeGreaterThanOrEqual(
              previousConfig.benchmarks.accuracy_target - 2 // Allow small decreases
            );
          }
          
          // Compare with next grade if it exists
          if (currentGrade < 6) { // Elementary scope: 1-6
            const nextGrade = (currentGrade + 1).toString();
            const nextConfig = getPhilippineStandardsConfig(nextGrade);
            
            // Next grade should have equal or higher expectations
            expect(nextConfig.benchmarks.wpm_target).toBeGreaterThanOrEqual(
              currentConfig.benchmarks.wpm_target - 5
            );
          }
        }
      ),
      { numRuns: 50 }
    );
  });

  it('should provide consistent benchmark achievement feedback', async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom('K', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'),
        fc.float({ min: 0, max: 100, noNaN: true }), // accuracy
        fc.float({ min: 0, max: 300, noNaN: true }), // wpm
        (gradeLevel, accuracy, wpm) => {
          const benchmarkResults = checkPhilippineBenchmarks(accuracy, wpm, gradeLevel);
          const config = getPhilippineStandardsConfig(gradeLevel);
          
          // Verify benchmark achievement is calculated correctly
          const expectedAccuracyMet = accuracy >= config.benchmarks.accuracy_target;
          const expectedWPMMet = wpm >= config.benchmarks.wpm_target;
          
          expect(benchmarkResults.meetsAccuracyBenchmark).toBe(expectedAccuracyMet);
          expect(benchmarkResults.meetsWPMBenchmark).toBe(expectedWPMMet);
          expect(benchmarkResults.meetsBothBenchmarks).toBe(expectedAccuracyMet && expectedWPMMet);
          
          // Verify benchmark display information is included
          expect(benchmarkResults.benchmarks).toEqual(config.benchmarks);
          expect(benchmarkResults.proficiencyLevel).toBeDefined();
          expect(['Independent', 'Instructional', 'Frustration']).toContain(benchmarkResults.proficiencyLevel);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle edge cases in benchmark display gracefully', async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom('K', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'),
        (gradeLevel) => {
          // Test with extreme values
          const extremeCases = [
            { accuracy: 0, wpm: 0 },
            { accuracy: 100, wpm: 0 },
            { accuracy: 0, wpm: 1000 },
            { accuracy: 100, wpm: 1000 },
          ];
          
          extremeCases.forEach(({ accuracy, wpm }) => {
            const result = checkPhilippineBenchmarks(accuracy, wpm, gradeLevel);
            
            // Should always return valid results
            expect(result).toHaveProperty('meetsAccuracyBenchmark');
            expect(result).toHaveProperty('meetsWPMBenchmark');
            expect(result).toHaveProperty('meetsBothBenchmarks');
            expect(result).toHaveProperty('proficiencyLevel');
            expect(result).toHaveProperty('benchmarks');
            
            // Results should be boolean
            expect(typeof result.meetsAccuracyBenchmark).toBe('boolean');
            expect(typeof result.meetsWPMBenchmark).toBe('boolean');
            expect(typeof result.meetsBothBenchmarks).toBe('boolean');
            
            // Proficiency level should be valid
            expect(['Independent', 'Instructional', 'Frustration']).toContain(result.proficiencyLevel);
          });
        }
      ),
      { numRuns: 50 }
    );
  });

  it('should maintain consistency between benchmark display and proficiency calculation', async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom('K', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'),
        fc.float({ min: 0, max: 100, noNaN: true }),
        (gradeLevel, accuracy) => {
          const config = getPhilippineStandardsConfig(gradeLevel);
          const benchmarkResults = checkPhilippineBenchmarks(accuracy, 100, gradeLevel); // Use fixed WPM
          
          // Verify proficiency level matches accuracy thresholds
          let expectedProficiency: string;
          if (accuracy >= config.accuracy_thresholds.independent) {
            expectedProficiency = 'Independent';
          } else if (accuracy >= config.accuracy_thresholds.instructional) {
            expectedProficiency = 'Instructional';
          } else {
            expectedProficiency = 'Frustration';
          }
          
          expect(benchmarkResults.proficiencyLevel).toBe(expectedProficiency);
          
          // Verify accuracy benchmark is consistent with proficiency
          if (benchmarkResults.proficiencyLevel === 'Independent') {
            // Independent level should meet or exceed accuracy benchmark
            expect(accuracy).toBeGreaterThanOrEqual(config.accuracy_thresholds.independent);
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});