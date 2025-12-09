/**
 * Property test for grade-specific scoring
 * **Feature: assessment-critical-fixes, Property 22: Grade-specific scoring**
 * **Validates: Requirements 7.3, 7.4**
 * 
 * NOTE: This test has been updated to use Phil-IRI thresholds (97%/90%/89%)
 * instead of old grade-specific DepEd thresholds (95%/90% for Gr. 1-3, 96%/91% for Gr. 4-6).
 * Phil-IRI thresholds are universal across all grade levels.
 */

// Mock expo-file-system before importing assessmentHelpers
jest.mock('expo-file-system/legacy', () => ({
  readAsStringAsync: jest.fn(),
}));

// Mock supabase
jest.mock('../../api/supabaseClient', () => ({
  supabase: {
    functions: {
      invoke: jest.fn(),
    },
    from: jest.fn(),
  },
}));

import { 
  calculatePhilippineAssessmentResults,
  calculateAccuracy,
  calculateWordsPerMinute
} from '../assessmentHelpers';
import { 
  calculatePhilippineProficiencyLevel,
  checkPhilippineBenchmarks,
  getPhilippineStandardsConfig,
  PHILIPPINE_ACCURACY_THRESHOLDS,
  PHILIPPINE_WPM_BENCHMARKS
} from '../../constants/philippineStandards';
import { PHIL_IRI_READING_THRESHOLDS } from '../../constants/philIRIStandards';
import { WordAnalysis } from '../../types/assessment';

// Property-based test generators
const generateGradeLevel = (): string => {
  const grades = ['1', '2', '3', '4', '5', '6']; // System scope: Elementary grades only
  return grades[Math.floor(Math.random() * grades.length)];
};

const generateWordAnalysis = (totalWords: number = 50): WordAnalysis => {
  const correctWords = Math.floor(Math.random() * totalWords);
  const incorrectWords = Math.floor(Math.random() * (totalWords - correctWords));
  const skippedWords = totalWords - correctWords - incorrectWords;
  
  return {
    total_words: totalWords,
    correct_words: correctWords,
    incorrect_words: incorrectWords,
    skipped_words: Math.max(0, skippedWords),
    self_corrections: Math.floor(Math.random() * 5),
  };
};

const generateDuration = (): number => {
  // Generate duration between 30 seconds and 10 minutes
  return Math.floor(Math.random() * 570) + 30;
};

