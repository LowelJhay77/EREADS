/**
 * Unit Tests for LoginScreen
 * 
 * Feature: auth-profile-refactor, Property 1: Login screen displays only email and password fields
 * Validates: Requirements 1.1, 1.2
 * 
 * Property: For any rendering of the Login screen in login mode, the screen should 
 * contain only email and password input fields and should not contain profile picture 
 * or name input fields.
 */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react-native';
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

describe('LoginScreen - Login Mode Composition', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  /**
   * Property 1: Login screen displays only email and password fields
   * 
   * Test that in login mode (default), the screen only shows email and password
   * fields and does NOT show name fields or profile picture fields.
   */
  it('should display only email and password fields in login mode', () => {
    render(<LoginScreen />);

    // Should display email field
    expect(screen.getByText('Email')).toBeTruthy();
    expect(screen.getByPlaceholderText('Enter your email')).toBeTruthy();

    // Should display password field
    expect(screen.getByText('Password')).toBeTruthy();
    expect(screen.getByPlaceholderText('Enter your password')).toBeTruthy();

    // Should display Sign In button
    expect(screen.getByText('Sign In')).toBeTruthy();

    // Should NOT display Full Name field (old field)
    expect(screen.queryByText('Full Name')).toBeNull();
    expect(screen.queryByPlaceholderText('Enter your full name')).toBeNull();

    // Should NOT display First Name field (new field)
    expect(screen.queryByText('First Name')).toBeNull();
    expect(screen.queryByPlaceholderText('Enter your first name')).toBeNull();

    // Should NOT display Last Name field (new field)
    expect(screen.queryByText('Last Name')).toBeNull();
    expect(screen.queryByPlaceholderText('Enter your last name')).toBeNull();

    // Should NOT display Middle Initial field (new field)
    expect(screen.queryByText('Middle Initial')).toBeNull();
    expect(screen.queryByPlaceholderText(/middle initial/i)).toBeNull();

    // Should NOT display School Name field
    expect(screen.queryByText(/School Name/i)).toBeNull();

    // Should NOT display Confirm Password field
    expect(screen.queryByText('Confirm Password')).toBeNull();
    expect(screen.queryByPlaceholderText('Confirm your password')).toBeNull();

    // Should NOT display Passcode field
    expect(screen.queryByText('Passcode')).toBeNull();
    expect(screen.queryByPlaceholderText(/passcode/i)).toBeNull();
  });

  it('should have exactly 2 input fields in login mode', () => {
    const { UNSAFE_getAllByType } = render(<LoginScreen />);
    const TextInput = require('react-native').TextInput;
    
    // Get all TextInput components
    const inputs = UNSAFE_getAllByType(TextInput);
    
    // Should have exactly 2 inputs: email and password
    expect(inputs.length).toBe(2);
  });

  it('should display forgot password link in login mode', () => {
    render(<LoginScreen />);

    // Should display forgot password button
    expect(screen.getByText('Forgot Password?')).toBeTruthy();
  });

  it('should display toggle to sign up mode', () => {
    render(<LoginScreen />);

    // Should display toggle button
    expect(screen.getByText("Don't have an account? Create Account")).toBeTruthy();
  });

  it('should not display profile picture upload in login mode', () => {
    const { UNSAFE_queryAllByType } = render(<LoginScreen />);
    const Image = require('react-native').Image;
    
    // Should not have any Image components for profile picture
    const images = UNSAFE_queryAllByType(Image);
    
    // Filter out any logo/header images - profile pictures would be in the form area
    // In login mode, there should be no profile picture upload component
    expect(images.length).toBe(0);
  });
});

/**
 * Unit Tests for LoginScreen - Sign Up Mode Composition
 * 
 * Feature: auth-profile-refactor, Property 4: Sign-up screen displays structured name fields
 * Validates: Requirements 2.1, 4.1
 * 
 * Property: For any rendering of the Create Account screen, the screen should display 
 * First Name, Last Name, Middle Initial, Passcode, and School Name fields.
 */
