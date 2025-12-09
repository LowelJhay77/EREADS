import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import TeacherDashboardScreen from '../TeacherDashboardScreen';
import { checkSession } from '../../api/authApi';
import { supabase } from '../../api/supabaseClient';

// Mock dependencies
jest.mock('../../api/authApi');
jest.mock('../../api/supabaseClient', () => ({
  supabase: {
    from: jest.fn(),
  },
}));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useFocusEffect: jest.fn((callback) => callback()),
  CommonActions: {
    reset: jest.fn(),
  },
}));

const mockCheckSession = checkSession as jest.MockedFunction<typeof checkSession>;
const mockFrom = supabase.from as jest.Mock;

describe('TeacherDashboardScreen - Passcode Protection', () => {
  const mockNavigate = jest.fn();
  const mockDispatch = jest.fn();

  const mockNavigation = {
    navigate: mockNavigate,
    dispatch: mockDispatch,
    goBack: jest.fn(),
    setOptions: jest.fn(),
    addListener: jest.fn(() => jest.fn()),
    removeListener: jest.fn(),
    canGoBack: jest.fn(),
    isFocused: jest.fn(),
    push: jest.fn(),
    replace: jest.fn(),
    pop: jest.fn(),
    popToTop: jest.fn(),
    setParams: jest.fn(),
    reset: jest.fn(),
    getParent: jest.fn(),
    getState: jest.fn(),
    getId: jest.fn(),
  };

  const mockUser = {
    id: 'user-123',
    email: 'teacher@example.com',
    role: 'teacher',
    full_name: 'Test Teacher',
    school_name: 'Test School',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Mock checkSession
    mockCheckSession.mockResolvedValue({ user: mockUser, error: null });

    // Mock student count query
    mockFrom.mockReturnValue({
      select: jest.fn().mockReturnValue({
        eq: jest.fn().mockResolvedValue({
          count: 5,
          error: null,
        }),
      }),
    });
  });

  it('should navigate to SettingsAccess when settings button is pressed', async () => {
    const { getByText } = render(
      <TeacherDashboardScreen navigation={mockNavigation as any} />
    );

    // Wait for component to load
    await waitFor(() => {
      expect(getByText('Welcome to E-Read Reading Assessment Dashboard')).toBeTruthy();
    });

    // Find and press the settings button (gear icon)
    const settingsButton = getByText('⚙️');
    fireEvent.press(settingsButton);

    // Verify navigation to SettingsAccess, not Settings directly
    expect(mockNavigate).toHaveBeenCalledWith('SettingsAccess');
    expect(mockNavigate).not.toHaveBeenCalledWith('Settings');
  });

  it('should navigate to SettingsAccess from ProfileDropdown', async () => {
    const { getByText } = render(
      <TeacherDashboardScreen navigation={mockNavigation as any} />
    );

    // Wait for component to load
    await waitFor(() => {
      expect(getByText('Welcome to E-Read Reading Assessment Dashboard')).toBeTruthy();
    });

    // Open profile dropdown by clicking on avatar
    const avatar = getByText('T'); // First letter of "Test Teacher"
    fireEvent.press(avatar);

    // Wait for dropdown to open and find settings option
    await waitFor(() => {
      expect(getByText('⚙️ Settings')).toBeTruthy();
    });

    const settingsOption = getByText('⚙️ Settings');
    fireEvent.press(settingsOption);

    // Verify navigation to SettingsAccess
    expect(mockNavigate).toHaveBeenCalledWith('SettingsAccess');
  });

  it('should not allow direct navigation to Settings screen', async () => {
    const { getByText } = render(
      <TeacherDashboardScreen navigation={mockNavigation as any} />
    );

    // Wait for component to load
    await waitFor(() => {
      expect(getByText('Welcome to E-Read Reading Assessment Dashboard')).toBeTruthy();
    });

    // Press settings button
    const settingsButton = getByText('⚙️');
    fireEvent.press(settingsButton);

    // Verify that Settings is never called directly
    const allCalls = mockNavigate.mock.calls;
    const directSettingsCalls = allCalls.filter(call => call[0] === 'Settings');
    
    expect(directSettingsCalls.length).toBe(0);
    expect(mockNavigate).toHaveBeenCalledWith('SettingsAccess');
  });
});
