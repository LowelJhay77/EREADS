/**
 * Integration test for comprehension score validation in AssessmentResultsScreen
 * Tests the complete validation flow including UI feedback and save prevention
 * 
 * Requirements: 5.2, 5.3
 */
import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import AssessmentResultsScreen from '../AssessmentResultsScreen';
import * as assessmentApi from '../../api/assessmentApi';
import * as studentApi from '../../api/studentApi';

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
jest.mock('../../api/assessmentApi');
jest.mock('../../api/studentApi');
jest.mock('../../api/supabaseClient', () => ({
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

const mockRoute = {
  params: {
    assessmentId: 'test-assessment-id',
  },
} as any;

// Mock Alert
jest.spyOn(Alert, 'alert');

describe('AssessmentResultsScreen - Comprehension Validation Integration', () => {
  const mockAssessment = {
    id: 'test-assessment-id',
    student_id: 'test-student-id',
    story_id: 'test-story-id',
    accuracy: 85.5,
    wpm: 120,
    proficiency_level: 'Independent',
    duration: 60,
    language: 'English',
    word_analysis: {
      total_words: 100,
      correct_words: 85,
      incorrect_words: 10,
      skipped_words: 5,
      self_corrections: 0,
      word_details: [
        { word: 'The', status: 'correct', position: 0 },
        { word: 'cat', status: 'correct', position: 1 },
        { word: 'sat', status: 'unspoken', position: 2 },
      ],
    },
    students: {
      id: 'test-student-id',
      first_name: 'John',
      last_name: 'Doe',
      grade_level: 3,
      sex: 'Male',
    },
    stories: {
      id: 'test-story-id',
      title: 'Test Story',
      content: 'The cat sat',
      grade_level: 3,
    },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    (assessmentApi.getAssessmentWithDetails as jest.Mock).mockResolvedValue({
      assessment: mockAssessment,
      error: null,
    });
    (studentApi.formatStudentName as jest.Mock).mockReturnValue('John Doe');
  });

  it('should display inline error for negative comprehension score', async () => {
    const { getByPlaceholderText, findByText } = render(
      <AssessmentResultsScreen navigation={mockNavigation} route={mockRoute} />
    );

    // Wait for assessment to load
    await waitFor(() => {
      expect(assessmentApi.getAssessmentWithDetails).toHaveBeenCalled();
    });

    // Enable edit mode
    const editButton = await findByText(/Edit Results/i);
    fireEvent.press(editButton);

    // Find comprehension input and enter negative value
    const comprehensionInput = getByPlaceholderText('Enter 0-100');
    fireEvent.changeText(comprehensionInput, '-10');

    // Verify error message is displayed
    const errorMessage = await findByText(/Value must be at least 0/i);
    expect(errorMessage).toBeTruthy();
  });

  it('should display inline error for comprehension score above 100', async () => {
    const { getByPlaceholderText, findByText } = render(
      <AssessmentResultsScreen navigation={mockNavigation} route={mockRoute} />
    );

    // Wait for assessment to load
    await waitFor(() => {
      expect(assessmentApi.getAssessmentWithDetails).toHaveBeenCalled();
    });

    // Enable edit mode
    const editButton = await findByText(/Edit Results/i);
    fireEvent.press(editButton);

    // Find comprehension input and enter value above 100
    const comprehensionInput = getByPlaceholderText('Enter 0-100');
    fireEvent.changeText(comprehensionInput, '150');

    // Verify error message is displayed
    const errorMessage = await findByText(/Value must not exceed 100/i);
    expect(errorMessage).toBeTruthy();
  });

  it('should display inline error for non-numeric comprehension score', async () => {
    const { getByPlaceholderText, findByText } = render(
      <AssessmentResultsScreen navigation={mockNavigation} route={mockRoute} />
    );

    // Wait for assessment to load
    await waitFor(() => {
      expect(assessmentApi.getAssessmentWithDetails).toHaveBeenCalled();
    });

    // Enable edit mode
    const editButton = await findByText(/Edit Results/i);
    fireEvent.press(editButton);

    // Find comprehension input and enter non-numeric value
    const comprehensionInput = getByPlaceholderText('Enter 0-100');
    fireEvent.changeText(comprehensionInput, 'abc');

    // Verify error message is displayed
    const errorMessage = await findByText(/Please enter a valid number/i);
    expect(errorMessage).toBeTruthy();
  });

  it('should clear error when valid comprehension score is entered', async () => {
    const { getByPlaceholderText, findByText, queryByText } = render(
      <AssessmentResultsScreen navigation={mockNavigation} route={mockRoute} />
    );

    // Wait for assessment to load
    await waitFor(() => {
      expect(assessmentApi.getAssessmentWithDetails).toHaveBeenCalled();
    });

    // Enable edit mode
    const editButton = await findByText(/Edit Results/i);
    fireEvent.press(editButton);

    // Find comprehension input and enter invalid value
    const comprehensionInput = getByPlaceholderText('Enter 0-100');
    fireEvent.changeText(comprehensionInput, '150');

    // Verify error is displayed
    await findByText(/Value must not exceed 100/i);

    // Now enter valid value
    fireEvent.changeText(comprehensionInput, '85');

    // Verify error is cleared
    await waitFor(() => {
      expect(queryByText(/Value must not exceed 100/i)).toBeNull();
    });
  });

  it('should prevent save when comprehension score is invalid', async () => {
    (assessmentApi.updateAssessment as jest.Mock).mockResolvedValue({
      assessment: mockAssessment,
      error: null,
    });

    const { getByPlaceholderText, findByText } = render(
      <AssessmentResultsScreen navigation={mockNavigation} route={mockRoute} />
    );

    // Wait for assessment to load
    await waitFor(() => {
      expect(assessmentApi.getAssessmentWithDetails).toHaveBeenCalled();
    });

    // Enable edit mode
    const editButton = await findByText(/Edit Results/i);
    fireEvent.press(editButton);

    // Find comprehension input and enter invalid value
    const comprehensionInput = getByPlaceholderText('Enter 0-100');
    fireEvent.changeText(comprehensionInput, '-10');

    // Wait for error to appear
    await findByText(/Value must be at least 0/i);

    // Try to save
    const saveButton = await findByText(/Save Changes/i);
    fireEvent.press(saveButton);

    // Verify Alert was shown with validation error
    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith(
        'Invalid Comprehension Score',
        expect.stringContaining('Cannot save with invalid comprehension score')
      );
    });

    // Verify updateAssessment was NOT called
    expect(assessmentApi.updateAssessment).not.toHaveBeenCalled();
  });

  it('should allow save when comprehension score is valid', async () => {
    (assessmentApi.updateAssessment as jest.Mock).mockResolvedValue({
      assessment: { ...mockAssessment, comprehension_accuracy: 85, comprehension_level: 'Independent' },
      error: null,
    });

    const { getByPlaceholderText, findByText } = render(
      <AssessmentResultsScreen navigation={mockNavigation} route={mockRoute} />
    );

    // Wait for assessment to load
    await waitFor(() => {
      expect(assessmentApi.getAssessmentWithDetails).toHaveBeenCalled();
    });

    // Enable edit mode
    const editButton = await findByText(/Edit Results/i);
    fireEvent.press(editButton);

    // Find comprehension input and enter valid value
    const comprehensionInput = getByPlaceholderText('Enter 0-100');
    fireEvent.changeText(comprehensionInput, '85');

    // Wait a bit for state to update
    await waitFor(() => {
      expect(queryByText(/⚠/)).toBeNull(); // No error icon
    }, { timeout: 1000 });

    // Try to save
    const saveButton = await findByText(/Save Changes/i);
    fireEvent.press(saveButton);

    // Verify updateAssessment WAS called with comprehension data
    await waitFor(() => {
      expect(assessmentApi.updateAssessment).toHaveBeenCalledWith(
        'test-assessment-id',
        expect.objectContaining({
          comprehension_accuracy: 85,
          comprehension_level: 'Independent',
        })
      );
    });
  });

  it('should allow save when comprehension score is empty (null)', async () => {
    (assessmentApi.updateAssessment as jest.Mock).mockResolvedValue({
      assessment: mockAssessment,
      error: null,
    });

    const { getByPlaceholderText, findByText } = render(
      <AssessmentResultsScreen navigation={mockNavigation} route={mockRoute} />
    );

    // Wait for assessment to load
    await waitFor(() => {
      expect(assessmentApi.getAssessmentWithDetails).toHaveBeenCalled();
    });

    // Enable edit mode
    const editButton = await findByText(/Edit Results/i);
    fireEvent.press(editButton);

    // Find comprehension input - it should be empty by default
    const comprehensionInput = getByPlaceholderText('Enter 0-100');
    
    // Ensure it's empty
    fireEvent.changeText(comprehensionInput, '');

    // Try to save
    const saveButton = await findByText(/Save Changes/i);
    fireEvent.press(saveButton);

    // Verify updateAssessment WAS called (empty is valid)
    await waitFor(() => {
      expect(assessmentApi.updateAssessment).toHaveBeenCalledWith(
        'test-assessment-id',
        expect.objectContaining({
          comprehension_accuracy: null,
          comprehension_level: null,
        })
      );
    });
  });

  it('should accept boundary values (0 and 100)', async () => {
    const { getByPlaceholderText, findByText, queryByText } = render(
      <AssessmentResultsScreen navigation={mockNavigation} route={mockRoute} />
    );

    // Wait for assessment to load
    await waitFor(() => {
      expect(assessmentApi.getAssessmentWithDetails).toHaveBeenCalled();
    });

    // Enable edit mode
    const editButton = await findByText(/Edit Results/i);
    fireEvent.press(editButton);

    const comprehensionInput = getByPlaceholderText('Enter 0-100');

    // Test lower boundary (0)
    fireEvent.changeText(comprehensionInput, '0');
    await waitFor(() => {
      expect(queryByText(/⚠/)).toBeNull(); // No error
    });

    // Test upper boundary (100)
    fireEvent.changeText(comprehensionInput, '100');
    await waitFor(() => {
      expect(queryByText(/⚠/)).toBeNull(); // No error
    });
  });
});