describe('LoginScreen - Sign Up Mode Composition', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  /**
   * Property 4: Sign-up screen displays structured name fields
   * 
   * Test that in sign-up mode, the screen displays all required structured name fields:
   * - First Name (required)
   * - Last Name (required)
   * - Middle Initial (optional)
   * - Passcode (required)
   * - School Name (hardcoded, read-only)
   * - Email (required)
   * - Password (required)
   * - Confirm Password (required)
   */
  it('should display structured name fields in sign-up mode', () => {
    render(<LoginScreen />);

    // Switch to sign-up mode
    const toggleButton = screen.getByText("Don't have an account? Create Account");
    fireEvent.press(toggleButton);

    // Should display First Name field
    expect(screen.getByText('First Name')).toBeTruthy();
    expect(screen.getByPlaceholderText('Enter your first name')).toBeTruthy();

    // Should display Last Name field
    expect(screen.getByText('Last Name')).toBeTruthy();
    expect(screen.getByPlaceholderText('Enter your last name')).toBeTruthy();

    // Should display Middle Initial field
    expect(screen.getByText(/Middle Initial/i)).toBeTruthy();
    expect(screen.getByPlaceholderText(/middle initial/i)).toBeTruthy();

    // Should display Passcode field
    expect(screen.getByText('Passcode (4 digits)')).toBeTruthy();
    expect(screen.getByPlaceholderText(/4-digit passcode/i)).toBeTruthy();

    // Should display School Name field (hardcoded)
    expect(screen.getByText('School Name')).toBeTruthy();
    expect(screen.getByDisplayValue('Pasonanca Elementary School')).toBeTruthy();

    // Should still display Email field
    expect(screen.getByText('Email')).toBeTruthy();
    expect(screen.getByPlaceholderText('Enter your email')).toBeTruthy();

    // Should still display Password field
    expect(screen.getByText('Password')).toBeTruthy();
    expect(screen.getByPlaceholderText('Enter your password')).toBeTruthy();

    // Should display Confirm Password field
    expect(screen.getByText('Confirm Password')).toBeTruthy();
    expect(screen.getByPlaceholderText('Confirm your password')).toBeTruthy();

    // Should display Create Account button
    expect(screen.getByText('Create Account')).toBeTruthy();
  });

  it('should NOT display old full name field in sign-up mode', () => {
    render(<LoginScreen />);

    // Switch to sign-up mode
    const toggleButton = screen.getByText("Don't have an account? Create Account");
    fireEvent.press(toggleButton);

    // Should NOT display the old Full Name field
    expect(screen.queryByText('Full Name')).toBeNull();
    expect(screen.queryByPlaceholderText('Enter your full name')).toBeNull();
  });

  it('should display school name as read-only in sign-up mode', () => {
    const { UNSAFE_getAllByType } = render(<LoginScreen />);

    // Switch to sign-up mode
    const toggleButton = screen.getByText("Don't have an account? Create Account");
    fireEvent.press(toggleButton);

    // Find the school name input
    const schoolNameInput = screen.getByDisplayValue('Pasonanca Elementary School');
    
    // Should be disabled/read-only
    expect(schoolNameInput.props.editable).toBe(false);
  });

  it('should have all required fields in sign-up mode', () => {
    const { UNSAFE_getAllByType } = render(<LoginScreen />);
    const TextInput = require('react-native').TextInput;

    // Switch to sign-up mode
    const toggleButton = screen.getByText("Don't have an account? Create Account");
    fireEvent.press(toggleButton);

    // Get all TextInput components
    const inputs = UNSAFE_getAllByType(TextInput);

    // Should have 8 inputs in sign-up mode:
    // 1. First Name
    // 2. Last Name
    // 3. Middle Initial
    // 4. Email
    // 5. School Name (read-only)
    // 6. Passcode
    // 7. Password
    // 8. Confirm Password
    expect(inputs.length).toBe(8);
  });

  it('should not display forgot password link in sign-up mode', () => {
    render(<LoginScreen />);

    // Switch to sign-up mode
    const toggleButton = screen.getByText("Don't have an account? Create Account");
    fireEvent.press(toggleButton);

    // Should NOT display forgot password button
    expect(screen.queryByText('Forgot Password?')).toBeNull();
  });

  it('should display toggle back to login mode', () => {
    render(<LoginScreen />);

    // Switch to sign-up mode
    const toggleButton = screen.getByText("Don't have an account? Create Account");
    fireEvent.press(toggleButton);

    // Should display toggle button to go back to login
    expect(screen.getByText('Already have an account? Sign In')).toBeTruthy();
  });

  it('should navigate to ForgotPasswordWizard when forgot password is clicked', () => {
    render(<LoginScreen />);

    // Find and click the forgot password button
    const forgotPasswordButton = screen.getByText('Forgot Password?');
    fireEvent.press(forgotPasswordButton);

    // Should navigate to ForgotPasswordWizard
    expect(mockNavigation.navigate).toHaveBeenCalledWith('ForgotPasswordWizard');
  });
});

/**
 * Unit Tests for LoginScreen - School Name Field
 * 
 * Feature: auth-profile-refactor, Property 8: School name is hardcoded and read-only
 * Validates: Requirements 3.1, 3.2
 * 
 * Property: For any rendering of the Create Account screen, the School Name field 
 * should display "Pasonanca Elementary School" and be disabled/read-only.
 */
describe('LoginScreen - School Name Field', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  /**
   * Property 8: School name is hardcoded and read-only
   * 
   * Test that the school name field:
   * 1. Displays "Pasonanca Elementary School"
   * 2. Is disabled/read-only (editable=false)
   * 3. Cannot be modified by the user
   */
  it('should display hardcoded school name in sign-up mode', () => {
    render(<LoginScreen />);

    // Switch to sign-up mode
    const toggleButton = screen.getByText("Don't have an account? Create Account");
    fireEvent.press(toggleButton);

    // Should display School Name label
    expect(screen.getByText('School Name')).toBeTruthy();

    // Should display hardcoded value
    const schoolNameInput = screen.getByDisplayValue('Pasonanca Elementary School');
    expect(schoolNameInput).toBeTruthy();
  });

  it('should have school name field as read-only', () => {
    render(<LoginScreen />);

    // Switch to sign-up mode
    const toggleButton = screen.getByText("Don't have an account? Create Account");
    fireEvent.press(toggleButton);

    // Find the school name input
    const schoolNameInput = screen.getByDisplayValue('Pasonanca Elementary School');
    
    // Should be disabled/read-only
    expect(schoolNameInput.props.editable).toBe(false);
  });

  it('should not allow user to modify school name', () => {
    render(<LoginScreen />);

    // Switch to sign-up mode
    const toggleButton = screen.getByText("Don't have an account? Create Account");
    fireEvent.press(toggleButton);

    // Find the school name input
    const schoolNameInput = screen.getByDisplayValue('Pasonanca Elementary School');
    
    // Attempt to change the value
    fireEvent.changeText(schoolNameInput, 'Different School');
    
    // Value should remain unchanged because editable=false
    expect(schoolNameInput.props.value).toBe('Pasonanca Elementary School');
  });

  it('should not display school name field in login mode', () => {
    render(<LoginScreen />);

    // In login mode, school name should not be visible
    expect(screen.queryByText('School Name')).toBeNull();
    expect(screen.queryByDisplayValue('Pasonanca Elementary School')).toBeNull();
  });
});
