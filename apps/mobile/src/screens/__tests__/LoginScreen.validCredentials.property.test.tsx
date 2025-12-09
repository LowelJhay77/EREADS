/**
 * Property-Based Test for LoginScreen - Valid Credentials
 * 
 * Feature: auth-profile-refactor, Property 2: Valid credentials authenticate successfully
 * Validates: Requirements 1.3
 * 
 * Property: For any valid email and password combination, submitting the login form 
 * should result in successful authentication and navigation to the appropriate dashboard.
 */

import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import * as fc from 'fast-check';
import LoginScreen from '../LoginScreen';
import * as authApi from '../../api/authApi';
import { UserRole } from '../../types/auth';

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

describe('LoginScreen - Valid Credentials Property Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockReplace.mockClear();
  });

  /**
   * Property 2: Valid credentials authenticate successfully
   * 
   * For any valid email and password combination with a valid user profile,
   * the login should succeed and navigate to the role-appropriate dashboard.
   */
  it('should authenticate and navigate to appropriate dashboard for valid credentials', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate valid email addresses
        fc.emailAddress(),
        // Generate valid passwords (8+ characters)
        fc.string({ minLength: 8, maxLength: 50 }),
        // Generate user roles
        fc.constantFrom('admin' as UserRole, 'teacher' as UserRole),
        // Generate user IDs
        fc.uuid(),
        async (email, password, role, userId) => {
          // Mock successful login
          (authApi.login as jest.Mock).mockResolvedValue({
            data: {
              user: {
                id: userId,
                email: email,
              },
              session: {
                access_token: 'mock-token',
              },
            },
            error: null,
          });

          // Mock successful profile fetch
          (authApi.getUserProfile as jest.Mock).mockResolvedValue({
            profile: {
              id: userId,
              email: email,
              role: role,
              name: 'Test User',
              first_name: 'Test',
              last_name: 'User',
              school_name: 'Test School',
            },
            error: null,
          });

          // Render the LoginScreen
          const { getByPlaceholderText, getByText } = render(<LoginScreen />);

          // Fill in the form
          const emailInput = getByPlaceholderText('Enter your email');
          const passwordInput = getByPlaceholderText('Enter your password');
          const signInButton = getByText('Sign In');

          fireEvent.changeText(emailInput, email);
          fireEvent.changeText(passwordInput, password);
          fireEvent.press(signInButton);

          // Wait for navigation to be called
          await waitFor(() => {
            expect(mockReplace).toHaveBeenCalled();
          }, { timeout: 3000 });

          // Verify navigation destination matches user role
          const navigationDestination = mockReplace.mock.calls[0][0];
          
          if (role === 'admin') {
            expect(navigationDestination).toBe('AdminApp');
          } else if (role === 'teacher') {
            expect(navigationDestination).toBe('TeacherApp');
          }

          // Verify login was called with correct credentials
          expect(authApi.login).toHaveBeenCalledWith(email, password);

          // Clear mocks for next iteration
          mockReplace.mockClear();
          jest.clearAllMocks();
        }
      ),
      { numRuns: 10, timeout: 15000 }
    );
  }, 20000);

  /**
   * Additional property: Login should call getUserProfile after successful authentication
   * 
   * This ensures the complete authentication flow is executed.
   */
  it('should fetch user profile after successful login', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        fc.string({ minLength: 8, maxLength: 50 }),
        fc.constantFrom('admin' as UserRole, 'teacher' as UserRole),
        fc.uuid(),
        async (email, password, role, userId) => {
          // Mock successful login
          (authApi.login as jest.Mock).mockResolvedValue({
            data: {
              user: {
                id: userId,
                email: email,
              },
              session: {
                access_token: 'mock-token',
              },
            },
            error: null,
          });

          // Mock successful profile fetch
          (authApi.getUserProfile as jest.Mock).mockResolvedValue({
            profile: {
              id: userId,
              email: email,
              role: role,
              name: 'Test User',
              first_name: 'Test',
              last_name: 'User',
              school_name: 'Test School',
            },
            error: null,
          });

          const { getByPlaceholderText, getByText } = render(<LoginScreen />);

          const emailInput = getByPlaceholderText('Enter your email');
          const passwordInput = getByPlaceholderText('Enter your password');
          const signInButton = getByText('Sign In');

          fireEvent.changeText(emailInput, email);
          fireEvent.changeText(passwordInput, password);
          fireEvent.press(signInButton);

          await waitFor(() => {
            expect(authApi.getUserProfile).toHaveBeenCalledWith(userId);
          }, { timeout: 3000 });

          mockReplace.mockClear();
          jest.clearAllMocks();
        }
      ),
      { numRuns: 10, timeout: 15000 }
    );
  }, 20000);
});
