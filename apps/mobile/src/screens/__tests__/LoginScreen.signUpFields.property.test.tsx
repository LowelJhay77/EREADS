/**
 * Property-Based Tests for LoginScreen - Sign Up Field Validation
 * 
 * Feature: auth-profile-refactor
 * Properties 5, 6, 15, 16: First name required, Last name required, 
 * Weak passwords disable button, Average/strong passwords enable button
 * 
 * Validates: Requirements 2.2, 2.3, 5.5, 5.6
 */

import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react-native';
import * as fc from 'fast-check';
import LoginScreen from '../LoginScreen';
import * as authApi from '../../api/authApi';
import { calculatePasswordStrength } from '../../utils/validation';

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

// Mock Alert
jest.mock('react-native/Libraries/Alert/Alert', () => ({
  alert: jest.fn(),
}));

describe('LoginScreen - Sign Up Field Validation Property Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  /**
   * Property 5: First name is required
   * 
   * For any empty or whitespace-only first name, the system should reject 
   * the submission and display a validation error.
   */
  it('should reject empty or whitespace-only first names', () => {
    fc.assert(
      fc.property(
        fc.constantFrom('', '   ', '\t\t', '  \t  '),
        (invalidFirstName) => {
          const { unmount } = render(<LoginScreen />);

          try {
            // Switch to sign-up mode
            const toggleButton = screen.getByText("Don't have an account? Create Account");
            fireEvent.press(toggleButton);

            // Fill in form with invalid first name
            const firstNameInput = screen.getByPlaceholderText('Enter your first name');
            const lastNameInput = screen.getByPlaceholderText('Enter your last name');
            const emailInput = screen.getByPlaceholderText('Enter your email');
            const passwordInput = screen.getByPlaceholderText('Enter your password');
            const confirmPasswordInput = screen.getByPlaceholderText('Confirm your password');
            const passcodeInput = screen.getByPlaceholderText(/4-digit passcode/i);

            fireEvent.changeText(firstNameInput, invalidFirstName);
            fireEvent.changeText(lastNameInput, 'Doe');
            fireEvent.changeText(emailInput, 'test@example.com');
            fireEvent.changeText(passwordInput, 'StrongPass123!');
            fireEvent.changeText(confirmPasswordInput, 'StrongPass123!');
            fireEvent.changeText(passcodeInput, '1234');

            // Attempt to submit
            const submitButton = screen.getByText('Create Account');
            fireEvent.press(submitButton);

            // Should display validation error
            const errorText = screen.queryByText('Name is required');
            expect(errorText).toBeTruthy();

            // Should NOT call the signUp API
            expect(authApi.signUp).not.toHaveBeenCalled();
          } finally {
            unmount();
          }
        }
      ),
      { numRuns: 20 }
    );
  });

  /**
   * Property 6: Last name is required
   * 
   * For any empty or whitespace-only last name, the system should reject 
   * the submission and display a validation error.
   */
  it('should reject empty or whitespace-only last names', () => {
    fc.assert(
      fc.property(
        fc.constantFrom('', '   ', '\t\t', '  \t  '),
        (invalidLastName) => {
          const { unmount } = render(<LoginScreen />);

          try {
            // Switch to sign-up mode
            const toggleButton = screen.getByText("Don't have an account? Create Account");
            fireEvent.press(toggleButton);

            // Fill in form with invalid last name
            const firstNameInput = screen.getByPlaceholderText('Enter your first name');
            const lastNameInput = screen.getByPlaceholderText('Enter your last name');
            const emailInput = screen.getByPlaceholderText('Enter your email');
            const passwordInput = screen.getByPlaceholderText('Enter your password');
            const confirmPasswordInput = screen.getByPlaceholderText('Confirm your password');
            const passcodeInput = screen.getByPlaceholderText(/4-digit passcode/i);

            fireEvent.changeText(firstNameInput, 'John');
            fireEvent.changeText(lastNameInput, invalidLastName);
            fireEvent.changeText(emailInput, 'test@example.com');
            fireEvent.changeText(passwordInput, 'StrongPass123!');
            fireEvent.changeText(confirmPasswordInput, 'StrongPass123!');
            fireEvent.changeText(passcodeInput, '1234');

            // Attempt to submit
            const submitButton = screen.getByText('Create Account');
            fireEvent.press(submitButton);

            // Should display validation error
            const errorText = screen.queryByText('Name is required');
            expect(errorText).toBeTruthy();

            // Should NOT call the signUp API
            expect(authApi.signUp).not.toHaveBeenCalled();
          } finally {
            unmount();
          }
        }
      ),
      { numRuns: 20 }
    );
  });

  /**
   * Property 15: Weak passwords disable button
   * 
   * For any weak password, the Create Account button should be disabled.
   */
  it('should disable Create Account button for weak passwords', () => {
    fc.assert(
      fc.property(
        fc.oneof(
          fc.constant('short'),  // < 8 characters
          fc.constant('onlylowercase'),  // only lowercase
          fc.constant('12345678')  // only numbers
        ),
        (weakPassword) => {
          const { UNSAFE_getAllByType, unmount } = render(<LoginScreen />);
          const TouchableOpacity = require('react-native').TouchableOpacity;

          try {
            // Verify password is actually weak
            expect(calculatePasswordStrength(weakPassword)).toBe('weak');

            // Switch to sign-up mode
            const toggleButton = screen.getByText("Don't have an account? Create Account");
            fireEvent.press(toggleButton);

            // Fill in password
            const passwordInput = screen.getByPlaceholderText('Enter your password');
            fireEvent.changeText(passwordInput, weakPassword);

            // Find the Create Account button (TouchableOpacity)
            const buttons = UNSAFE_getAllByType(TouchableOpacity);
            const createAccountButton = buttons.find(btn => {
              const text = btn.props.children?.props?.children;
              return text === 'Create Account';
            });

            // Button should be disabled
            expect(createAccountButton?.props.disabled).toBe(true);
          } finally {
            unmount();
          }
        }
      ),
      { numRuns: 20 }
    );
  });

  /**
   * Property 16: Average/strong passwords enable button
   * 
   * For any average or strong password, the Create Account button should be enabled.
   */
  it('should enable Create Account button for average or strong passwords', () => {
    fc.assert(
      fc.property(
        fc.oneof(
          fc.constant('Password123'),  // average: mixed case + numbers
          fc.constant('StrongPass123!'),  // strong: mixed case + numbers + special
          fc.constant('MyP@ssw0rd')  // strong
        ),
        (goodPassword) => {
          const { UNSAFE_getAllByType, unmount } = render(<LoginScreen />);
          const TouchableOpacity = require('react-native').TouchableOpacity;

          try {
            // Verify password is not weak
            const strength = calculatePasswordStrength(goodPassword);
            expect(strength === 'average' || strength === 'strong').toBe(true);

            // Switch to sign-up mode
            const toggleButton = screen.getByText("Don't have an account? Create Account");
            fireEvent.press(toggleButton);

            // Fill in password
            const passwordInput = screen.getByPlaceholderText('Enter your password');
            fireEvent.changeText(passwordInput, goodPassword);

            // Find the Create Account button (TouchableOpacity)
            const buttons = UNSAFE_getAllByType(TouchableOpacity);
            const createAccountButton = buttons.find(btn => {
              const text = btn.props.children?.props?.children;
              return text === 'Create Account';
            });

            // Button should be enabled (not disabled)
            expect(createAccountButton?.props.disabled).not.toBe(true);
          } finally {
            unmount();
          }
        }
      ),
      { numRuns: 20 }
    );
  });
});
