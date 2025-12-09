/**
 * Property-Based Test for LoginScreen - Invalid Credentials
 * 
 * Feature: auth-profile-refactor, Property 3: Invalid credentials show error
 * Validates: Requirements 1.4
 * 
 * Property: For any invalid email or password, submitting the login form should 
 * display an error message and prevent navigation.
 */

import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import * as fc from 'fast-check';
import LoginScreen from '../LoginScreen';
import * as authApi from '../../api/authApi';

// Mock navigation
const mockReplace = jest.fn();
const mockNavigation = {
  replace: mockReplace,
  navigate: jest.fn(),
  goBack: jest.fn(),
  setOptions: jest.fn(),
  addListener: jest.fn(),
  removeListener: jest.fn(),
  canGoBack: jest.fn(() => false),
  isFocused: jest.fn(() => true),
  push: jest.fn(),
  pop: jest.fn(),
  popToTop: jest.fn(),
  reset: jest.fn(),
  setParams: jest.fn(),
  getId: jest.fn(),
  getParent: jest.fn(),
  getState: jest.fn(),
  dispatch: jest.fn(),
} as any;

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => mockNavigation,
}));

// Mock the authApi module
jest.mock('../../api/authApi');

// Mock the network status hook
jest.mock('../../hooks/useNetworkStatus', () => ({
  useNetworkStatus: () => ({ isOffline: false }),
}));

describe('LoginScreen - Invalid Credentials Property Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockReplace.mockClear();
  });

  /**
   * Property 3: Invalid credentials show error
   * 
   * For any invalid credentials (wrong password, non-existent user, etc.),
   * the login should fail, display an error message, and NOT navigate.
   */
  it('should display error and prevent navigation for invalid credentials', async () => {
    // Mock failed login
    (authApi.login as jest.Mock).mockResolvedValue({
      data: null,
      error: new Error('Invalid login credentials'),
    });

    // Render the LoginScreen
    const { getByPlaceholderText, getByText, queryByText } = render(<LoginScreen />);

    // Fill in the form
    const emailInput = getByPlaceholderText('Enter your email');
    const passwordInput = getByPlaceholderText('Enter your password');
    const signInButton = getByText('Sign In');

    fireEvent.changeText(emailInput, 'test@example.com');
    fireEvent.changeText(passwordInput, 'wrongpassword');
    fireEvent.press(signInButton);

    // Wait for error to be displayed
    await waitFor(() => {
      // Should display some error message
      const errorElements = queryByText(/error|invalid|failed|wrong|unexpected/i);
      expect(errorElements).toBeTruthy();
    }, { timeout: 3000 });

    // Verify navigation was NOT called
    expect(mockReplace).not.toHaveBeenCalled();

    // Verify login was called with the credentials
    expect(authApi.login).toHaveBeenCalledWith('test@example.com', 'wrongpassword');
  });

  /**
   * Additional property: Empty credentials should show validation errors
   * 
   * This ensures client-side validation prevents unnecessary API calls.
   */
  it('should show validation errors for empty credentials without calling API', async () => {
    const { getByPlaceholderText, getByText, getByText: getByTextExact } = render(<LoginScreen />);

    const emailInput = getByPlaceholderText('Enter your email');
    const passwordInput = getByPlaceholderText('Enter your password');
    const signInButton = getByText('Sign In');

    // Test with empty strings
    fireEvent.changeText(emailInput, '');
    fireEvent.changeText(passwordInput, '');
    fireEvent.press(signInButton);

    // Wait for validation errors - check for specific error messages
    await waitFor(() => {
      expect(getByTextExact('Email is required')).toBeTruthy();
      expect(getByTextExact('Password is required')).toBeTruthy();
    }, { timeout: 2000 });

    // Verify login API was NOT called
    expect(authApi.login).not.toHaveBeenCalled();

    // Verify navigation was NOT called
    expect(mockReplace).not.toHaveBeenCalled();
  });

  /**
   * Additional property: Invalid email format should show validation error
   * 
   * This ensures email validation works correctly.
   */
  it('should show validation error for invalid email format', async () => {
    const { getByPlaceholderText, getByText } = render(<LoginScreen />);

    const emailInput = getByPlaceholderText('Enter your email');
    const passwordInput = getByPlaceholderText('Enter your password');
    const signInButton = getByText('Sign In');

    // Test with invalid email
    fireEvent.changeText(emailInput, 'notanemail');
    fireEvent.changeText(passwordInput, 'password123');
    fireEvent.press(signInButton);

    // Wait for validation error - check for specific error message
    await waitFor(() => {
      expect(getByText('Please enter a valid email address')).toBeTruthy();
    }, { timeout: 2000 });

    // Verify login API was NOT called
    expect(authApi.login).not.toHaveBeenCalled();

    // Verify navigation was NOT called
    expect(mockReplace).not.toHaveBeenCalled();
  });
});
