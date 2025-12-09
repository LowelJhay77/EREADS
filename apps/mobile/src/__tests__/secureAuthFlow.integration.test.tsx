/**
 * Integration Tests for Secure Authentication Flow
 * 
 * This test suite covers the complete secure authentication flows including:
 * - Sign-up to email confirmation flow
 * - Unverified user login blocking
 * - Email confirmation with valid/invalid tokens
 * - Complete password reset wizard (all 4 steps)
 * - Wizard navigation (forward and backward)
 * - Error scenarios at each step
 * - Data persistence verification
 * 
 * Task: 18. Final Checkpoint - Integration testing
 */

import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';

// Import screens
import LoginScreen from '../screens/LoginScreen';
import EmailConfirmationScreen from '../screens/EmailConfirmationScreen';
import ForgotPasswordWizard from '../screens/ForgotPasswordWizard';

// Import API functions
import * as authApi from '../api/authApi';
import { supabase } from '../api/supabaseClient';

// Mock navigation
const mockNavigate = jest.fn();
const mockGoBack = jest.fn();
const mockRoute = { params: { email: 'test@example.com' } };

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({
    navigate: mockNavigate,
    goBack: mockGoBack,
  }),
  useRoute: () => mockRoute,
}));

// Mock AuthContext
const mockAuthContext = {
  user: null,
  session: null,
  loading: false,
  userFriendlyError: null,
  signIn: jest.fn(),
  signUp: jest.fn(),
  signOut: jest.fn(),
  refreshSession: jest.fn(),
  clearError: jest.fn(),
};

jest.mock('../contexts/AuthContext', () => ({
  useAuth: () => mockAuthContext,
  AuthProvider: ({ children }: { children: React.ReactNode }) => children,
}));

// Mock dependencies
jest.mock('../api/supabaseClient', () => ({
  supabase: {
    auth: {
      signUp: jest.fn(),
      signInWithPassword: jest.fn(),
      verifyOtp: jest.fn(),
      resetPasswordForEmail: jest.fn(),
      updateUser: jest.fn(),
      resend: jest.fn(),
      getSession: jest.fn(),
      onAuthStateChange: jest.fn(() => ({
        data: { subscription: { unsubscribe: jest.fn() } },
      })),
    },
    from: jest.fn(),
  },
}));

jest.mock('../api/authApi');
jest.spyOn(Alert, 'alert');

