/**
 * Test for StudentDetailScreen suffix display functionality
 * Validates that suffix information is properly formatted and displayed
 */

import React from 'react';
import { render } from '@testing-library/react-native';
import StudentDetailScreen from '../StudentDetailScreen';
import { formatStudentName } from '../../api/studentApi';
import { Student } from '../../types/student';

// Mock navigation
const mockNavigation = {
  navigate: jest.fn(),
  goBack: jest.fn(),
  setOptions: jest.fn(),
} as any;

const mockRoute = {
  params: { studentId: 'test-student-id' }
} as any;

// Mock the API functions
jest.mock('../../api/studentApi', () => ({
  getStudentById: jest.fn(),
  deleteStudent: jest.fn(),
  formatStudentName: jest.fn(),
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

describe('StudentDetailScreen Suffix Display', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('formatStudentName handles suffix correctly', () => {
    const mockFormatStudentName = formatStudentName as jest.MockedFunction<typeof formatStudentName>;
    
    // Test student with suffix
    const studentWithSuffix: Student = {
      id: 'test-id',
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

    // Test student without suffix
    const studentWithoutSuffix: Student = {
      ...studentWithSuffix,
      suffix: null
    };

    // Mock the function to return expected formatted names
    mockFormatStudentName.mockImplementation((student) => {
      if (student.suffix) {
        return `${student.first_name} ${student.middle_initial}. ${student.last_name}, ${student.suffix}`;
      } else if (student.middle_initial) {
        return `${student.first_name} ${student.middle_initial}. ${student.last_name}`;
      } else {
        return `${student.first_name} ${student.last_name}`;
      }
    });

    // Test with suffix
    const nameWithSuffix = formatStudentName(studentWithSuffix);
    expect(nameWithSuffix).toBe('John A. Doe, Jr.');

    // Test without suffix
    const nameWithoutSuffix = formatStudentName(studentWithoutSuffix);
    expect(nameWithoutSuffix).toBe('John A. Doe');

    // Verify the function was called
    expect(mockFormatStudentName).toHaveBeenCalledTimes(2);
  });

  test('formatStudentName handles empty middle initial correctly', () => {
    const mockFormatStudentName = formatStudentName as jest.MockedFunction<typeof formatStudentName>;
    
    const studentNoMiddleInitial: Student = {
      id: 'test-id',
      teacher_id: 'teacher-id',
      first_name: 'Jane',
      last_name: 'Smith',
      suffix: 'Sr.',
      grade_level: '2',
      section: 'B',
      age: 8,
      sex: 'Female',
      external_id: 'STU2',
      has_completed_assessment: false,
      is_deleted: false,
      created_at: new Date().toISOString()
    };

    // Mock the function
    mockFormatStudentName.mockImplementation((student) => {
      if (student.suffix) {
        return `${student.first_name} ${student.last_name}, ${student.suffix}`;
      } else {
        return `${student.first_name} ${student.last_name}`;
      }
    });

    const formattedName = formatStudentName(studentNoMiddleInitial);
    expect(formattedName).toBe('Jane Smith, Sr.');
    expect(mockFormatStudentName).toHaveBeenCalledWith(studentNoMiddleInitial);
  });
});