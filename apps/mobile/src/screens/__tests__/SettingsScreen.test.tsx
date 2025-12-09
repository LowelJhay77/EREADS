import React from 'react';
import { render } from '@testing-library/react-native';
import SettingsScreen from '../SettingsScreen';

// Mock navigation
const mockNavigate = jest.fn();
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({
    navigate: mockNavigate,
  }),
}));

// Mock network status hook
jest.mock('../../hooks/useNetworkStatus', () => ({
  useNetworkStatus: () => ({ isOffline: false }),
}));

// Mock expo-constants
jest.mock('expo-constants', () => ({
  default: {
    expoConfig: {
      version: '1.0.0',
    },
  },
}));

describe('SettingsScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders settings screen with all options', () => {
    const { getByText } = render(<SettingsScreen />);

    expect(getByText('Settings')).toBeTruthy();
    expect(getByText('Profile')).toBeTruthy();
    expect(getByText('Preferences')).toBeTruthy();
    expect(getByText('Manage Stories')).toBeTruthy();
    expect(getByText('Analytics')).toBeTruthy();
    expect(getByText('Change Passcode')).toBeTruthy();
  });

  it('displays version information', () => {
    const { getByText } = render(<SettingsScreen />);

    expect(getByText('Version')).toBeTruthy();
    expect(getByText('1.0.0')).toBeTruthy();
  });
});
