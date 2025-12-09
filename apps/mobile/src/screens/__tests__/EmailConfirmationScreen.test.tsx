/**
 * Unit Test for EmailConfirmationScreen
 * 
 * Tests the basic functionality of the email confirmation page component.
 */

import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import EmailConfirmationScreen from '../EmailConfirmationScreen';
import { supabase } from '../../api/supabaseClient';

// Mock the navigation
const mockNavigate = jest.fn();
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({
    navigate: mockNavigate,
  }),
  useRoute: () => ({
    params: {
      email: 'test@example.com',
    },
  }),
}));

// Mock supabase client
jest.mock('../../api/supabaseClient', () => ({
  supabase: {
    auth: {
      resend: jest.fn(),
    },
  },
}));

// Mock Alert
jest.spyOn(Alert, 'alert');

describe('EmailConfirmationScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should render the email confirmation page with correct title', () => {
    const { getByText } = render(<EmailConfirmationScreen />);
    
    expect(getByText('Check your Email')).toBeTruthy();
  });

  it('should display the email address passed via navigation params', () => {
    const { getByText } = render(<EmailConfirmationScreen />);
    
    expect(getByText('test@example.com')).toBeTruthy();
  });

  it('should display instructions for email verification', () => {
    const { getByText } = render(<EmailConfirmationScreen />);
    
    expect(getByText(/We've sent a confirmation link to:/i)).toBeTruthy();
    expect(getByText(/Please check your inbox and click the confirmation link/i)).toBeTruthy();
  });

  it('should have a resend email button', () => {
    const { getByText } = render(<EmailConfirmationScreen />);
    
    expect(getByText('Resend Confirmation Email')).toBeTruthy();
  });

  it('should have a back to sign in button', () => {
    const { getByText } = render(<EmailConfirmationScreen />);
    
    expect(getByText('Back to Sign In')).toBeTruthy();
  });

  it('should navigate to login when back to sign in is pressed', () => {
    const { getByText } = render(<EmailConfirmationScreen />);
    
    const backButton = getByText('Back to Sign In');
    fireEvent.press(backButton);
    
    expect(mockNavigate).toHaveBeenCalledWith('Login');
  });

  it('should call resend API when resend button is pressed', async () => {
    (supabase.auth.resend as jest.Mock).mockResolvedValue({ error: null });
    
    const { getByText } = render(<EmailConfirmationScreen />);
    
    const resendButton = getByText('Resend Confirmation Email');
    fireEvent.press(resendButton);
    
    await waitFor(() => {
      expect(supabase.auth.resend).toHaveBeenCalledWith({
        type: 'signup',
        email: 'test@example.com',
      });
    });
  });

  it('should show success alert when resend succeeds', async () => {
    (supabase.auth.resend as jest.Mock).mockResolvedValue({ error: null });
    
    const { getByText } = render(<EmailConfirmationScreen />);
    
    const resendButton = getByText('Resend Confirmation Email');
    fireEvent.press(resendButton);
    
    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith(
        'Success',
        'Confirmation email has been resent. Please check your inbox.'
      );
    });
  });

  it('should show error alert when resend fails', async () => {
    (supabase.auth.resend as jest.Mock).mockResolvedValue({ 
      error: new Error('Failed to resend') 
    });
    
    const { getByText } = render(<EmailConfirmationScreen />);
    
    const resendButton = getByText('Resend Confirmation Email');
    fireEvent.press(resendButton);
    
    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith(
        'Error',
        'Failed to resend confirmation email. Please try again later.'
      );
    });
  });

  it('should match the existing design system styling', () => {
    const { getByText } = render(<EmailConfirmationScreen />);
    
    // Verify key UI elements are present
    expect(getByText('Check your Email')).toBeTruthy();
    expect(getByText('✉️')).toBeTruthy(); // Email icon
    expect(getByText(/check your spam folder/i)).toBeTruthy();
  });
});
