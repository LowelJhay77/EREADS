import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import ForgotPasswordStep4Screen from '../ForgotPasswordStep4Screen';

describe('ForgotPasswordStep4Screen', () => {
  const mockOnBackToSignIn = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders correctly with all required elements', () => {
    const { getByText } = render(
      <ForgotPasswordStep4Screen onBackToSignIn={mockOnBackToSignIn} />
    );

    // Verify success message
    expect(getByText('Password successfully changed!')).toBeTruthy();
    expect(getByText('You can now sign in with your new password')).toBeTruthy();
    
    // Verify button
    expect(getByText('Back to Sign In')).toBeTruthy();
    
    // Verify checkmark icon (using text)
    expect(getByText('✓')).toBeTruthy();
  });

  it('calls onBackToSignIn when button is pressed', () => {
    const { getByText } = render(
      <ForgotPasswordStep4Screen onBackToSignIn={mockOnBackToSignIn} />
    );

    const backButton = getByText('Back to Sign In');
    fireEvent.press(backButton);

    expect(mockOnBackToSignIn).toHaveBeenCalledTimes(1);
  });

  it('displays success icon with proper styling', () => {
    const { getByText } = render(
      <ForgotPasswordStep4Screen onBackToSignIn={mockOnBackToSignIn} />
    );

    // Verify checkmark is present
    const checkmark = getByText('✓');
    expect(checkmark).toBeTruthy();
  });
});
