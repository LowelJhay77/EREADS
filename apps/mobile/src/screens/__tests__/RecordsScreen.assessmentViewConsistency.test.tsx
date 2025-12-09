import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import RecordsScreen from '../RecordsScreen';

// Mock the API calls
jest.mock('../../api/assessmentApi', () => ({
  getAssessmentsByTeacher: jest.fn(),
  getDeletedAssessments: jest.fn(),
  softDeleteAssessment: jest.fn(),
  restoreAssessment: jest.fn(),
  permanentlyDeleteAssessment: jest.fn(),
  deleteAssessmentWithStatusCheck: jest.fn(),
  getAssessmentWithDetails: jest.fn(),
}));

jest.mock('../../api/authApi', () => ({
  checkSession: jest.fn(),
}));

jest.mock('../../utils/csvExport', () => ({
  exportToCSV: jest.fn(),
}));

jest.mock('../../hooks/useNetworkStatus', () => ({
  useNetworkStatus: () => ({ isOffline: false }),
}));

// Mock navigation
const mockNavigate = jest.fn();
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({
    navigate: mockNavigate,
  }),
  useRoute: () => ({
    params: {},
  }),
}));

/**
 * Integration test for assessment view consistency
 * Validates Requirements 7.1, 7.2, 7.4 - consistent navigation and interaction patterns
 */
describe('RecordsScreen Assessment View Consistency', () => {
  const mockAssessments = [
    {
      id: 'assessment-1',
      student_id: 'student-1',
      story_id: 'story-1',
      language: 'English',
      accuracy: 85.5,
      wpm: 120,
      word_analysis: {
        total_words: 100,
        correct_words: 85,
        incorrect_words: 15,
        skipped_words: 0,
        word_details: [],
      },
      is_deleted: false,
      created_at: new Date().toISOString(),
      students: {
        first_name: 'John',
        last_name: 'Doe',
        grade_level: '3',
        section: 'A',
        age: 8,
      },
      stories: {
        title: 'Test Story',
      },
    },
  ];

  beforeEach(() => {
    const { checkSession } = require('../../api/authApi');
    const { getAssessmentsByTeacher } = require('../../api/assessmentApi');
    
    checkSession.mockResolvedValue({
      user: { id: 'teacher-1' },
      error: null,
    });
    
    getAssessmentsByTeacher.mockResolvedValue({
      assessments: mockAssessments,
      error: null,
    });
    
    mockNavigate.mockClear();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should navigate to AssessmentResults when View Details is pressed', async () => {
    const { getByText } = render(<RecordsScreen />);

    // Wait for the assessments to load
    await waitFor(() => {
      expect(getByText('John Doe')).toBeTruthy();
    });

    // Find and press the "View Details" button
    const viewButton = getByText('👁️ View Details');
    expect(viewButton).toBeTruthy();

    fireEvent.press(viewButton);

    // Verify navigation was called with correct parameters
    expect(mockNavigate).toHaveBeenCalledWith('AssessmentResults', {
      assessmentId: 'assessment-1',
    });
  });

  it('should navigate to AssessmentResults when Edit Results is pressed', async () => {
    const { getByText } = render(<RecordsScreen />);

    // Wait for the assessments to load
    await waitFor(() => {
      expect(getByText('John Doe')).toBeTruthy();
    });

    // Find and press the "Edit Results" button
    const editButton = getByText('✏️ Edit Results');
    expect(editButton).toBeTruthy();

    fireEvent.press(editButton);

    // Verify navigation was called with correct parameters
    expect(mockNavigate).toHaveBeenCalledWith('AssessmentResults', {
      assessmentId: 'assessment-1',
    });
  });

  it('should display assessment information consistently with AssessmentResultsScreen format', async () => {
    const { getByText } = render(<RecordsScreen />);

    // Wait for the assessments to load
    await waitFor(() => {
      expect(getByText('John Doe')).toBeTruthy();
    });

    // Verify that the assessment information is displayed in a format consistent with AssessmentResultsScreen
    // Student name should be formatted consistently
    expect(getByText('John Doe')).toBeTruthy();
    
    // Story title should be displayed
    expect(getByText('Test Story')).toBeTruthy();
    
    // Accuracy should be formatted consistently (with one decimal place and % symbol)
    expect(getByText('85.5%')).toBeTruthy();
    
    // WPM should be displayed
    expect(getByText('120')).toBeTruthy();
    
    // Grade should be displayed
    expect(getByText('3')).toBeTruthy();
  });

  it('should provide consistent action buttons for assessment interaction', async () => {
    const { getByText } = render(<RecordsScreen />);

    // Wait for the assessments to load
    await waitFor(() => {
      expect(getByText('John Doe')).toBeTruthy();
    });

    // Verify that both view and edit actions are available and lead to the same detailed view
    const viewButton = getByText('👁️ View Details');
    const editButton = getByText('✏️ Edit Results');
    const deleteButton = getByText('🗑️ Delete');

    expect(viewButton).toBeTruthy();
    expect(editButton).toBeTruthy();
    expect(deleteButton).toBeTruthy();

    // Both view and edit should provide access to the same comprehensive assessment view
    // This ensures consistency with Requirements 7.2 and 7.4
  });

  it('should maintain consistent assessment record display format', async () => {
    const { getByText } = render(<RecordsScreen />);

    // Wait for the assessments to load
    await waitFor(() => {
      expect(getByText('John Doe')).toBeTruthy();
    });

    // Verify the record card structure is consistent
    // Header should show student name and date
    expect(getByText('John Doe')).toBeTruthy();
    
    // Story title should be displayed below the header
    expect(getByText('Test Story')).toBeTruthy();
    
    // Stats should be displayed in a consistent format
    // These should match the format used in AssessmentResultsScreen
    expect(getByText('85.5%')).toBeTruthy(); // Accuracy with one decimal and % symbol
    expect(getByText('120')).toBeTruthy();   // WPM as integer
    expect(getByText('3')).toBeTruthy();     // Grade level
  });
});