describe('Assessment Helpers - Grade-specific scoring', () => {
  /**
   * Property 22: Grade-specific scoring
   * For any assessment execution, the scoring criteria and benchmarks should match the selected grade level
   * 
   * UPDATED: Now uses Phil-IRI universal thresholds (97%/90%/89%) for proficiency calculation
   * instead of old grade-specific thresholds. WPM benchmarks remain grade-specific.
   */
  it('should use Phil-IRI universal proficiency thresholds for any grade level', () => {
    const gradeLevel = generateGradeLevel();
    const accuracy = Math.floor(Math.random() * 100);
    
    // Calculate proficiency using the function (now uses Phil-IRI thresholds)
    const proficiencyLevel = calculatePhilippineProficiencyLevel(accuracy, gradeLevel);
    
    // Verify the proficiency level matches Phil-IRI thresholds (universal across all grades)
    if (accuracy >= PHIL_IRI_READING_THRESHOLDS.independent) {
      expect(proficiencyLevel).toBe('Independent');
    } else if (accuracy >= PHIL_IRI_READING_THRESHOLDS.instructional) {
      expect(proficiencyLevel).toBe('Instructional');
    } else {
      expect(proficiencyLevel).toBe('Frustration');
    }
  });

  /**
   * Property 22: Grade-specific scoring (WPM benchmarks)
   * For any grade level, the WPM benchmarks should be appropriate for that grade
   */
  it('should use grade-specific WPM benchmarks for any grade level', () => {
    const gradeLevel = generateGradeLevel();
    const accuracy = 95; // High accuracy
    const wpm = Math.floor(Math.random() * 200) + 10; // 10-210 WPM
    
    // Get benchmark results
    const benchmarkResults = checkPhilippineBenchmarks(accuracy, wpm, gradeLevel);
    
    // Get expected benchmarks for this grade
    const expectedBenchmarks = PHILIPPINE_WPM_BENCHMARKS[gradeLevel];
    
    if (expectedBenchmarks) {
      // Verify WPM benchmark is grade-appropriate
      expect(benchmarkResults.benchmarks.wpm_target).toBe(expectedBenchmarks.wpm_target);
      expect(benchmarkResults.benchmarks.accuracy_target).toBe(expectedBenchmarks.accuracy_target);
      
      // Verify benchmark evaluation is correct
      expect(benchmarkResults.meetsWPMBenchmark).toBe(wpm >= expectedBenchmarks.wpm_target);
      expect(benchmarkResults.meetsAccuracyBenchmark).toBe(accuracy >= expectedBenchmarks.accuracy_target);
    }
    
    // Verify benchmark results structure
    expect(benchmarkResults).toHaveProperty('meetsAccuracyBenchmark');
    expect(benchmarkResults).toHaveProperty('meetsWPMBenchmark');
    expect(benchmarkResults).toHaveProperty('meetsBothBenchmarks');
    expect(benchmarkResults).toHaveProperty('proficiencyLevel');
    expect(benchmarkResults).toHaveProperty('benchmarks');
  });

  /**
   * Property 22: Grade-specific scoring (Complete assessment results)
   * For any assessment data and grade level, the complete results should use grade-specific standards
   */
  it('should calculate complete assessment results using grade-specific standards', () => {
    const gradeLevel = generateGradeLevel();
    const wordAnalysis = generateWordAnalysis();
    const duration = generateDuration();
    
    // Calculate complete results
    const results = calculatePhilippineAssessmentResults(wordAnalysis, duration, gradeLevel);
    
    // Verify all components are present
    expect(results).toHaveProperty('accuracy');
    expect(results).toHaveProperty('wpm');
    expect(results).toHaveProperty('proficiencyLevel');
    expect(results).toHaveProperty('benchmarkResults');
    expect(results).toHaveProperty('standardsConfig');
    
    // Verify accuracy calculation is consistent
    const expectedAccuracy = calculateAccuracy(wordAnalysis);
    expect(results.accuracy).toBe(expectedAccuracy);
    
    // Verify WPM calculation uses Philippine method
    expect(results.wpm).toBeGreaterThanOrEqual(0);
    
    // Verify proficiency level is valid
    expect(['Independent', 'Instructional', 'Frustration']).toContain(results.proficiencyLevel);
    
    // Verify standards config matches the grade
    expect(results.standardsConfig.grade_level).toBe(gradeLevel);
    expect(results.standardsConfig.wpm_calculation_method).toBe('deped_approved');
    
    // Verify benchmark results are consistent with standards
    const expectedBenchmarks = PHILIPPINE_WPM_BENCHMARKS[gradeLevel];
    if (expectedBenchmarks) {
      expect(results.benchmarkResults.benchmarks.wpm_target).toBe(expectedBenchmarks.wpm_target);
      expect(results.benchmarkResults.benchmarks.accuracy_target).toBe(expectedBenchmarks.accuracy_target);
    }
  });

  /**
   * Property 22: Grade-specific scoring (Proficiency consistency)
   * For any accuracy and grade level, proficiency calculation should be consistent
   * 
   * UPDATED: Now uses Phil-IRI universal thresholds for proficiency calculation
   */
  it('should calculate proficiency consistently for any accuracy and grade combination', () => {
    const gradeLevel = generateGradeLevel();
    const accuracy = Math.floor(Math.random() * 100);
    
    // Calculate proficiency multiple times - should be consistent
    const proficiency1 = calculatePhilippineProficiencyLevel(accuracy, gradeLevel);
    const proficiency2 = calculatePhilippineProficiencyLevel(accuracy, gradeLevel);
    
    expect(proficiency1).toBe(proficiency2);
    
    // Manually verify proficiency calculation using Phil-IRI thresholds
    let expectedProficiency: string;
    
    if (accuracy >= PHIL_IRI_READING_THRESHOLDS.independent) {
      expectedProficiency = 'Independent';
    } else if (accuracy >= PHIL_IRI_READING_THRESHOLDS.instructional) {
      expectedProficiency = 'Instructional';
    } else {
      expectedProficiency = 'Frustration';
    }
    
    expect(proficiency1).toBe(expectedProficiency);
  });

  /**
   * Property 22: Grade-specific scoring (Grade progression)
   * Higher grades should generally have higher WPM targets (with some exceptions)
   */
  it('should have generally increasing WPM targets for higher grades', () => {
    const elementaryGrades = ['1', '2', '3', '4', '5', '6']; // System scope: Elementary only
    
    for (let i = 0; i < elementaryGrades.length - 1; i++) {
      const currentGrade = elementaryGrades[i];
      const nextGrade = elementaryGrades[i + 1];
      
      const currentBenchmarks = PHILIPPINE_WPM_BENCHMARKS[currentGrade];
      const nextBenchmarks = PHILIPPINE_WPM_BENCHMARKS[nextGrade];
      
      if (currentBenchmarks && nextBenchmarks) {
        // Generally, higher grades should have higher or equal WPM targets
        expect(nextBenchmarks.wpm_target).toBeGreaterThanOrEqual(currentBenchmarks.wpm_target);
        
        // Accuracy targets should also generally increase or stay the same
        expect(nextBenchmarks.accuracy_target).toBeGreaterThanOrEqual(currentBenchmarks.accuracy_target);
      }
    }
  });

  /**
   * Property 22: Grade-specific scoring (Boundary conditions)
   * Edge cases should be handled correctly for any grade level
   */
  it('should handle boundary conditions correctly for any grade level', () => {
    const gradeLevel = generateGradeLevel();
    
    // Test with zero accuracy
    const zeroProficiency = calculatePhilippineProficiencyLevel(0, gradeLevel);
    expect(zeroProficiency).toBe('Frustration');
    
    // Test with perfect accuracy
    const perfectProficiency = calculatePhilippineProficiencyLevel(100, gradeLevel);
    expect(perfectProficiency).toBe('Independent');
    
    // Test with minimal word analysis
    const minimalWordAnalysis: WordAnalysis = {
      total_words: 1,
      correct_words: 0,
      incorrect_words: 1,
      skipped_words: 0,
      self_corrections: 0,
    };
    
    const minimalResults = calculatePhilippineAssessmentResults(minimalWordAnalysis, 60, gradeLevel);
    expect(minimalResults.accuracy).toBe(0);
    expect(minimalResults.proficiencyLevel).toBe('Frustration');
    
    // Test with perfect word analysis
    const perfectWordAnalysis: WordAnalysis = {
      total_words: 50,
      correct_words: 50,
      incorrect_words: 0,
      skipped_words: 0,
      self_corrections: 0,
    };
    
    const perfectResults = calculatePhilippineAssessmentResults(perfectWordAnalysis, 60, gradeLevel);
    expect(perfectResults.accuracy).toBe(100);
    expect(perfectResults.proficiencyLevel).toBe('Independent');
  });

  /**
   * Property 22: Grade-specific scoring (Invalid grade handling)
   * Invalid or missing grade levels should be handled gracefully
   */
  it('should handle invalid grade levels gracefully', () => {
    const invalidGrades = ['', 'invalid', '7', '8', 'K', '0', '-1', 'Grade1']; // Grades outside 1-6 scope
    
    invalidGrades.forEach(invalidGrade => {
      // Should not throw errors
      expect(() => {
        calculatePhilippineProficiencyLevel(85, invalidGrade);
      }).not.toThrow();
      
      expect(() => {
        getPhilippineStandardsConfig(invalidGrade);
      }).not.toThrow();
      
      expect(() => {
        checkPhilippineBenchmarks(85, 100, invalidGrade);
      }).not.toThrow();
      
      // Should return valid results even for invalid grades (using defaults)
      const proficiency = calculatePhilippineProficiencyLevel(85, invalidGrade);
      expect(['Independent', 'Instructional', 'Frustration']).toContain(proficiency);
      
      const config = getPhilippineStandardsConfig(invalidGrade);
      expect(config).toHaveProperty('accuracy_thresholds');
      expect(config).toHaveProperty('benchmarks');
    });
  });
});