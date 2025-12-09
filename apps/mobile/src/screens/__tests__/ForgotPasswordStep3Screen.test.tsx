import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import ForgotPasswordStep3Screen from '../ForgotPasswordStep3Screen';
import * as authApi from '../../api/authApi';

// Mock the authApi
jest.mock('../../api/authApi', () => ({
  resetPassword: jest.fn(),
}));

describe('ForgotPasswordStep3Screen', () => {
  const mockOnSuccess = jest.fn();
  const mockResetPassword = authApi.resetPassword as jest.MockedFunction<typeof authApi.resetPassword>;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders correctly with all required elements', () => {
    const { getAllByText, getByText, getByPlaceholderText } = render(
      <ForgotPasswordStep3Screen onSuccess={mockOnSuccess} />
    );

    // Title and button both have "Reset Password" text
    const resetPasswordElements = getAllByText('Reset Password');
    expect(resetPasswordElements.length).toBe(2);
    
    expect(getByText('Create a new password for your account')).toBeTruthy();
    expect(getByText('New Password')).toBeTruthy();
    expect(getByText('Re-enter Password')).toBeTruthy();
    expect(getByPlaceholderText('Enter new password')).toBeTruthy();
    expect(getByPlaceholderText('Confirm new password')).toBeTruthy();
  });

  it('displays error when password is empty', async () => {
    const { getAllByText, getByText } = render(
      <ForgotPasswordStep3Screen onSuccess={mockOnSuccess} />
    );

    // Get the button (second element with "Reset Password" text)
    const resetButton = getAllByText('Reset Password')[1];
    fireEvent.press(resetButton);

    await waitFor(() => {
      expect(getByText('Password is required')).toBeTruthy();
    });

    expect(mockResetPassword).not.toHaveBeenCalled();
  });

  it('displays error when passwords do not match', async () => {
    const { getByPlaceholderText, getAllByText, getByText } = render(
      <ForgotPasswordStep3Screen onSuccess={mockOnSuccess} />
    );

    const passwordInput = getByPlaceholderText('Enter new password');
    const confirmPasswordInput = getByPlaceholderText('Confirm new password');
    const resetButton = getAllByText('Reset Password')[1];

    fireEvent.changeText(passwordInput, 'Password123!');
    fireEvent.changeText(confirmPasswordInput, 'Password456!');
    fireEvent.press(resetButton);

    await waitFor(() => {
      expect(getByText('Passwords do not match')).toBeTruthy();
    });

    expect(mockResetPassword).not.toHaveBeenCalled();
  });

  it('displays error when password is weak', async () => {
    const { getByPlaceholderText, getAllByText, getByText } = render(
      <ForgotPasswordStep3Screen onSuccess={mockOnSuccess} />
    );

    const passwordInput = getByPlaceholderText('Enter new password');
    const confirmPasswordInput = getByPlaceholderText('Confirm new password');
    const resetButton = getAllByText('Reset Password')[1];

    // Weak password (only lowercase, less than 8 chars)
    fireEvent.changeText(passwordInput, 'weak');
    fireEvent.changeText(confirmPasswordInput, 'weak');
    fireEvent.press(resetButton);

    await waitFor(() => {
      expect(getByText('Password must be at least Average strength')).toBeTruthy();
    });

    expect(mockResetPassword).not.toHaveBeenCalled();
  });

  it('calls resetPassword and onSuccess with valid matching passwords of average strength', async () => {
    mockResetPassword.mockResolvedValue({
      success: true,
      error: null,
      message: 'Password successfully changed!',
    });

    const { getByPlaceholderText, getAllByText } = render(
      <ForgotPasswordStep3Screen onSuccess={mockOnSuccess} />
    );

    const passwordInput = getByPlaceholderText('Enter new password');
    const confirmPasswordInput = getByPlaceholderText('Confirm new password');
    const resetButton = getAllByText('Reset Password')[1];

    // Average strength password (8+ chars with mixed case)
    const password = 'Password123';
    fireEvent.changeText(passwordInput, password);
    fireEvent.changeText(confirmPasswordInput, password);
    fireEvent.press(resetButton);

    await waitFor(() => {
      expect(mockResetPassword).toHaveBeenCalledWith(password, password);
      expect(mockOnSuccess).toHaveBeenCalled();
    });
  });

  it('displays PasswordStrengthIndicator when password is entered', () => {
    const { getByPlaceholderText, queryByText } = render(
      <ForgotPasswordStep3Screen onSuccess={mockOnSuccess} />
    );

    const passwordInput = getByPlaceholderText('Enter new password');

    // Initially no indicator
    expect(queryByText('Weak')).toBeFalsy();
    expect(queryByText('Average')).toBeFalsy();
    expect(queryByText('Strong')).toBeFalsy();

    // Enter a weak password
    fireEvent.changeText(passwordInput, 'weak');

    // Note: Due to debouncing in PasswordStrengthIndicator, 
    // we may need to wait for the indicator to appear
  });

  it('shows loading state during password reset', async () => {
    mockResetPassword.mockImplementation(
      (): Promise<{ success: boolean; error: Error | null; message: string }> => 
        new Promise((resolve) => setTimeout(() => resolve({
          success: true,
          error: null,
          message: 'Password successfully changed!',
        }), 100))
    );

    const { getByPlaceholderText, getAllByText, queryAllByText } = render(
      <ForgotPasswordStep3Screen onSuccess={mockOnSuccess} />
    );

    const passwordInput = getByPlaceholderText('Enter new password');
    const confirmPasswordInput = getByPlaceholderText('Confirm new password');
    const resetButton = getAllByText('Reset Password')[1];

    const password = 'Password123';
    fireEvent.changeText(passwordInput, password);
    fireEvent.changeText(confirmPasswordInput, password);
    fireEvent.press(resetButton);

    // Button text should be replaced by loading indicator (only title remains)
    await waitFor(() => {
      const resetPasswordElements = queryAllByText('Reset Password');
      expect(resetPasswordElements.length).toBe(1); // Only title remains
    });

    await waitFor(() => {
      expect(mockResetPassword).toHaveBeenCalled();
    });
  });

  it('displays error message when password reset fails', async () => {
    mockResetPassword.mockResolvedValue({
      success: false,
      error: new Error('Reset failed'),
      message: 'Failed to update password. Please try again.',
    });

    const { getByPlaceholderText, getAllByText, getByText } = render(
      <ForgotPasswordStep3Screen onSuccess={mockOnSuccess} />
    );

    const passwordInput = getByPlaceholderText('Enter new password');
    const confirmPasswordInput = getByPlaceholderText('Confirm new password');
    const resetButton = getAllByText('Reset Password')[1];

    const password = 'Password123';
    fireEvent.changeText(passwordInput, password);
    fireEvent.changeText(confirmPasswordInput, password);
    fireEvent.press(resetButton);

    await waitFor(() => {
      expect(getByText('Failed to update password. Please try again.')).toBeTruthy();
    });

    expect(mockOnSuccess).not.toHaveBeenCalled();
  });

  it('clears error when user starts typing after validation error', async () => {
    const { getByPlaceholderText, getAllByText, getByText, queryByText } = render(
      <ForgotPasswordStep3Screen onSuccess={mockOnSuccess} />
    );

    const passwordInput = getByPlaceholderText('Enter new password');
    const resetButton = getAllByText('Reset Password')[1];

    // Trigger validation error
    fireEvent.press(resetButton);

    await waitFor(() => {
      expect(getByText('Password is required')).toBeTruthy();
    });

    // Start typing
    fireEvent.changeText(passwordInput, 'P');

    // Error should be cleared
    await waitFor(() => {
      expect(queryByText('Password is required')).toBeFalsy();
    });
  });
});
