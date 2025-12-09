import React from 'react';
import { render } from '@testing-library/react-native';
import RecordsScreen from '../RecordsScreen';

// Mock expo modules
jest.mock('expo-file-system', () => ({
  documentDirectory: 'file://mock-directory/',
  writeAsStringAsync: jest.fn(),
  EncodingType: {
    UTF8: 'utf8',
  },
}));

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(),
  shareAsync: jest.fn(),
}));

// Mock dependencies
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({
    navigate: jest.fn(),
  }),
  useRoute: () => ({
    params: {},
  }),
}));

jest.mock('../../hooks/useNetworkStatus', () => ({
  useNetworkStatus: () => ({ isOffline: false }),
}));

jest.mock('../../api/authApi', () => ({
  checkSession: jest.fn().mockResolvedValue({
    user: { id: 'test-user-id', email: 'test@example.com' },
    error: null,
  }),
}));

jest.mock('../../api/assessmentApi', () => ({
  getAssessmentsByTeacher: jest.fn().mockResolvedValue({
    assessments: [],
    error: null,
  }),
  getDeletedAssessments: jest.fn().mockResolvedValue({
    assessments: [],
    error: null,
  }),
  softDeleteAssessment: jest.fn(),
  restoreAssessment: jest.fn(),
  permanentlyDeleteAssessment: jest.fn(),
}));

describe('RecordsScreen - Sort Functionality', () => {
  it('should render without crashing', async () => {
    const { findByText } = render(<RecordsScreen />);
    // The component should render with loading state initially
    const loadingText = await findByText(/Loading records/i);
    expect(loadingText).toBeTruthy();
  });

  it('should have sort button with visual indicator', async () => {
    const { findByText } = render(<RecordsScreen />);
    // Wait for loading to complete and check for sort button
    const sortButton = await findByText(/Sort:/i);
    expect(sortButton).toBeTruthy();
  });
});

describe('RecordsScreen - Action Buttons', () => {
  beforeEach(() => {
    // Mock assessments data with records
    const mockAssessments = [
      {
        id: 'assessment-1',
        student_id: 'student-1',
        story_id: 'story-1',
        language: 'English',
        accuracy: 95.5,
        wpm: 120,
        word_analysis: {},
        is_deleted: false,
        created_at: '2024-01-01T00:00:00Z',
        students: {
          first_name: 'John',
          last_name: 'Doe',
          grade_level: 'Grade 3',
          section: 'A',
          age: 8,
        },
        stories: {
          title: 'Test Story',
        },
      },
    ];

    const { getAssessmentsByTeacher } = require('../../api/assessmentApi');
    getAssessmentsByTeacher.mockResolvedValue({
      assessments: mockAssessments,
      error: null,
    });
  });

  it('should display View, Edit, and Delete buttons for each record', async () => {
    const { findByText } = render(<RecordsScreen />);
    
    // Wait for records to load and check for action buttons
    const viewButton = await findByText(/👁️ View/i);
    const editButton = await findByText(/✏️ Edit/i);
    const deleteButton = await findByText(/🗑️ Delete/i);
    
    expect(viewButton).toBeTruthy();
    expect(editButton).toBeTruthy();
    expect(deleteButton).toBeTruthy();
  });

  it('should not display the old "Move to Trash" button', async () => {
    const { queryByText, findByText } = render(<RecordsScreen />);
    
    // Wait for records to load
    await findByText(/👁️ View/i);
    
    // Check that the old button is not present
    const moveToTrashButton = queryByText(/Move to Trash/i);
    expect(moveToTrashButton).toBeNull();
  });
});
