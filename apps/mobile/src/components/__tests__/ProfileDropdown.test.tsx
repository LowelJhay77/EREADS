/**
 * Unit tests for ProfileDropdown component
 * Tests logout functionality and session clearing
 */

import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import ProfileDropdown from '../ProfileDropdown';
import * as authApi from '../../api/authApi';

// Mock the authApi module
jest.mock('../../api/authApi');

describe('ProfileDropdown - Logout Functionality', () => {
  const mockOnLogout = jest.fn();
  const defaultProps = {
    userName: 'John Doe',
    userEmail: 'john@example.com',
    userRole: 'teacher',
    onLogout: mockOnLogout,
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should call logout API when sign out is pressed', async () => {
    (authApi.logout as jest.Mock).mockResolvedValue({ error: null });

    const { getByText } = render(<ProfileDropdown {...defaultProps} />);

    // Open the dropdown
    const avatar = getByText('J');
    fireEvent.press(avatar);

    // Wait for dropdown to appear and press sign out
    await waitFor(() => {
      const signOutButton = getByText('Sign Out');
      expect(signOutButton).toBeTruthy();
      fireEvent.press(signOutButton);
    });

    // Verify logout was called
    await waitFor(() => {
      expect(authApi.logout).toHaveBeenCalledTimes(1);
    });
  });

  it('should call onLogout callback after successful logout', async () => {
    (authApi.logout as jest.Mock).mockResolvedValue({ error: null });

    const { getByText } = render(<ProfileDropdown {...defaultProps} />);

    // Open dropdown and sign out
    fireEvent.press(getByText('J'));
    
    await waitFor(() => {
      fireEvent.press(getByText('Sign Out'));
    });

    // Verify onLogout callback was called
    await waitFor(() => {
      expect(mockOnLogout).toHaveBeenCalledTimes(1);
    });
  });

  it('should handle logout errors gracefully', async () => {
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
    (authApi.logout as jest.Mock).mockRejectedValue(new Error('Network error'));

    const { getByText } = render(<ProfileDropdown {...defaultProps} />);

    // Open dropdown and sign out
    fireEvent.press(getByText('J'));
    
    await waitFor(() => {
      fireEvent.press(getByText('Sign Out'));
    });

    // Verify error was logged
    await waitFor(() => {
      expect(consoleErrorSpy).toHaveBeenCalled();
    });

    consoleErrorSpy.mockRestore();
  });

  it('should display user information correctly', () => {
    const { getByText } = render(<ProfileDropdown {...defaultProps} />);

    // Open dropdown
    fireEvent.press(getByText('J'));

    // Verify user info is displayed
    expect(getByText('John Doe')).toBeTruthy();
    expect(getByText('john@example.com')).toBeTruthy();
    expect(getByText('TEACHER')).toBeTruthy();
  });
});