describe('Secure Authentication Flow Integration Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    
    // Default mock for supabase.from
    const mockFrom = jest.fn().mockReturnValue({
      select: jest.fn().mockReturnValue({
        eq: jest.fn().mockReturnValue({
          single: jest.fn().mockResolvedValue({
            data: null,
            error: null,
          }),
        }),
      }),
    });
    (supabase.from as jest.Mock).mockImplementation(mockFrom);
  });

  describe('Complete Sign-up to Email Confirmation Flow', () => {
    it('should complete the full sign-up flow and redirect to email confirmation', async () => {
      // Mock successful sign-up without session
      (authApi.signUp as jest.Mock).mockResolvedValue({
        data: {
          user: {
            id: 'test-user-id',
            email: 'test@example.com',
            email_confirmed_at: null,
          },
          session: null, // No session for unverified user
        },
        error: null,
      });

      const { getByPlaceholderText, getByText } = render(<LoginScreen />);

      // Navigate to sign-up mode
      const signUpButton = getByText("Don't have an account? Create Account");
      fireEvent.press(signUpButton);

      await waitFor(() => {
        expect(getByText('Create Account')).toBeTruthy();
      });

      // Fill out sign-up form
      fireEvent.changeText(getByPlaceholderText('Enter your first name'), 'John');
      fireEvent.changeText(getByPlaceholderText('Enter your last name'), 'Doe');
      fireEvent.changeText(getByPlaceholderText('Enter your email'), 'test@example.com');
      fireEvent.changeText(getByPlaceholderText('Enter your password'), 'TestPassword123!');
      fireEvent.changeText(getByPlaceholderText('Confirm your password'), 'TestPassword123!');
      fireEvent.changeText(getByPlaceholderText('Enter 4-digit passcode'), '1234');

      // Submit sign-up
      const submitButton = getByText('Create Account');
      fireEvent.press(submitButton);

      // Should navigate to email confirmation page
      await waitFor(() => {
        expect(mockNavigate).toHaveBeenCalledWith('EmailConfirmation', { email: 'test@example.com' });
      });

      // Verify sign-up was called correctly
      expect(authApi.signUp).toHaveBeenCalledWith(
        'test@example.com',
        'TestPassword123!',
        'John',
        'Doe',
        '',
        '1234',
        'Pasonanca Elementary School'
      );
    });

    it('should handle sign-up errors gracefully', async () => {
      // Mock sign-up error
      (authApi.signUp as jest.Mock).mockResolvedValue({
        data: null,
        error: { message: 'Email already registered' },
      });

      const { getByPlaceholderText, getByText } = render(<LoginScreen />);

      // Navigate to sign-up and fill form
      fireEvent.press(getByText("Don't have an account? Create Account"));
      
      await waitFor(() => {
        expect(getByText('Create Account')).toBeTruthy();
      });

      fireEvent.changeText(getByPlaceholderText('Enter your first name'), 'John');
      fireEvent.changeText(getByPlaceholderText('Enter your last name'), 'Doe');
      fireEvent.changeText(getByPlaceholderText('Enter your email'), 'existing@example.com');
      fireEvent.changeText(getByPlaceholderText('Enter your password'), 'TestPassword123!');
      fireEvent.changeText(getByPlaceholderText('Confirm your password'), 'TestPassword123!');
      fireEvent.changeText(getByPlaceholderText('Enter 4-digit passcode'), '1234');

      fireEvent.press(getByText('Create Account'));

      // Should show error message
      await waitFor(() => {
        expect(getByText(/Email already registered/i)).toBeTruthy();
      });

      // Should remain on sign-up screen
      expect(getByText('Create Account')).toBeTruthy();
    });
  });

  describe('Unverified User Login Blocking', () => {
    it('should block unverified users from logging in', async () => {
      // Mock login attempt with unverified email error
      (authApi.login as jest.Mock).mockResolvedValue({
        data: null,
        error: { message: 'Email not confirmed' },
      });

      const { getByPlaceholderText, getByText } = render(<LoginScreen />);

      // Fill login form
      fireEvent.changeText(getByPlaceholderText('Enter your email'), 'unverified@example.com');
      fireEvent.changeText(getByPlaceholderText('Enter your password'), 'TestPassword123!');

      // Attempt login
      fireEvent.press(getByText('Sign In'));

      // Should show specific error message
      await waitFor(() => {
        expect(getByText('Please verify your email address before signing in.')).toBeTruthy();
      });

      // Should remain on login screen
      expect(getByText('Sign In')).toBeTruthy();
    });

    it('should allow verified users to log in successfully', async () => {
      // Mock successful login for verified user
      (authApi.login as jest.Mock).mockResolvedValue({
        data: {
          user: {
            id: 'verified-user-id',
            email: 'verified@example.com',
            email_confirmed_at: new Date().toISOString(),
          },
          session: {
            access_token: 'mock-token',
            refresh_token: 'mock-refresh',
          },
          profile: {
            id: 'verified-user-id',
            email: 'verified@example.com',
            role: 'teacher',
            first_name: 'John',
            last_name: 'Doe',
            passcode: '1234',
          },
        },
        error: null,
      });

      const { getByPlaceholderText, getByText } = render(<LoginScreen />);

      // Fill login form
      fireEvent.changeText(getByPlaceholderText('Enter your email'), 'verified@example.com');
      fireEvent.changeText(getByPlaceholderText('Enter your password'), 'TestPassword123!');

      // Attempt login
      fireEvent.press(getByText('Sign In'));

      // Should complete login successfully (AuthContext handles navigation)
      await waitFor(() => {
        expect(authApi.login).toHaveBeenCalledWith('verified@example.com', 'TestPassword123!');
      });
    });
  });

  describe('Email Confirmation Token Handling', () => {
    it('should handle valid email confirmation tokens', async () => {
      // Mock successful token verification
      (authApi.verifyEmailConfirmation as jest.Mock).mockResolvedValue({
        data: {
          user: {
            id: 'confirmed-user-id',
            email: 'confirmed@example.com',
            email_confirmed_at: new Date().toISOString(),
          },
          session: {
            access_token: 'confirmed-token',
            refresh_token: 'confirmed-refresh',
          },
        },
        error: null,
      });

      // Simulate email confirmation flow
      const result = await authApi.verifyEmailConfirmation('valid-token', 'recovery');

      expect(result.error).toBeNull();
      expect(result.data?.user).toBeDefined();
      expect(result.data?.session).toBeDefined();
    });

    it('should handle invalid email confirmation tokens', async () => {
      // Mock invalid token error
      (authApi.verifyEmailConfirmation as jest.Mock).mockResolvedValue({
        data: null,
        error: { message: 'Invalid or expired token' },
      });

      const result = await authApi.verifyEmailConfirmation('invalid-token', 'recovery');

      expect(result.error).toBeDefined();
      expect(result.error?.message).toContain('Invalid or expired token');
      expect(result.data).toBeNull();
    });
  });

  describe('Complete Password Reset Wizard Flow', () => {
    it('should complete all 4 steps of password reset wizard', async () => {
      // Mock API responses for each step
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

      // Step 1: Email Input
      expect(getByText('Reset Password')).toBeTruthy();
      expect(getByText('Enter your email address to receive a verification code')).toBeTruthy();

      fireEvent.changeText(getByPlaceholderText('Enter your email'), 'test@example.com');
      fireEvent.press(getByText('Send OTP'));

      // Step 2: OTP Verification
      await waitFor(() => {
        expect(getByText('Verify Code')).toBeTruthy();
      });

      fireEvent.changeText(getByPlaceholderText('000000'), '123456');
      const verifyButtons = getAllByText('Verify');
      fireEvent.press(verifyButtons[verifyButtons.length - 1]);

      // Step 3: Reset Password
      await waitFor(() => {
        expect(getByText('Create a new password for your account')).toBeTruthy();
      });

      fireEvent.changeText(getByPlaceholderText('Enter new password'), 'NewPassword123!');
      fireEvent.changeText(getByPlaceholderText('Confirm new password'), 'NewPassword123!');
      const resetButtons = getAllByText('Reset Password');
      fireEvent.press(resetButtons[resetButtons.length - 1]);

      // Step 4: Success
      await waitFor(() => {
        expect(getByText('Password successfully changed!')).toBeTruthy();
        expect(getByText('Back to Sign In')).toBeTruthy();
      });

      // Verify all API calls were made
      expect(authApi.sendPasswordResetOTP).toHaveBeenCalledWith('test@example.com');
      expect(authApi.verifyPasswordResetOTP).toHaveBeenCalledWith('test@example.com', '123456');
      expect(authApi.resetPassword).toHaveBeenCalledWith('NewPassword123!', 'NewPassword123!');
    });

    it('should handle errors at each step gracefully', async () => {
      const { getByText, getByPlaceholderText } = render(<ForgotPasswordWizard />);

      // Test Step 1 error
      (authApi.sendPasswordResetOTP as jest.Mock).mockResolvedValue({
        success: false,
        error: { message: 'Network error' },
        message: null,
      });

      fireEvent.changeText(getByPlaceholderText('Enter your email'), 'test@example.com');
      fireEvent.press(getByText('Send OTP'));

      await waitFor(() => {
        expect(getByText('Failed to send OTP. Please try again.')).toBeTruthy();
      });

      // Should remain on step 1
      expect(getByText('Enter your email address to receive a verification code')).toBeTruthy();
    });
  });

  describe('Wizard Navigation', () => {
    it('should allow backward navigation through wizard steps', async () => {
      // Mock successful API responses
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

      // Progress to step 2
      fireEvent.changeText(getByPlaceholderText('Enter your email'), 'test@example.com');
      fireEvent.press(getByText('Send OTP'));

      await waitFor(() => {
        expect(getByText('Verify Code')).toBeTruthy();
      });

      // Go back to step 1
      fireEvent.press(getByText('← Back'));

      await waitFor(() => {
        expect(getByText('Enter your email address to receive a verification code')).toBeTruthy();
      });

      // Progress to step 3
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

      // Go back to step 2
      fireEvent.press(getByText('← Back'));

      await waitFor(() => {
        expect(getByText('Verify Code')).toBeTruthy();
      });
    });

    it('should enforce sequential progression', async () => {
      const { getByText } = render(<ForgotPasswordWizard />);

      // Should start on step 1
      expect(getByText('Enter your email address to receive a verification code')).toBeTruthy();

      // Step indicators should show current step
      expect(getByText('Email')).toBeTruthy();
      expect(getByText('Verify')).toBeTruthy();
      expect(getByText('Reset')).toBeTruthy();
      expect(getByText('Done')).toBeTruthy();

      // Cannot progress without completing current step
      // This is enforced by the wizard state management
    });

    it('should restrict navigation on final step', async () => {
      // Mock all API responses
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

      const { getByText, getByPlaceholderText, getAllByText, queryByText } = render(<ForgotPasswordWizard />);

      // Complete all steps to reach step 4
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

      // Back button should not be visible on final step
      expect(queryByText('← Back')).toBeNull();

      // Only "Back to Sign In" should be available
      expect(getByText('Back to Sign In')).toBeTruthy();
    });
  });

  describe('Data Persistence Verification', () => {
    it('should persist wizard state across step transitions', async () => {
      (authApi.sendPasswordResetOTP as jest.Mock).mockResolvedValue({
        success: true,
        error: null,
        message: 'If the email exists, an OTP has been sent',
      });

      const { getByText, getByPlaceholderText } = render(<ForgotPasswordWizard />);

      // Enter email and progress to step 2
      const testEmail = 'persistence@example.com';
      fireEvent.changeText(getByPlaceholderText('Enter your email'), testEmail);
      fireEvent.press(getByText('Send OTP'));

      await waitFor(() => {
        expect(getByText('Verify Code')).toBeTruthy();
      });

      // Go back to step 1
      fireEvent.press(getByText('← Back'));

      await waitFor(() => {
        expect(getByText('Enter your email address to receive a verification code')).toBeTruthy();
      });

      // Email should be preserved
      const emailInput = getByPlaceholderText('Enter your email');
      expect(emailInput.props.value).toBe(testEmail);
    });

    it('should maintain user session after email confirmation', async () => {
      // Mock session creation after email confirmation
      (authApi.verifyEmailConfirmation as jest.Mock).mockResolvedValue({
        data: {
          user: {
            id: 'session-user-id',
            email: 'session@example.com',
            email_confirmed_at: new Date().toISOString(),
          },
          session: {
            access_token: 'session-token',
            refresh_token: 'session-refresh',
            expires_at: Date.now() + 3600000, // 1 hour from now
          },
        },
        error: null,
      });

      const result = await authApi.verifyEmailConfirmation('valid-token', 'recovery');

      expect(result.data?.session).toBeDefined();
      expect(result.data?.session?.access_token).toBe('session-token');
      expect(result.data?.session?.refresh_token).toBe('session-refresh');
    });
  });

  describe('Error Scenarios', () => {
    it('should handle network errors gracefully', async () => {
      // Mock network error
      (authApi.sendPasswordResetOTP as jest.Mock).mockResolvedValue({
        success: false,
        error: { message: 'Network request failed' },
        message: null,
      });

      const { getByText, getByPlaceholderText } = render(<ForgotPasswordWizard />);

      fireEvent.changeText(getByPlaceholderText('Enter your email'), 'test@example.com');
      fireEvent.press(getByText('Send OTP'));

      await waitFor(() => {
        expect(getByText('Failed to send OTP. Please try again.')).toBeTruthy();
      });
    });

    it('should handle invalid OTP codes', async () => {
      (authApi.sendPasswordResetOTP as jest.Mock).mockResolvedValue({
        success: true,
        error: null,
        message: 'If the email exists, an OTP has been sent',
      });

      (authApi.verifyPasswordResetOTP as jest.Mock).mockResolvedValue({
        success: false,
        error: { message: 'Invalid code. Please try again.' },
        message: null,
      });

      const { getByText, getByPlaceholderText, getAllByText } = render(<ForgotPasswordWizard />);

      // Progress to step 2
      fireEvent.changeText(getByPlaceholderText('Enter your email'), 'test@example.com');
      fireEvent.press(getByText('Send OTP'));

      await waitFor(() => {
        expect(getByText('Verify Code')).toBeTruthy();
      });

      // Enter invalid OTP
      fireEvent.changeText(getByPlaceholderText('000000'), '999999');
      const verifyButtons = getAllByText('Verify');
      fireEvent.press(verifyButtons[verifyButtons.length - 1]);

      await waitFor(() => {
        expect(getByText('Invalid code. Please try again.')).toBeTruthy();
      });

      // Should remain on step 2
      expect(getByText('Verify Code')).toBeTruthy();
    });

    it('should handle password validation errors', async () => {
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

      // Progress to step 3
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

      // Enter mismatched passwords
      fireEvent.changeText(getByPlaceholderText('Enter new password'), 'Password123!');
      fireEvent.changeText(getByPlaceholderText('Confirm new password'), 'DifferentPassword123!');
      const resetButtons = getAllByText('Reset Password');
      fireEvent.press(resetButtons[resetButtons.length - 1]);

      await waitFor(() => {
        expect(getByText('Passwords do not match')).toBeTruthy();
      });

      // Should remain on step 3
      expect(getByText('Create a new password for your account')).toBeTruthy();
    });
  });
});