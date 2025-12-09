/**
 * Unit Tests for ChangePasscodeScreen
 * 
 * Tests the change passcode functionality including validation,
 * API calls, and user feedback.
 */

import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import ChangePasscodeScreen from '../ChangePasscodeScreen';
import * as authApi from '../../api/authApi';
import * as settingsApi from '../../api/settingsApi';

// Mock the navigation
const mockNavigate = jest.fn();
const mockGoBack = jest.fn();
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({
    navigate: mockNavigate,
    goBack: mockGoBack,
  }),
}));

// Mock the API modules
jest.mock('../../api/authApi');
jest.mock('../../api/settingsApi');

// Mock Alert
jest.spyOn(Alert, 'alert');

describe('ChangePasscodeScreen', () => {
  const mockUser = {
    id: 'user-123',
    email: 'teacher@example.com',
    role: 'teacher' as const,
    name: 'Test Teacher',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    (authApi.checkSession as jest.Mock).mockResolvedValue({
      user: mockUser,
      error: null,
    });
  });

  it('should render all input fields and buttons', () => {
    const { getByPlaceholderText, getAllByText, getByText } = render(<ChangePasscodeScreen />);

    expect(getByPlaceholderText('Enter current passcode')).toBeTruthy();
    expect(getByPlaceholderText('Enter new passcode (min 4 digits)')).toBeTruthy();
    expect(getByPlaceholderText('Re-enter new passcode')).toBeTruthy();
    // "Change Passcode" appears in both title and button
    expect(getAllByText('Change Passcode').length).toBeGreaterThan(0);
    expect(getByText('Cancel')).toBeTruthy();
  });

  it('should show validation error when fields are empty', async () => {
    const { getAllByText } = render(<ChangePasscodeScreen />);

    // Get the button (second occurrence of "Change Passcode")
    const changeButton = getAllByText('Change Passcode')[1];
    fireEvent.press(changeButton);

    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith(
        'Validation Error',
        'Please fill in all fields'
      );
    });
  });

  it('should show validation error when current passcode is too short', async () => {
    const { getByPlaceholderText, getAllByText } = render(<ChangePasscodeScreen />);

    fireEvent.changeText(getByPlaceholderText('Enter current passcode'), '123');
    fireEvent.changeText(getByPlaceholderText('Enter new passcode (min 4 digits)'), '5678');
    fireEvent.changeText(getByPlaceholderText('Re-enter new passcode'), '5678');

    const changeButton = getAllByText('Change Passcode')[1];
    fireEvent.press(changeButton);

    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith(
        'Validation Error',
        'Current passcode must be at least 4 digits'
      );
    });
  });

  it('should show validation error when new passcode is too short', async () => {
    const { getByPlaceholderText, getAllByText } = render(<ChangePasscodeScreen />);

    fireEvent.changeText(getByPlaceholderText('Enter current passcode'), '1234');
    fireEvent.changeText(getByPlaceholderText('Enter new passcode (min 4 digits)'), '567');
    fireEvent.changeText(getByPlaceholderText('Re-enter new passcode'), '567');

    const changeButton = getAllByText('Change Passcode')[1];
    fireEvent.press(changeButton);

    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith(
        'Validation Error',
        'New passcode must be at least 4 digits'
      );
    });
  });

  it('should show validation error when new passcodes do not match', async () => {
    const { getByPlaceholderText, getAllByText } = render(<ChangePasscodeScreen />);

    fireEvent.changeText(getByPlaceholderText('Enter current passcode'), '1234');
    fireEvent.changeText(getByPlaceholderText('Enter new passcode (min 4 digits)'), '5678');
    fireEvent.changeText(getByPlaceholderText('Re-enter new passcode'), '5679');

    const changeButton = getAllByText('Change Passcode')[1];
    fireEvent.press(changeButton);

    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith(
        'Validation Error',
        'New passcodes do not match'
      );
    });
  });

  it('should show validation error when new passcode is same as current', async () => {
    const { getByPlaceholderText, getAllByText } = render(<ChangePasscodeScreen />);

    fireEvent.changeText(getByPlaceholderText('Enter current passcode'), '1234');
    fireEvent.changeText(getByPlaceholderText('Enter new passcode (min 4 digits)'), '1234');
    fireEvent.changeText(getByPlaceholderText('Re-enter new passcode'), '1234');

    const changeButton = getAllByText('Change Passcode')[1];
    fireEvent.press(changeButton);

    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith(
        'Validation Error',
        'New passcode must be different from current passcode'
      );
    });
  });

  it('should show error when current passcode is incorrect', async () => {
    (settingsApi.validatePasscode as jest.Mock).mockResolvedValue({
      isValid: false,
      hasPasscode: true,
      error: null,
    });

    const { getByPlaceholderText, getAllByText } = render(<ChangePasscodeScreen />);

    fireEvent.changeText(getByPlaceholderText('Enter current passcode'), '1234');
    fireEvent.changeText(getByPlaceholderText('Enter new passcode (min 4 digits)'), '5678');
    fireEvent.changeText(getByPlaceholderText('Re-enter new passcode'), '5678');

    const changeButton = getAllByText('Change Passcode')[1];
    fireEvent.press(changeButton);

    await waitFor(() => {
      expect(settingsApi.validatePasscode).toHaveBeenCalledWith(mockUser.id, '1234');
      expect(Alert.alert).toHaveBeenCalledWith(
        'Incorrect Passcode',
        'The current passcode you entered is incorrect'
      );
    });
  });

  it('should successfully change passcode when validation passes', async () => {
    (settingsApi.validatePasscode as jest.Mock).mockResolvedValue({
      isValid: true,
      hasPasscode: true,
      error: null,
    });
    (settingsApi.updatePasscode as jest.Mock).mockResolvedValue({
      error: null,
    });

    const { getByPlaceholderText, getAllByText } = render(<ChangePasscodeScreen />);

    fireEvent.changeText(getByPlaceholderText('Enter current passcode'), '1234');
    fireEvent.changeText(getByPlaceholderText('Enter new passcode (min 4 digits)'), '5678');
    fireEvent.changeText(getByPlaceholderText('Re-enter new passcode'), '5678');

    const changeButton = getAllByText('Change Passcode')[1];
    fireEvent.press(changeButton);

    await waitFor(() => {
      expect(settingsApi.validatePasscode).toHaveBeenCalledWith(mockUser.id, '1234');
      expect(settingsApi.updatePasscode).toHaveBeenCalledWith(mockUser.id, '5678');
      expect(Alert.alert).toHaveBeenCalledWith(
        'Success',
        'Your passcode has been changed successfully',
        expect.any(Array)
      );
    });
  });

  it('should inform user when no passcode is currently set', async () => {
    (settingsApi.validatePasscode as jest.Mock).mockResolvedValue({
      isValid: true,
      hasPasscode: false,
      error: null,
    });
    (settingsApi.updatePasscode as jest.Mock).mockResolvedValue({
      error: null,
    });

    const { getByPlaceholderText, getAllByText } = render(<ChangePasscodeScreen />);

    fireEvent.changeText(getByPlaceholderText('Enter current passcode'), '1234');
    fireEvent.changeText(getByPlaceholderText('Enter new passcode (min 4 digits)'), '5678');
    fireEvent.changeText(getByPlaceholderText('Re-enter new passcode'), '5678');

    const changeButton = getAllByText('Change Passcode')[1];
    fireEvent.press(changeButton);

    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith(
        'No Passcode Set',
        'You do not have a passcode set. The new passcode will be created.'
      );
      expect(settingsApi.updatePasscode).toHaveBeenCalledWith(mockUser.id, '5678');
    });
  });

  it('should navigate back when cancel button is pressed', () => {
    const { getByText } = render(<ChangePasscodeScreen />);

    const cancelButton = getByText('Cancel');
    fireEvent.press(cancelButton);

    expect(mockGoBack).toHaveBeenCalled();
  });

  it('should handle API errors gracefully', async () => {
    const mockError = new Error('Network error');
    (settingsApi.validatePasscode as jest.Mock).mockResolvedValue({
      isValid: false,
      hasPasscode: true,
      error: mockError,
    });

    const { getByPlaceholderText, getAllByText } = render(<ChangePasscodeScreen />);

    fireEvent.changeText(getByPlaceholderText('Enter current passcode'), '1234');
    fireEvent.changeText(getByPlaceholderText('Enter new passcode (min 4 digits)'), '5678');
    fireEvent.changeText(getByPlaceholderText('Re-enter new passcode'), '5678');

    const changeButton = getAllByText('Change Passcode')[1];
    fireEvent.press(changeButton);

    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith('Error', expect.any(String));
    });
  });
});
