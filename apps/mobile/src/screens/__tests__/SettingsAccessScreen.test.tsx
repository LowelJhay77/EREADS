import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import SettingsAccessScreen from '../SettingsAccessScreen';
import { hasPasscodeSet, validatePasscode } from '../../api/settingsApi';
import { checkSession } from '../../api/authApi';

// Mock dependencies
jest.mock('../../api/settingsApi');
jest.mock('../../api/authApi');
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({
    navigate: jest.fn(),
    replace: jest.fn(),
    goBack: jest.fn(),
  }),
}));

const mockHasPasscodeSet = hasPasscodeSet as jest.MockedFunction<typeof hasPasscodeSet>;
const mockValidatePasscode = validatePasscode as jest.MockedFunction<typeof validatePasscode>;
const mockCheckSession = checkSession as jest.MockedFunction<typeof checkSession>;

describe('SettingsAccessScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  const mockUser = {
    id: 'user-123',
    email: 'teacher@example.com',
    role: 'teacher',
    full_name: 'Test Teacher',
    school_name: 'Test School',
  };

  describe('Passcode existence check', () => {
    it('should navigate directly to Settings if no passcode is set', async () => {
      const mockNavigate = jest.fn();
      const mockReplace = jest.fn();
      
      jest.spyOn(require('@react-navigation/native'), 'useNavigation').mockReturnValue({
        navigate: mockNavigate,
        replace: mockReplace,
        goBack: jest.fn(),
      });

      mockCheckSession.mockResolvedValue({ user: mockUser, error: null });
      mockHasPasscodeSet.mockResolvedValue({ hasPasscode: false, error: null });

      render(<SettingsAccessScreen />);

      await waitFor(() => {
        expect(mockReplace).toHaveBeenCalledWith('Settings');
      });
    });

    it('should show passcode input if passcode is set', async () => {
      mockCheckSession.mockResolvedValue({ user: mockUser, error: null });
      mockHasPasscodeSet.mockResolvedValue({ hasPasscode: true, error: null });

      const { getByPlaceholderText } = render(<SettingsAccessScreen />);

      await waitFor(() => {
        expect(getByPlaceholderText('Enter Passcode')).toBeTruthy();
      });
    });
  });

  describe('Passcode validation', () => {
    beforeEach(() => {
      mockCheckSession.mockResolvedValue({ user: mockUser, error: null });
      mockHasPasscodeSet.mockResolvedValue({ hasPasscode: true, error: null });
    });

    it('should navigate to Settings on correct passcode', async () => {
      const mockNavigate = jest.fn();
      
      jest.spyOn(require('@react-navigation/native'), 'useNavigation').mockReturnValue({
        navigate: mockNavigate,
        replace: jest.fn(),
        goBack: jest.fn(),
      });

      mockValidatePasscode.mockResolvedValue({
        isValid: true,
        hasPasscode: true,
        error: null,
      });

      const { getByPlaceholderText, getByText } = render(<SettingsAccessScreen />);

      await waitFor(() => {
        expect(getByPlaceholderText('Enter Passcode')).toBeTruthy();
      });

      const input = getByPlaceholderText('Enter Passcode');
      fireEvent.changeText(input, '123456');

      const submitButton = getByText('Unlock Settings');
      fireEvent.press(submitButton);

      await waitFor(() => {
        expect(mockNavigate).toHaveBeenCalledWith('Settings');
      });
    });

    it('should show error on incorrect passcode', async () => {
      mockValidatePasscode.mockResolvedValue({
        isValid: false,
        hasPasscode: true,
        error: null,
      });

      const { getByPlaceholderText, getByText } = render(<SettingsAccessScreen />);

      await waitFor(() => {
        expect(getByPlaceholderText('Enter Passcode')).toBeTruthy();
      });

      const input = getByPlaceholderText('Enter Passcode');
      fireEvent.changeText(input, '000000');

      const submitButton = getByText('Unlock Settings');
      fireEvent.press(submitButton);

      await waitFor(() => {
        expect(Alert.alert).toHaveBeenCalledWith(
          'Access Denied',
          'Incorrect passcode. Please try again.'
        );
      });
    });

    it('should require at least 4 digits', async () => {
      const { getByPlaceholderText, getByText } = render(<SettingsAccessScreen />);

      await waitFor(() => {
        expect(getByPlaceholderText('Enter Passcode')).toBeTruthy();
      });

      const input = getByPlaceholderText('Enter Passcode');
      fireEvent.changeText(input, '123');

      const submitButton = getByText('Unlock Settings');
      fireEvent.press(submitButton);

      await waitFor(() => {
        expect(Alert.alert).toHaveBeenCalledWith(
          'Invalid Passcode',
          'Please enter a valid passcode (at least 4 digits)'
        );
      });
    });
  });

  describe('Passcode input security', () => {
    it('should mask passcode input with secureTextEntry', async () => {
      mockCheckSession.mockResolvedValue({ user: mockUser, error: null });
      mockHasPasscodeSet.mockResolvedValue({ hasPasscode: true, error: null });

      const { getByPlaceholderText } = render(<SettingsAccessScreen />);

      await waitFor(() => {
        const input = getByPlaceholderText('Enter Passcode');
        expect(input.props.secureTextEntry).toBe(true);
      });
    });

    it('should limit passcode to 6 characters', async () => {
      mockCheckSession.mockResolvedValue({ user: mockUser, error: null });
      mockHasPasscodeSet.mockResolvedValue({ hasPasscode: true, error: null });

      const { getByPlaceholderText } = render(<SettingsAccessScreen />);

      await waitFor(() => {
        const input = getByPlaceholderText('Enter Passcode');
        expect(input.props.maxLength).toBe(6);
      });
    });

    it('should use numeric keyboard', async () => {
      mockCheckSession.mockResolvedValue({ user: mockUser, error: null });
      mockHasPasscodeSet.mockResolvedValue({ hasPasscode: true, error: null });

      const { getByPlaceholderText } = render(<SettingsAccessScreen />);

      await waitFor(() => {
        const input = getByPlaceholderText('Enter Passcode');
        expect(input.props.keyboardType).toBe('numeric');
      });
    });
  });

  describe('Navigation flow', () => {
    it('should allow cancel and go back', async () => {
      const mockGoBack = jest.fn();
      
      jest.spyOn(require('@react-navigation/native'), 'useNavigation').mockReturnValue({
        navigate: jest.fn(),
        replace: jest.fn(),
        goBack: mockGoBack,
      });

      mockCheckSession.mockResolvedValue({ user: mockUser, error: null });
      mockHasPasscodeSet.mockResolvedValue({ hasPasscode: true, error: null });

      const { getByText } = render(<SettingsAccessScreen />);

      await waitFor(() => {
        expect(getByText('Cancel')).toBeTruthy();
      });

      const cancelButton = getByText('Cancel');
      fireEvent.press(cancelButton);

      expect(mockGoBack).toHaveBeenCalled();
    });
  });
});
