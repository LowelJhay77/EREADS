/**
 * Unit tests for Philippine DepEd standards compliance
 * **Feature: mobile-app-comprehensive-fixes, Property 1: Philippine Standards Compliance**
 * **Validates: Requirements 1.1, 1.2, 1.4**
 */

import {
  calculatePhilippineWPM,
  calculatePhilippineProficiencyLevel,
  getPhilippineStandardsConfig,
  checkPhilippineBenchmarks,
  PHILIPPINE_ACCURACY_THRESHOLDS,
  PHILIPPINE_WPM_BENCHMARKS,
} from '../philippineStandards';

describe('Philippine Standards Unit Tests', () => {
  describe('calculatePhilippineWPM', () => {
    it('should calculate WPM using DepEd method with self-corrections', () => {
      // Test case: 100 words, 90 correct, 60 seconds, 2 self-corrections
      const totalWords = 100;
      const correctWords = 90;
      const duration = 60; // 1 minute
      const selfCorrections = 2;
      
      const wpm = calculatePhilippineWPM(totalWords, correctWords, duration, selfCorrections);
      
      // Expected: (90 + 2 * 0.5) / 1 = 91 WPM
      expect(wpm).toBe(91);
    });

    it('should return 0 WPM when duration is 0', () => {
      const wpm = calculatePhilippineWPM(100, 90, 0, 2);
      expect(wpm).toBe(0);
    });

    it('should handle no self-corrections', () => {
      const wpm = calculatePhilippineWPM(60, 50, 60, 0);
      // Expected: 50 / 1 = 50 WPM
      expect(wpm).toBe(50);
    });
  });

  describe('calculatePhilippineProficiencyLevel', () => {
    it('should classify Independent level correctly for Grade 1', () => {
      const level = calculatePhilippineProficiencyLevel(95, '1');
      expect(level).toBe('Independent');
    });

    it('should classify Instructional level correctly for Grade 1', () => {
      const level = calculatePhilippineProficiencyLevel(92, '1');
      expect(level).toBe('Instructional');
    });

    it('should classify Frustration level correctly for Grade 1', () => {
      const level = calculatePhilippineProficiencyLevel(85, '1');
      expect(level).toBe('Frustration');
    });

    it('should use default thresholds for unknown grade levels', () => {
      const level = calculatePhilippineProficiencyLevel(95, 'unknown');
      expect(level).toBe('Independent');
    });
  });

  describe('getPhilippineStandardsConfig', () => {
    it('should return correct configuration for Grade 1', () => {
      const config = getPhilippineStandardsConfig('1');
      
      expect(config.grade_level).toBe('1');
      expect(config.wpm_calculation_method).toBe('deped_approved');
      expect(config.accuracy_thresholds).toEqual({ independent: 95, instructional: 90 });
      expect(config.benchmarks.wpm_target).toBe(25);
      expect(config.benchmarks.accuracy_target).toBe(90);
    });

    it('should return configuration for all defined grade levels', () => {
      const grades = ['1', '2', '3', '4', '5', '6']; // System scope: Elementary grades only
      
      grades.forEach(grade => {
        const config = getPhilippineStandardsConfig(grade);
        expect(config.grade_level).toBe(grade);
        expect(config.wpm_calculation_method).toBe('deped_approved');
        expect(config.accuracy_thresholds.independent).toBeGreaterThan(config.accuracy_thresholds.instructional);
        expect(config.benchmarks.wpm_target).toBeGreaterThan(0);
      });
    });
  });

  describe('checkPhilippineBenchmarks', () => {
    it('should correctly identify when both benchmarks are met', () => {
      const result = checkPhilippineBenchmarks(95, 30, '1');
      
      expect(result.meetsAccuracyBenchmark).toBe(true); // 95 >= 90
      expect(result.meetsWPMBenchmark).toBe(true); // 30 >= 25
      expect(result.meetsBothBenchmarks).toBe(true);
      expect(result.proficiencyLevel).toBe('Independent');
    });

    it('should correctly identify when only accuracy benchmark is met', () => {
      const result = checkPhilippineBenchmarks(95, 20, '1');
      
      expect(result.meetsAccuracyBenchmark).toBe(true); // 95 >= 90
      expect(result.meetsWPMBenchmark).toBe(false); // 20 < 25
      expect(result.meetsBothBenchmarks).toBe(false);
    });

    it('should correctly identify when no benchmarks are met', () => {
      const result = checkPhilippineBenchmarks(85, 20, '1');
      
      expect(result.meetsAccuracyBenchmark).toBe(false); // 85 < 90
      expect(result.meetsWPMBenchmark).toBe(false); // 20 < 25
      expect(result.meetsBothBenchmarks).toBe(false);
      expect(result.proficiencyLevel).toBe('Frustration');
    });
  });

  describe('Philippine Standards Constants', () => {
    it('should have accuracy thresholds for all grade levels', () => {
      const grades = ['1', '2', '3', '4', '5', '6']; // System scope: Elementary grades only
      
      grades.forEach(grade => {
        expect(PHILIPPINE_ACCURACY_THRESHOLDS[grade]).toBeDefined();
        expect(PHILIPPINE_ACCURACY_THRESHOLDS[grade].independent).toBeGreaterThan(
          PHILIPPINE_ACCURACY_THRESHOLDS[grade].instructional
        );
      });
    });

    it('should have WPM benchmarks for all grade levels', () => {
      const grades = ['1', '2', '3', '4', '5', '6']; // System scope: Elementary grades only
      
      grades.forEach(grade => {
        expect(PHILIPPINE_WPM_BENCHMARKS[grade]).toBeDefined();
        expect(PHILIPPINE_WPM_BENCHMARKS[grade].wpm_target).toBeGreaterThan(0);
        expect(PHILIPPINE_WPM_BENCHMARKS[grade].accuracy_target).toBeGreaterThanOrEqual(80);
        expect(PHILIPPINE_WPM_BENCHMARKS[grade].fluency_descriptor).toBeTruthy();
      });
    });

    it('should have progressive WPM targets by grade level', () => {
      // Check that higher grades generally have higher WPM targets
      expect(PHILIPPINE_WPM_BENCHMARKS['1'].wpm_target).toBeLessThan(
        PHILIPPINE_WPM_BENCHMARKS['6'].wpm_target
      );
      // System scope: Elementary grades only (1-6)
      expect(PHILIPPINE_WPM_BENCHMARKS['1'].wpm_target).toBe(25);
      expect(PHILIPPINE_WPM_BENCHMARKS['6'].wpm_target).toBe(120);
    });
  });
});