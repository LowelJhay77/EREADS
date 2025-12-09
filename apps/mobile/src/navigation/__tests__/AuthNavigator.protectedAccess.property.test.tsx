import React from 'react';
import { render, act } from '@testing-library/react-native';
import * as fc from 'fast-check';
import AuthNavigator from '../AuthNavigator';
import { AuthProvider, useAuth } from '../../contexts/AuthContext';

// Mock the useAuth hook directly
const mockUseAuth = jest.fn();
jest.mock('../../contexts/AuthContext', () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => children,
  useAuth: () => mockUseAuth(),
}));

// Mock navigation components
jest.mock('../AdminStack', () => {
  return function MockAdminStack() {
    const { Text } = require('react-native');
    return <Text testID="admin-stack">AdminStack</Text>;
  };
});

jest.mock('../TeacherStack', () => {
  return function MockTeacherStack() {
    const { Text } = require('react-native');
    return <Text testID="teacher-stack">TeacherStack</Text>;
  };
});

jest.mock('../../screens/LoginScreen', () => {
  return function MockLoginScreen() {
    const { Text } = require('react-native');
    return <Text testID="login-screen">LoginScreen</Text>;
  };
});

jest.mock('../../screens/EmailConfirmationScreen', () => {
  return function MockEmailConfirmationScreen() {
    return null;
  };
});

jest.mock('../../screens/ForgotPasswordWizard', () => {
  return function MockForgotPasswordWizard() {
    return null;
  };
});

// Mock React Navigation
jest.mock('@react-navigation/native', () => ({
  NavigationContainer: ({ children }: { children: React.ReactNode }) => children,
}));

jest.mock('@react-navigation/stack', () => ({
  createStackNavigator: () => ({
    Navigator: ({ children }: { children: React.ReactNode }) => children,
    Screen: ({ component: Component }: { component: React.ComponentType }) => <Component />,
  }),
}));

/**
 * **Feature: session-persistence, Property 29: Authenticated users can access protected screens**
 * **Validates: Requirements 9.2**
 */
describe('AuthNavigator Protected Route Access Property', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should allow authenticated users to access protected screens', () => {
    fc.assert(
      fc.property(
        // Generate authenticated user data
        fc.record({
          id: fc.uuid(),
          email: fc.emailAddress(),
          role: fc.constantFrom('admin', 'teacher'),
        }),
        (userData) => {
          // Mock authenticated auth state
          const mockUser = {
            id: userData.id,
            email: userData.email,
            user_metadata: { role: userData.role },
          };

          const mockSession = {
            user: mockUser,
            access_token: 'mock-token',
            expires_at: Math.floor(Date.now() / 1000) + 3600,
          };

          // Mock useAuth to return authenticated state
          mockUseAuth.mockReturnValue({
            user: mockUser,
            session: mockSession,
            isLoading: false,
            isInitialized: true,
            error: null,
          });

          // Render the component
          const { queryByTestId } = render(<AuthNavigator />);

          // For authenticated users, should see protected screens
          if (userData.role === 'admin') {
            expect(queryByTestId('admin-stack')).toBeTruthy();
            expect(queryByTestId('login-screen')).toBeNull();
          } else {
            expect(queryByTestId('teacher-stack')).toBeTruthy();
            expect(queryByTestId('login-screen')).toBeNull();
          }
        }
      ),
      { numRuns: 10 } // Limit iterations to prevent long test runs
    );
  });
});