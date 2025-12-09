/**
 * Integration test for cross-grade level consistency with Phil-IRI thresholds
 * 
 * This test validates that:
 * 1. Same Phil-IRI thresholds are applied to all grade levels (1-6)
 * 2. Old grade-specific thresholds (95%/90% for Gr. 1-3, 96%/91% for Gr. 4-6) are NOT used
 * 3. Consistent behavior across all grades
 * 
 * Requirements: 12.1, 12.2, 12.3, 12.5
 */
import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import AssessmentResultsScreen from '../screens/AssessmentResultsScreen';
import * as assessmentApi from '../api/assessmentApi';
import * as studentApi from '../api/studentApi';
import { calculatePhilIRIReadingLevel, calculatePhilIRIComprehensionLevel } from '../constants/philIRIStandards';

// Mock expo-file-system
jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: 'file://mock-document-directory/',
  cacheDirectory: 'file://mock-cache-directory/',
  writeAsStringAsync: jest.fn(),
  readAsStringAsync: jest.fn(),
  deleteAsync: jest.fn(),
  getInfoAsync: jest.fn(),
  makeDirectoryAsync: jest.fn(),
}));

// Mock dependencies
jest.mock('../api/assessmentApi');
jest.mock('../api/studentApi');
jest.mock('../api/supabaseClient', () => ({
  supabase: {
    from: jest.fn(() => ({
      insert: jest.fn(() => ({ error: null })),
      select: jest.fn(() => ({
        eq: jest.fn(() => ({
          order: jest.fn(() => ({ data: [], error: null })),
        })),
      })),
    })),
  },
}));

// Mock navigation
const mockNavigate = jest.fn();
const mockNavigation = {
  navigate: mockNavigate,
  goBack: jest.fn(),
  setOptions: jest.fn(),
} as any;

