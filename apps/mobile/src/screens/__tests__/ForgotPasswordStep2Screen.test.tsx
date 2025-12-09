import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import ForgotPasswordStep2Screen from '../ForgotPasswordStep2Screen';

describe('ForgotPasswordStep2Screen', () => {
  const mockEmail = 'test@example.com';
  const mockOnVerifyOTP = jest.fn();
  const mockOnResendOTP = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders correctly with email', () => {
    const { getByText } = render(
      <ForgotPasswordStep2Screen
        email={mockEmail}
        onVerifyOTP={mockOnVerifyOTP}
        onResendOTP={mockOnResendOTP}
      />
    );

    expect(getByText('Verify Code')).toBeTruthy();
    expect(getByText(mockEmail)).toBeTruthy();
  });

  it('allows only numeric input', () => {
    const { getByPlaceholderText } = render(
      <ForgotPasswordStep2Screen
        email={mockEmail}
        onVerifyOTP={mockOnVerifyOTP}
        onResendOTP={mockOnResendOTP}
      />
    );

    const input = getByPlaceholderText('000000');
    
    // Try to enter non-numeric characters
    fireEvent.changeText(input, 'abc123');
    
    // Should only contain numeric characters
    expect(input.props.value).toBe('123');
  });

  it('limits input to 6 digits', () => {
    const { getByPlaceholderText } = render(
      <ForgotPasswordStep2Screen
        email={mockEmail}
        onVerifyOTP={mockOnVerifyOTP}
        onResendOTP={mockOnResendOTP}
      />
    );

    const input = getByPlaceholderText('000000');
    
    // Try to enter more than 6 digits
    fireEvent.changeText(input, '1234567890');
    
    // Should only contain 6 digits
    expect(input.props.value).toBe('123456');
  });

  it('shows error for empty OTP', async () => {
    const { getByText, getByPlaceholderText } = render(
      <ForgotPasswordStep2Screen
        email={mockEmail}
        onVerifyOTP={mockOnVerifyOTP}
        onResendOTP={mockOnResendOTP}
      />
    );

    const verifyButton = getByText('Verify');
    fireEvent.press(verifyButton);

    await waitFor(() => {
      expect(getByText('OTP code is required')).toBeTruthy();
    });

    expect(mockOnVerifyOTP).not.toHaveBeenCalled();
  });

  it('shows error for invalid OTP format', async () => {
    const { getByText, getByPlaceholderText } = render(
      <ForgotPasswordStep2Screen
        email={mockEmail}
        onVerifyOTP={mockOnVerifyOTP}
        onResendOTP={mockOnResendOTP}
      />
    );

    const input = getByPlaceholderText('000000');
    fireEvent.changeText(input, '123');

    const verifyButton = getByText('Verify');
    fireEvent.press(verifyButton);

    await waitFor(() => {
      expect(getByText('Please enter a valid 6-digit code')).toBeTruthy();
    });

    expect(mockOnVerifyOTP).not.toHaveBeenCalled();
  });

  it('calls onVerifyOTP with valid 6-digit code', async () => {
    mockOnVerifyOTP.mockResolvedValue(undefined);

    const { getByText, getByPlaceholderText } = render(
      <ForgotPasswordStep2Screen
        email={mockEmail}
        onVerifyOTP={mockOnVerifyOTP}
        onResendOTP={mockOnResendOTP}
      />
    );

    const input = getByPlaceholderText('000000');
    fireEvent.changeText(input, '123456');

    const verifyButton = getByText('Verify');
    fireEvent.press(verifyButton);

    await waitFor(() => {
      expect(mockOnVerifyOTP).toHaveBeenCalledWith('123456');
    });
  });

  it('shows error when verification fails', async () => {
    mockOnVerifyOTP.mockRejectedValue(new Error('Invalid OTP'));

    const { getByText, getByPlaceholderText } = render(
      <ForgotPasswordStep2Screen
        email={mockEmail}
        onVerifyOTP={mockOnVerifyOTP}
        onResendOTP={mockOnResendOTP}
      />
    );

    const input = getByPlaceholderText('000000');
    fireEvent.changeText(input, '123456');

    const verifyButton = getByText('Verify');
    fireEvent.press(verifyButton);

    await waitFor(() => {
      expect(getByText('Invalid code. Please try again.')).toBeTruthy();
    });
  });

  it('shows loading state during verification', async () => {
    mockOnVerifyOTP.mockImplementation(
      () => new Promise((resolve) => setTimeout(resolve, 100))
    );

    const { getByText, getByPlaceholderText, queryByText } = render(
      <ForgotPasswordStep2Screen
        email={mockEmail}
        onVerifyOTP={mockOnVerifyOTP}
        onResendOTP={mockOnResendOTP}
      />
    );

    const input = getByPlaceholderText('000000');
    fireEvent.changeText(input, '123456');

    const verifyButton = getByText('Verify');
    fireEvent.press(verifyButton);

    // Button text should be replaced with loading indicator
    await waitFor(() => {
      expect(queryByText('Verify')).toBeNull();
    });
  });

  it('calls onResendOTP when resend is pressed', async () => {
    mockOnResendOTP.mockResolvedValue(undefined);

    const { getByText } = render(
      <ForgotPasswordStep2Screen
        email={mockEmail}
        onVerifyOTP={mockOnVerifyOTP}
        onResendOTP={mockOnResendOTP}
      />
    );

    const resendLink = getByText('Resend OTP');
    fireEvent.press(resendLink);

    await waitFor(() => {
      expect(mockOnResendOTP).toHaveBeenCalled();
    });
  });

  it('shows success message after resending OTP', async () => {
    mockOnResendOTP.mockResolvedValue(undefined);

    const { getByText } = render(
      <ForgotPasswordStep2Screen
        email={mockEmail}
        onVerifyOTP={mockOnVerifyOTP}
        onResendOTP={mockOnResendOTP}
      />
    );

    const resendLink = getByText('Resend OTP');
    fireEvent.press(resendLink);

    await waitFor(() => {
      expect(getByText('A new code has been sent to your email')).toBeTruthy();
    });
  });

  it('clears OTP input after successful resend', async () => {
    mockOnResendOTP.mockResolvedValue(undefined);

    const { getByText, getByPlaceholderText } = render(
      <ForgotPasswordStep2Screen
        email={mockEmail}
        onVerifyOTP={mockOnVerifyOTP}
        onResendOTP={mockOnResendOTP}
      />
    );

    const input = getByPlaceholderText('000000');
    fireEvent.changeText(input, '123456');

    const resendLink = getByText('Resend OTP');
    fireEvent.press(resendLink);

    await waitFor(() => {
      expect(input.props.value).toBe('');
    });
  });

  it('shows error when resend fails', async () => {
    mockOnResendOTP.mockRejectedValue(new Error('Network error'));

    const { getByText } = render(
      <ForgotPasswordStep2Screen
        email={mockEmail}
        onVerifyOTP={mockOnVerifyOTP}
        onResendOTP={mockOnResendOTP}
      />
    );

    const resendLink = getByText('Resend OTP');
    fireEvent.press(resendLink);

    await waitFor(() => {
      expect(getByText('Failed to resend code. Please try again.')).toBeTruthy();
    });
  });

  it('clears error when user starts typing', () => {
    const { getByText, getByPlaceholderText, queryByText } = render(
      <ForgotPasswordStep2Screen
        email={mockEmail}
        onVerifyOTP={mockOnVerifyOTP}
        onResendOTP={mockOnResendOTP}
      />
    );

    const verifyButton = getByText('Verify');
    fireEvent.press(verifyButton);

    // Error should appear
    expect(getByText('OTP code is required')).toBeTruthy();

    const input = getByPlaceholderText('000000');
    fireEvent.changeText(input, '1');

    // Error should be cleared
    expect(queryByText('OTP code is required')).toBeNull();
  });
});
