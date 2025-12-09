import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import ForgotPasswordWizard from '../ForgotPasswordWizard';
import * as authApi from '../../api/authApi';

// Mock navigation
const mockNavigate = jest.fn();
const mockGoBack = jest.fn();
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({
    navigate: mockNavigate,
    goBack: mockGoBack,
  }),
}));

// Mock auth API
jest.mock('../../api/authApi');

describe('ForgotPasswordWizard', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should render step 1 initially', () => {
    const { getByText } = render(<ForgotPasswordWizard />);
    
    expect(getByText('Reset Password')).toBeTruthy();
    expect(getByText('Enter your email address to receive a verification code')).toBeTruthy();
  });

  it('should display step indicator with 4 steps', () => {
    const { getByText } = render(<ForgotPasswordWizard />);
    
    expect(getByText('Email')).toBeTruthy();
    expect(getByText('Verify')).toBeTruthy();
    expect(getByText('Reset')).toBeTruthy();
    expect(getByText('Done')).toBeTruthy();
  });

  it('should show back button on step 1', () => {
    const { getByText } = render(<ForgotPasswordWizard />);
    
    expect(getByText('← Back')).toBeTruthy();
  });

  it('should navigate back to login when back pressed on step 1', () => {
    const { getByText } = render(<ForgotPasswordWizard />);
    
    const backButton = getByText('← Back');
    fireEvent.press(backButton);
    
    expect(mockGoBack).toHaveBeenCalled();
  });

  it('should progress to step 2 after successful OTP send', async () => {
    (authApi.sendPasswordResetOTP as jest.Mock).mockResolvedValue({
      success: true,
      error: null,
      message: 'If the email exists, an OTP has been sent',
    });

    const { getByText, getByPlaceholderText } = render(<ForgotPasswordWizard />);
    
    // Enter email
    const emailInput = getByPlaceholderText('Enter your email');
    fireEvent.changeText(emailInput, 'test@example.com');
    
    // Click send OTP
    const sendButton = getByText('Send OTP');
    fireEvent.press(sendButton);
    
    // Wait for step 2 to appear
    await waitFor(() => {
      expect(getByText('Verify Code')).toBeTruthy();
    });
  });

  it('should progress to step 3 after successful OTP verification', async () => {
    (authApi.sendPasswordResetOTP as jest.Mock).mockResolvedValue({
      success: true,
      error: null,
      message: 'If the email exists, an OTP has been sent',
    });
    (authApi.verifyPasswordResetOTP as jest.Mock).mockResolvedValue({
      success: true,
      error: null,
      message: 'Code verified successfully',
    });

    const { getByText, getByPlaceholderText, getAllByText } = render(<ForgotPasswordWizard />);
    
    // Step 1: Send OTP
    const emailInput = getByPlaceholderText('Enter your email');
    fireEvent.changeText(emailInput, 'test@example.com');
    fireEvent.press(getByText('Send OTP'));
    
    // Wait for step 2
    await waitFor(() => {
      expect(getByText('Verify Code')).toBeTruthy();
    });
    
    // Step 2: Verify OTP
    const otpInput = getByPlaceholderText('000000');
    fireEvent.changeText(otpInput, '123456');
    // Get the button (not the step label)
    const verifyButtons = getAllByText('Verify');
    fireEvent.press(verifyButtons[verifyButtons.length - 1]);
    
    // Wait for step 3
    await waitFor(() => {
      expect(getByText('Create a new password for your account')).toBeTruthy();
    });
  });

  it('should allow backward navigation from step 2 to step 1', async () => {
    (authApi.sendPasswordResetOTP as jest.Mock).mockResolvedValue({
      success: true,
      error: null,
      message: 'If the email exists, an OTP has been sent',
    });

    const { getByText, getByPlaceholderText } = render(<ForgotPasswordWizard />);
    
    // Progress to step 2
    const emailInput = getByPlaceholderText('Enter your email');
    fireEvent.changeText(emailInput, 'test@example.com');
    fireEvent.press(getByText('Send OTP'));
    
    await waitFor(() => {
      expect(getByText('Verify Code')).toBeTruthy();
    });
    
    // Go back to step 1
    const backButton = getByText('← Back');
    fireEvent.press(backButton);
    
    await waitFor(() => {
      expect(getByText('Enter your email address to receive a verification code')).toBeTruthy();
    });
  });

  it('should not show back button on step 4', async () => {
    (authApi.sendPasswordResetOTP as jest.Mock).mockResolvedValue({
      success: true,
      error: null,
      message: 'If the email exists, an OTP has been sent',
    });
    (authApi.verifyPasswordResetOTP as jest.Mock).mockResolvedValue({
      success: true,
      error: null,
      message: 'Code verified successfully',
    });
    (authApi.resetPassword as jest.Mock).mockResolvedValue({
      success: true,
      error: null,
      message: 'Password successfully changed!',
    });

    const { getByText, getByPlaceholderText, queryByText, getAllByText } = render(<ForgotPasswordWizard />);
    
    // Progress through all steps
    // Step 1
    fireEvent.changeText(getByPlaceholderText('Enter your email'), 'test@example.com');
    fireEvent.press(getByText('Send OTP'));
    
    // Step 2
    await waitFor(() => {
      expect(getByText('Verify Code')).toBeTruthy();
    });
    fireEvent.changeText(getByPlaceholderText('000000'), '123456');
    const verifyButtons = getAllByText('Verify');
    fireEvent.press(verifyButtons[verifyButtons.length - 1]);
    
    // Step 3
    await waitFor(() => {
      expect(getByText('Create a new password for your account')).toBeTruthy();
    });
    fireEvent.changeText(getByPlaceholderText('Enter new password'), 'NewPassword123!');
    fireEvent.changeText(getByPlaceholderText('Confirm new password'), 'NewPassword123!');
    const resetButtons = getAllByText('Reset Password');
    fireEvent.press(resetButtons[resetButtons.length - 1]);
    
    // Step 4
    await waitFor(() => {
      expect(getByText('Password successfully changed!')).toBeTruthy();
    });
    
    // Back button should not be visible
    expect(queryByText('← Back')).toBeNull();
  });

  it('should navigate to login when "Back to Sign In" pressed on step 4', async () => {
    (authApi.sendPasswordResetOTP as jest.Mock).mockResolvedValue({
      success: true,
      error: null,
      message: 'If the email exists, an OTP has been sent',
    });
    (authApi.verifyPasswordResetOTP as jest.Mock).mockResolvedValue({
      success: true,
      error: null,
      message: 'Code verified successfully',
    });
    (authApi.resetPassword as jest.Mock).mockResolvedValue({
      success: true,
      error: null,
      message: 'Password successfully changed!',
    });

    const { getByText, getByPlaceholderText, getAllByText } = render(<ForgotPasswordWizard />);
    
    // Progress through all steps to step 4
    fireEvent.changeText(getByPlaceholderText('Enter your email'), 'test@example.com');
    fireEvent.press(getByText('Send OTP'));
    
    await waitFor(() => {
      expect(getByText('Verify Code')).toBeTruthy();
    });
    fireEvent.changeText(getByPlaceholderText('000000'), '123456');
    const verifyButtons = getAllByText('Verify');
    fireEvent.press(verifyButtons[verifyButtons.length - 1]);
    
    await waitFor(() => {
      expect(getByText('Create a new password for your account')).toBeTruthy();
    });
    fireEvent.changeText(getByPlaceholderText('Enter new password'), 'NewPassword123!');
    fireEvent.changeText(getByPlaceholderText('Confirm new password'), 'NewPassword123!');
    const resetButtons = getAllByText('Reset Password');
    fireEvent.press(resetButtons[resetButtons.length - 1]);
    
    await waitFor(() => {
      expect(getByText('Password successfully changed!')).toBeTruthy();
    });
    
    // Click "Back to Sign In"
    fireEvent.press(getByText('Back to Sign In'));
    
    expect(mockNavigate).toHaveBeenCalledWith('Login');
  });
});