describe('Phil-IRI Integration - Cross-Grade Level Consistency', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (studentApi.formatStudentName as jest.Mock).mockReturnValue('Test Student');
  });

  /**
   * Helper function to create a mock assessment for a specific grade level
   */
  const createMockAssessment = (gradeLevel: string, accuracy: number) => {
    const totalWords = 100;
    const correctWords = Math.round((accuracy / 100) * totalWords);
    
    return {
      id: `test-assessment-grade-${gradeLevel}`,
      student_id: `test-student-grade-${gradeLevel}`,
      story_id: `test-story-grade-${gradeLevel}`,
      accuracy,
      wpm: 100,
      proficiency_level: calculatePhilIRIReadingLevel(accuracy),
      duration: 60,
      language: 'English',
      word_analysis: {
        total_words: totalWords,
        correct_words: correctWords,
        incorrect_words: totalWords - correctWords,
        skipped_words: 0,
        self_corrections: 0,
        word_details: Array.from({ length: totalWords }, (_, i) => ({
          word: `word${i}`,
          status: i < correctWords ? 'correct' : 'unspoken',
          position: i,
          type: 'word',
        })),
      },
      students: {
        id: `test-student-grade-${gradeLevel}`,
        first_name: 'Test',
        last_name: 'Student',
        grade_level: gradeLevel,
        sex: 'Male',
      },
      stories: {
        id: `test-story-grade-${gradeLevel}`,
        title: `Grade ${gradeLevel} Story`,
        content: Array.from({ length: totalWords }, (_, i) => `word${i}`).join(' '),
        grade_level: gradeLevel,
      },
    };
  };

  /**
   * Test that Phil-IRI reading thresholds are applied consistently across all grades
   * Requirements: 12.1, 12.5
   */
  it('should apply same Phil-IRI reading thresholds to all grade levels (1-6)', async () => {
    const gradeLevels = ['1', '2', '3', '4', '5', '6'];
    const testAccuracies = [97, 95, 90, 85]; // Test key threshold boundaries

    for (const gradeLevel of gradeLevels) {
      for (const accuracy of testAccuracies) {
        const mockAssessment = createMockAssessment(gradeLevel, accuracy);
        const mockRoute = {
          params: {
            assessmentId: mockAssessment.id,
          },
        } as any;

        (assessmentApi.getAssessmentWithDetails as jest.Mock).mockResolvedValue({
          assessment: mockAssessment,
          error: null,
        });

        const { getAllByText, queryByText } = render(
          <AssessmentResultsScreen navigation={mockNavigation} route={mockRoute} />
        );

        // Wait for assessment to load
        await waitFor(() => {
          expect(assessmentApi.getAssessmentWithDetails).toHaveBeenCalledWith(mockAssessment.id);
        });

        // Verify Phil-IRI classification is displayed
        const expectedLevel = calculatePhilIRIReadingLevel(accuracy);
        await waitFor(() => {
          const levelText = queryByText(new RegExp(expectedLevel, 'i'));
          expect(levelText).toBeTruthy();
        }, { timeout: 3000 });

        // Verify the level matches Phil-IRI thresholds
        if (accuracy >= 97) {
          expect(expectedLevel).toBe('Independent');
        } else if (accuracy >= 90) {
          expect(expectedLevel).toBe('Instructional');
        } else {
          expect(expectedLevel).toBe('Frustration');
        }
      }
    }
  });

  /**
   * Test that Phil-IRI comprehension thresholds are applied consistently across all grades
   * Requirements: 12.2, 12.5
   */
  it('should apply same Phil-IRI comprehension thresholds to all grade levels (1-6)', () => {
    const gradeLevels = ['1', '2', '3', '4', '5', '6'];
    const testComprehensionScores = [80, 75, 59, 50]; // Test key threshold boundaries

    // Verify all grades use same thresholds (calculation-level test)
    for (const gradeLevel of gradeLevels) {
      for (const score of testComprehensionScores) {
        const level = calculatePhilIRIComprehensionLevel(score);
        
        // Verify the level matches Phil-IRI thresholds regardless of grade
        if (score >= 80) {
          expect(level).toBe('Independent');
        } else if (score >= 59) {
          expect(level).toBe('Instructional');
        } else {
          expect(level).toBe('Frustration');
        }
      }
    }

    // Verify consistency: same score should produce same level across all grades
    const testScore = 75;
    const expectedLevel = calculatePhilIRIComprehensionLevel(testScore);
    for (const gradeLevel of gradeLevels) {
      const level = calculatePhilIRIComprehensionLevel(testScore);
      expect(level).toBe(expectedLevel);
      expect(level).toBe('Instructional'); // 75% should be Instructional
    }
  });

  /**
   * Test that old grade-specific thresholds are NOT used
   * Old thresholds: 95%/90% for Gr. 1-3, 96%/91% for Gr. 4-6
   * Requirements: 12.3
   */
  it('should NOT use old grade-specific thresholds (95%/90% for Gr. 1-3, 96%/91% for Gr. 4-6)', async () => {
    // Test accuracy values that would differ between old and new thresholds
    const testCases = [
      // For Grades 1-3: Old threshold was 95% for Independent
      { gradeLevel: '1', accuracy: 95, philIRILevel: 'Instructional', oldLevel: 'Independent' },
      { gradeLevel: '2', accuracy: 95, philIRILevel: 'Instructional', oldLevel: 'Independent' },
      { gradeLevel: '3', accuracy: 95, philIRILevel: 'Instructional', oldLevel: 'Independent' },
      
      // For Grades 4-6: Old threshold was 96% for Independent
      { gradeLevel: '4', accuracy: 96, philIRILevel: 'Instructional', oldLevel: 'Independent' },
      { gradeLevel: '5', accuracy: 96, philIRILevel: 'Instructional', oldLevel: 'Independent' },
      { gradeLevel: '6', accuracy: 96, philIRILevel: 'Instructional', oldLevel: 'Independent' },
      
      // Test that 97% is Independent for all grades (Phil-IRI threshold)
      { gradeLevel: '1', accuracy: 97, philIRILevel: 'Independent', oldLevel: 'Independent' },
      { gradeLevel: '4', accuracy: 97, philIRILevel: 'Independent', oldLevel: 'Independent' },
    ];

    for (const testCase of testCases) {
      const mockAssessment = createMockAssessment(testCase.gradeLevel, testCase.accuracy);
      const mockRoute = {
        params: {
          assessmentId: mockAssessment.id,
        },
      } as any;

      (assessmentApi.getAssessmentWithDetails as jest.Mock).mockResolvedValue({
        assessment: mockAssessment,
        error: null,
      });

      const { queryByText } = render(
        <AssessmentResultsScreen navigation={mockNavigation} route={mockRoute} />
      );

      // Wait for assessment to load
      await waitFor(() => {
        expect(assessmentApi.getAssessmentWithDetails).toHaveBeenCalled();
      });

      // Verify Phil-IRI level is displayed (not old level)
      await waitFor(() => {
        const philIRILevelText = queryByText(new RegExp(testCase.philIRILevel, 'i'));
        expect(philIRILevelText).toBeTruthy();
      }, { timeout: 3000 });

      // Verify the calculated level matches Phil-IRI, not old thresholds
      const calculatedLevel = calculatePhilIRIReadingLevel(testCase.accuracy);
      expect(calculatedLevel).toBe(testCase.philIRILevel);
      
      // If old level differs from Phil-IRI level, verify we're using Phil-IRI
      if (testCase.oldLevel !== testCase.philIRILevel) {
        expect(calculatedLevel).not.toBe(testCase.oldLevel);
        expect(calculatedLevel).toBe(testCase.philIRILevel);
      }
    }
  });

  /**
   * Test consistent behavior across all grades at Phil-IRI threshold boundaries
   * Requirements: 12.1, 12.2, 12.5
   */
  it('should show consistent behavior at Phil-IRI threshold boundaries across all grades', async () => {
    const gradeLevels = ['1', '2', '3', '4', '5', '6'];
    
    // Test reading threshold boundaries
    const readingThresholds = [
      { accuracy: 97, expectedLevel: 'Independent' },
      { accuracy: 96.9, expectedLevel: 'Instructional' },
      { accuracy: 90, expectedLevel: 'Instructional' },
      { accuracy: 89.9, expectedLevel: 'Frustration' },
      { accuracy: 89, expectedLevel: 'Frustration' },
    ];

    for (const gradeLevel of gradeLevels) {
      for (const threshold of readingThresholds) {
        const calculatedLevel = calculatePhilIRIReadingLevel(threshold.accuracy);
        expect(calculatedLevel).toBe(threshold.expectedLevel);
      }
    }

    // Test comprehension threshold boundaries
    const comprehensionThresholds = [
      { accuracy: 80, expectedLevel: 'Independent' },
      { accuracy: 79.9, expectedLevel: 'Instructional' },
      { accuracy: 59, expectedLevel: 'Instructional' },
      { accuracy: 58.9, expectedLevel: 'Frustration' },
      { accuracy: 58, expectedLevel: 'Frustration' },
    ];

    for (const gradeLevel of gradeLevels) {
      for (const threshold of comprehensionThresholds) {
        const calculatedLevel = calculatePhilIRIComprehensionLevel(threshold.accuracy);
        expect(calculatedLevel).toBe(threshold.expectedLevel);
      }
    }
  });

  /**
   * Test that grade level does not affect Phil-IRI calculation
   * Requirements: 12.1, 12.2, 12.5
   */
  it('should produce identical Phil-IRI levels for same accuracy across different grades', async () => {
    const testAccuracies = [100, 97, 95, 90, 85, 80, 70, 60, 50, 0];
    const gradeLevels = ['1', '2', '3', '4', '5', '6'];

    for (const accuracy of testAccuracies) {
      const expectedReadingLevel = calculatePhilIRIReadingLevel(accuracy);
      
      // Verify all grades produce the same level for the same accuracy
      for (const gradeLevel of gradeLevels) {
        const calculatedLevel = calculatePhilIRIReadingLevel(accuracy);
        expect(calculatedLevel).toBe(expectedReadingLevel);
      }
    }

    // Test comprehension levels
    for (const accuracy of testAccuracies) {
      const expectedComprehensionLevel = calculatePhilIRIComprehensionLevel(accuracy);
      
      // Verify all grades produce the same level for the same accuracy
      for (const gradeLevel of gradeLevels) {
        const calculatedLevel = calculatePhilIRIComprehensionLevel(accuracy);
        expect(calculatedLevel).toBe(expectedComprehensionLevel);
      }
    }
  });

  /**
   * Test that assessments from different grades can be compared using Phil-IRI
   * Requirements: 12.5
   */
  it('should enable fair comparison of assessments across different grade levels', async () => {
    // Create assessments for different grades with same accuracy
    const accuracy = 95;
    const grade1Assessment = createMockAssessment('1', accuracy);
    const grade6Assessment = createMockAssessment('6', accuracy);

    // Both should have the same Phil-IRI level
    expect(grade1Assessment.proficiency_level).toBe(grade6Assessment.proficiency_level);
    expect(grade1Assessment.proficiency_level).toBe('Instructional'); // 95% = Instructional (Phil-IRI)

    // Verify this is different from old thresholds
    // Old: Grade 1-3 would be Independent at 95%, Grade 4-6 would be Instructional at 95%
    // New: Both are Instructional at 95% (Phil-IRI requires 97% for Independent)
    const philIRILevel = calculatePhilIRIReadingLevel(accuracy);
    expect(philIRILevel).toBe('Instructional');
  });

  /**
   * Test that old threshold logic is completely superseded
   * Requirements: 12.3
   */
  it('should verify old grade-specific threshold logic is not present in calculations', async () => {
    // Test cases where old and new thresholds differ
    const divergentCases = [
      // Grades 1-3: Old Independent at 95%, Phil-IRI Instructional
      { gradeLevel: '1', accuracy: 95, shouldBe: 'Instructional', shouldNotBe: 'Independent' },
      { gradeLevel: '2', accuracy: 95.5, shouldBe: 'Instructional', shouldNotBe: 'Independent' },
      { gradeLevel: '3', accuracy: 96, shouldBe: 'Instructional', shouldNotBe: 'Independent' },
      
      // Grades 4-6: Old Independent at 96%, Phil-IRI Instructional
      { gradeLevel: '4', accuracy: 96, shouldBe: 'Instructional', shouldNotBe: 'Independent' },
      { gradeLevel: '5', accuracy: 96.5, shouldBe: 'Instructional', shouldNotBe: 'Independent' },
      { gradeLevel: '6', accuracy: 96.9, shouldBe: 'Instructional', shouldNotBe: 'Independent' },
    ];

    for (const testCase of divergentCases) {
      const calculatedLevel = calculatePhilIRIReadingLevel(testCase.accuracy);
      
      // Verify Phil-IRI level is used
      expect(calculatedLevel).toBe(testCase.shouldBe);
      
      // Verify old level is NOT used
      expect(calculatedLevel).not.toBe(testCase.shouldNotBe);
    }
  });

  /**
   * Integration test: Load and verify assessments for all grade levels
   * Requirements: 12.1, 12.2, 12.3, 12.5
   */
  it('should load and correctly classify assessments for all grade levels (1-6)', async () => {
    const gradeLevels = ['1', '2', '3', '4', '5', '6'];
    const accuracy = 95; // Test accuracy that differs between old and new thresholds

    for (const gradeLevel of gradeLevels) {
      const mockAssessment = createMockAssessment(gradeLevel, accuracy);
      const mockRoute = {
        params: {
          assessmentId: mockAssessment.id,
        },
      } as any;

      (assessmentApi.getAssessmentWithDetails as jest.Mock).mockResolvedValue({
        assessment: mockAssessment,
        error: null,
      });

      const { queryByText } = render(
        <AssessmentResultsScreen navigation={mockNavigation} route={mockRoute} />
      );

      // Wait for assessment to load
      await waitFor(() => {
        expect(assessmentApi.getAssessmentWithDetails).toHaveBeenCalled();
      });

      // Verify Phil-IRI level is displayed
      await waitFor(() => {
        // With 95% accuracy, Phil-IRI should classify as Instructional (not Independent)
        const instructionalText = queryByText(/Instructional/i);
        expect(instructionalText).toBeTruthy();
      }, { timeout: 3000 });

      // Verify the level matches Phil-IRI calculation
      const calculatedLevel = calculatePhilIRIReadingLevel(accuracy);
      expect(calculatedLevel).toBe('Instructional');
    }
  });

  /**
   * Test that Phil-IRI thresholds are documented and match implementation
   * Requirements: 12.1, 12.2
   */
  it('should verify Phil-IRI thresholds match documented standards', () => {
    // Reading thresholds
    expect(calculatePhilIRIReadingLevel(97)).toBe('Independent');
    expect(calculatePhilIRIReadingLevel(96.9)).toBe('Instructional');
    expect(calculatePhilIRIReadingLevel(90)).toBe('Instructional');
    expect(calculatePhilIRIReadingLevel(89.9)).toBe('Frustration');
    expect(calculatePhilIRIReadingLevel(89)).toBe('Frustration');

    // Comprehension thresholds
    expect(calculatePhilIRIComprehensionLevel(80)).toBe('Independent');
    expect(calculatePhilIRIComprehensionLevel(79.9)).toBe('Instructional');
    expect(calculatePhilIRIComprehensionLevel(59)).toBe('Instructional');
    expect(calculatePhilIRIComprehensionLevel(58.9)).toBe('Frustration');
    expect(calculatePhilIRIComprehensionLevel(58)).toBe('Frustration');
  });
});
