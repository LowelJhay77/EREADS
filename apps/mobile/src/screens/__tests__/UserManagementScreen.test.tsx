import React from 'react';
import { render, screen, waitFor } from '@testing-library/react-native';
import UserManagementScreen from '../UserManagementScreen';
import * as adminApi from '../../api/adminApi';

// Mock the admin API
jest.mock('../../api/adminApi');

// Mock navigation
const mockNavigate = jest.fn();
const mockGoBack = jest.fn();
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({
    navigate: mockNavigate,
    goBack: mockGoBack,
  }),
}));

describe('UserManagementScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should render user management screen', async () => {
    (adminApi.fetchTeachers as jest.Mock).mockResolvedValue({
      teachers: [],
      error: null,
    });

    render(<UserManagementScreen />);
    
    await waitFor(() => {
      expect(screen.getByText(/no teachers/i)).toBeTruthy();
    });
  });

  it('should display loading state initially', () => {
    (adminApi.fetchTeachers as jest.Mock).mockImplementation(
      () => new Promise(() => {}) // Never resolves
    );

    render(<UserManagementScreen />);
    
    expect(screen.getByText(/loading/i)).toBeTruthy();
  });

  it('should display teachers when loaded', async () => {
    const mockTeachers = [
      {
        id: '1',
        email: 'teacher1@test.com',
        name: 'Teacher One',
        created_at: '2024-01-01',
        is_active: true,
      },
      {
        id: '2',
        email: 'teacher2@test.com',
        name: 'Teacher Two',
        created_at: '2024-01-02',
        is_active: true,
      },
    ];

    (adminApi.fetchTeachers as jest.Mock).mockResolvedValue({
      teachers: mockTeachers,
      error: null,
    });

    render(<UserManagementScreen />);

    await waitFor(() => {
      expect(screen.getByText('Teacher One')).toBeTruthy();
      expect(screen.getByText('Teacher Two')).toBeTruthy();
    });
  });

  it('should display error message when fetch fails', async () => {
    (adminApi.fetchTeachers as jest.Mock).mockResolvedValue({
      teachers: null,
      error: new Error('Failed to fetch teachers'),
    });

    render(<UserManagementScreen />);

    await waitFor(() => {
      expect(screen.getByText(/failed to load teachers/i)).toBeTruthy();
    });
  });

  it('should display empty state when no teachers exist', async () => {
    (adminApi.fetchTeachers as jest.Mock).mockResolvedValue({
      teachers: [],
      error: null,
    });

    render(<UserManagementScreen />);

    await waitFor(() => {
      expect(screen.getByText(/no teachers/i)).toBeTruthy();
    });
  });
});
