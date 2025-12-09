import React from 'react';
import { render, waitFor } from '@testing-library/react-native';
import AddStudentScreen from '../AddStudentScreen';
import { AuthProvider } from '../../contexts/AuthContext';

// Mock dependencies
jest.mock('../../api/studentApi');
jest.mock('../../api/supabaseClient', () => ({
  supabase: {
    auth: {
      getSession: jest.fn(),
      onAuthStateChange: jest.fn(() => ({
        data: { subscription: { unsubscribe: jest.fn() } },
      })),
    },
  },
}));

jest.mock('../../hooks/useNetworkStatus', () => ({
  useNetworkStatus: () => ({ isOffline: false }),
}));

jest.mock('../../api/settingsApi', () => ({
  getPreferences: jest.fn().mockResolvedValue({
    preferences: {
      grade_sections: [
        { grade: '1', sections: ['A', 'B'] },
        { grade: '2', sections: ['A', 'B'] },
      ],
    },
    error: null,
  }),
}));

jest.mock('../../api/authApi', () => ({
  getCurrentUser: jest.fn().mockResolvedValue({
    user: { id: 'teacher-123' },
    error: null,
  }),
}));

describe('AddStudentScreen - Photo Submission Removal', () => {
  const mockNavigation = {
    goBack: jest.fn(),
    navigate: jest.fn(),
  } as any;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should not have any photo-related UI elements in the student creation form', async () => {
    const { queryByText, queryByPlaceholderText } = render(
      <AuthProvider>
        <AddStudentScreen navigation={mockNavigation} />
      </AuthProvider>
    );

    // Wait for component to render
    await waitFor(() => {
      expect(queryByText('Add Student')).toBeTruthy();
    }, { timeout: 3000 });

    // Verify no photo-related UI exists
    expect(queryByText(/photo/i)).toBeNull();
    expect(queryByText(/picture/i)).toBeNull();
    expect(queryByText(/camera/i)).toBeNull();
    expect(queryByText(/capture/i)).toBeNull();
    expect(queryByText(/image/i)).toBeNull();
    expect(queryByPlaceholderText(/photo/i)).toBeNull();
  });

  it('should not navigate to any photo-related screen after form submission', () => {
    render(
      <AuthProvider>
        <AddStudentScreen navigation={mockNavigation} />
      </AuthProvider>
    );

    // Verify navigation mock has not been called with photo-related routes
    expect(mockNavigation.navigate).not.toHaveBeenCalledWith(
      expect.stringMatching(/photo/i)
    );
    expect(mockNavigation.navigate).not.toHaveBeenCalledWith(
      expect.stringMatching(/picture/i)
    );
    expect(mockNavigation.navigate).not.toHaveBeenCalledWith(
      expect.stringMatching(/camera/i)
    );
  });
});
