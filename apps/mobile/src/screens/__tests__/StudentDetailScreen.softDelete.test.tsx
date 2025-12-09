/**
 * Test for StudentDetailScreen soft delete functionality
 * Validates that student deletion uses soft delete with proper confirmation
 */

import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import StudentDetailScreen from '../StudentDetailScreen';
import { Student } from '../../types/student';

// Mock navigation
const mockNavigation = {
  navigate: jest.fn(),
  goBack: jest.fn(),
  setOptions: jest.fn(),
};

const mockRoute = {
  params: { studentId: 'test-student-id' }
};

// Mock student data
const mockStudent: Student = {
  id: 'test-student-id',
  teacher_id: 'teacher-id',
  first_name: 'John',
  middle_initial: 'A',
  last_name: 'Doe',
  suffix: 'Jr.',
  grade_level: '1',
  section: 'A',
  age: 7,
  sex: 'Male',
  external_id: 'STU1',
  has_completed_assessment: false,
  is_deleted: false,
  created_at: new Date().toISOString()
};

// Mock the API functions
jest.mock('../../api/studentApi', () => ({
  getStudentById: jest.fn(),
  formatStudentName: jest.fn(),
}));

jest.mock('../../api/trashService', () => ({
  softDeleteStudentWithAudit: jest.fn(),
}));

// Mock auth context
jest.mock('../../contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'test-user' },
    session: { access_token: 'test-token' }
  })
}));

// Mock error analysis
jest.mock('../../utils/networkHelpers', () => ({
  analyzeError: jest.fn(() => ({ userMessage: 'Test error' }))
}));

// Mock Alert
jest.spyOn(Alert, 'alert');

describe('StudentDetailScreen Soft Delete', () => {
  const mockGetStudentById = require('../../api/studentApi').getStudentById;
  const mockFormatStudentName = require('../../api/studentApi').formatStudentName;
  const mockSoftDeleteStudentWithAudit = require('../../api/trashService').softDeleteStudentWithAudit;

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Setup default mocks
    mockGetStudentById.mockResolvedValue({ 
      student: mockStudent, 
      error: null 
    });
    
    mockFormatStudentName.mockReturnValue('John A. Doe, Jr.');
    
    mockSoftDeleteStudentWithAudit.mockResolvedValue({ 
      error: null 
    });
  });

  test('should use soft delete when deleting student', async () => {
    const { getByText } = render(
      <StudentDetailScreen navigation={mockNavigation} route={mockRoute} />
    );

    // Wait for student data to load
    await waitFor(() => {
      expect(getByText('John A. Doe, Jr.')).toBeTruthy();
    });

    // Find and press delete button
    const deleteButton = getByText('🗑️ Delete Student');
    fireEvent.press(deleteButton);

    // Verify confirmation dialog appears
    await waitFor(() => {
      expect(getByText('Move Student to Trash')).toBeTruthy();
    });

    // Confirm deletion
    const confirmButton = getByText('Move to Trash');
    fireEvent.press(confirmButton);

    // Verify soft delete was called
    await waitFor(() => {
      expect(mockSoftDeleteStudentWithAudit).toHaveBeenCalledWith('test-student-id');
    });

    // Verify success alert is shown
    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith(
        'Student Moved to Trash',
        expect.stringContaining('John A. Doe, Jr. has been moved to trash'),
        expect.any(Array)
      );
    });
  });

  test('should handle soft delete errors gracefully', async () => {
    // Mock soft delete to return error
    mockSoftDeleteStudentWithAudit.mockResolvedValue({ 
      error: new Error('Delete failed') 
    });

    const { getByText } = render(
      <StudentDetailScreen navigation={mockNavigation} route={mockRoute} />
    );

    // Wait for student data to load
    await waitFor(() => {
      expect(getByText('John A. Doe, Jr.')).toBeTruthy();
    });

    // Find and press delete button
    const deleteButton = getByText('🗑️ Delete Student');
    fireEvent.press(deleteButton);

    // Confirm deletion
    await waitFor(() => {
      const confirmButton = getByText('Move to Trash');
      fireEvent.press(confirmButton);
    });

    // Verify error alert is shown
    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith('Error', 'Test error');
    });

    // Verify navigation was not called
    expect(mockNavigation.navigate).not.toHaveBeenCalled();
  });

  test('should cancel deletion when cancel is pressed', async () => {
    const { getByText } = render(
      <StudentDetailScreen navigation={mockNavigation} route={mockRoute} />
    );

    // Wait for student data to load
    await waitFor(() => {
      expect(getByText('John A. Doe, Jr.')).toBeTruthy();
    });

    // Find and press delete button
    const deleteButton = getByText('🗑️ Delete Student');
    fireEvent.press(deleteButton);

    // Cancel deletion
    await waitFor(() => {
      const cancelButton = getByText('Cancel');
      fireEvent.press(cancelButton);
    });

    // Verify soft delete was not called
    expect(mockSoftDeleteStudentWithAudit).not.toHaveBeenCalled();

    // Verify no navigation occurred
    expect(mockNavigation.navigate).not.toHaveBeenCalled();
  });
});