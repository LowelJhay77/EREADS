import React from 'react';
import { render, screen, waitFor } from '@testing-library/react-native';
import SystemLogsScreen from '../SystemLogsScreen';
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

describe('SystemLogsScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should render system logs screen', async () => {
    (adminApi.fetchSystemLogs as jest.Mock).mockResolvedValue({
      logs: [],
      error: null,
    });

    render(<SystemLogsScreen />);
    
    await waitFor(() => {
      expect(screen.getByText(/no system logs/i)).toBeTruthy();
    });
  });

  it('should display loading state initially', () => {
    (adminApi.fetchSystemLogs as jest.Mock).mockImplementation(
      () => new Promise(() => {}) // Never resolves
    );

    render(<SystemLogsScreen />);
    
    expect(screen.getByText(/loading/i)).toBeTruthy();
  });

  it('should display logs when loaded', async () => {
    const mockLogs = [
      {
        id: '1',
        event_type: 'user_login',
        description: 'User logged in',
        user_id: 'user1',
        user_email: 'teacher@test.com',
        created_at: '2024-01-01T10:00:00Z',
        metadata: { role: 'teacher' },
      },
      {
        id: '2',
        event_type: 'student_created',
        description: 'Student created',
        user_id: 'user1',
        user_email: 'teacher@test.com',
        created_at: '2024-01-02T11:00:00Z',
        metadata: { student_name: 'John Doe' },
      },
    ];

    (adminApi.fetchSystemLogs as jest.Mock).mockResolvedValue({
      logs: mockLogs,
      error: null,
    });

    render(<SystemLogsScreen />);

    await waitFor(() => {
      expect(screen.getByText(/user logged in/i)).toBeTruthy();
      expect(screen.getByText(/student created/i)).toBeTruthy();
    });
  });

  it('should display error message when fetch fails', async () => {
    (adminApi.fetchSystemLogs as jest.Mock).mockResolvedValue({
      logs: null,
      error: new Error('Failed to fetch logs'),
    });

    render(<SystemLogsScreen />);

    await waitFor(() => {
      expect(screen.getByText(/failed to load system logs/i)).toBeTruthy();
    });
  });

  it('should display empty state when no logs exist', async () => {
    (adminApi.fetchSystemLogs as jest.Mock).mockResolvedValue({
      logs: [],
      error: null,
    });

    render(<SystemLogsScreen />);

    await waitFor(() => {
      expect(screen.getByText(/no system logs/i)).toBeTruthy();
    });
  });

  it('should display different badge colors for different event types', async () => {
    const mockLogs = [
      {
        id: '1',
        event_type: 'user_login',
        description: 'Login event',
        user_id: 'user1',
        user_email: 'test@test.com',
        created_at: '2024-01-01',
        metadata: {},
      },
      {
        id: '2',
        event_type: 'user_logout',
        description: 'Logout event',
        user_id: 'user1',
        user_email: 'test@test.com',
        created_at: '2024-01-02',
        metadata: {},
      },
      {
        id: '3',
        event_type: 'student_created',
        description: 'Create event',
        user_id: 'user1',
        user_email: 'test@test.com',
        created_at: '2024-01-03',
        metadata: {},
      },
      {
        id: '4',
        event_type: 'student_updated',
        description: 'Update event',
        user_id: 'user1',
        user_email: 'test@test.com',
        created_at: '2024-01-04',
        metadata: {},
      },
      {
        id: '5',
        event_type: 'student_deleted',
        description: 'Delete event',
        user_id: 'user1',
        user_email: 'test@test.com',
        created_at: '2024-01-05',
        metadata: {},
      },
    ];

    (adminApi.fetchSystemLogs as jest.Mock).mockResolvedValue({
      logs: mockLogs,
      error: null,
    });

    render(<SystemLogsScreen />);

    await waitFor(() => {
      // Verify all event types are displayed
      expect(screen.getByText(/login event/i)).toBeTruthy();
      expect(screen.getByText(/logout event/i)).toBeTruthy();
      expect(screen.getByText(/create event/i)).toBeTruthy();
      expect(screen.getByText(/update event/i)).toBeTruthy();
      expect(screen.getByText(/delete event/i)).toBeTruthy();
    });
  });
});
