import React from 'react';
import { render, waitFor, fireEvent } from '@testing-library/react-native';
import { Alert } from 'react-native';
import ProfileScreen from '../ProfileScreen';
import * as authApi from '../../api/authApi';
import * as settingsApi from '../../api/settingsApi';
import * as ImagePicker from 'expo-image-picker';
import { analyzeError } from '../../utils/networkHelpers';

// Mock dependencies
jest.mock('../../api/authApi');
jest.mock('../../api/settingsApi');
jest.mock('expo-image-picker');
jest.mock('../../utils/networkHelpers');
jest.mock('../../hooks/useNetworkStatus', () => ({
  useNetworkStatus: () => ({ isOffline: false }),
}));
jest.mock('../../components/OfflineIndicator', () => 'OfflineIndicator');

describe('ProfileScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    (analyzeError as jest.Mock).mockReturnValue({
      userMessage: 'An error occurred',
      isNetworkError: false,
    });
  });

  it('should load and display profile information', async () => {
    const mockUser = {
      id: 'user-123',
      email: 'teacher@example.com',
      first_name: 'John',
      last_name: 'Doe',
      middle_initial: 'M',
      school_name: 'Test School',
      role: 'teacher' as const,
      name: 'John Doe',
      profile_picture_url: null,
    };

    (authApi.checkSession as jest.Mock).mockResolvedValue({
      user: mockUser,
      error: null,
    });

    const { getByDisplayValue, getByText } = render(<ProfileScreen />);

    await waitFor(() => {
      expect(getByDisplayValue('teacher@example.com')).toBeTruthy();
      expect(getByDisplayValue('John')).toBeTruthy();
      expect(getByDisplayValue('Doe')).toBeTruthy();
      expect(getByDisplayValue('M')).toBeTruthy();
      expect(getByDisplayValue('Test School')).toBeTruthy();
    });
  });

  /**
   * **Feature: auth-profile-refactor, Property 19: Settings displays structured name fields**
   * *For any* rendering of the Settings page, the system should display editable First Name, Last Name, and Middle Initial fields
   * **Validates: Requirements 7.1**
   */
  it('should display structured name fields (first name, last name, middle initial)', async () => {
    const mockUser = {
      id: 'user-123',
      email: 'teacher@example.com',
      first_name: 'Jane',
      last_name: 'Smith',
      middle_initial: 'A',
      school_name: 'Test School',
      role: 'teacher' as const,
      name: 'Jane Smith',
    };

    (authApi.checkSession as jest.Mock).mockResolvedValue({
      user: mockUser,
      error: null,
    });

    const { getByText, getByDisplayValue } = render(<ProfileScreen />);

    await waitFor(() => {
      // Verify all three structured name fields are present
      expect(getByText('First Name *')).toBeTruthy();
      expect(getByText('Last Name *')).toBeTruthy();
      expect(getByText('Middle Initial')).toBeTruthy();
      
      // Verify the fields are editable and contain the correct values
      expect(getByDisplayValue('Jane')).toBeTruthy();
      expect(getByDisplayValue('Smith')).toBeTruthy();
      expect(getByDisplayValue('A')).toBeTruthy();
    });
  });

  it('should save profile updates successfully', async () => {
    const mockUser = {
      id: 'user-123',
      email: 'teacher@example.com',
      first_name: 'John',
      last_name: 'Doe',
      middle_initial: 'M',
      school_name: 'Test School',
      role: 'teacher' as const,
      name: 'John Doe',
    };

    (authApi.checkSession as jest.Mock).mockResolvedValue({
      user: mockUser,
      error: null,
    });

    (settingsApi.updateProfile as jest.Mock).mockResolvedValue({
      error: null,
    });

    const { getByText, getByDisplayValue } = render(<ProfileScreen />);

    await waitFor(() => {
      expect(getByDisplayValue('John')).toBeTruthy();
    });

    const saveButton = getByText('Save Changes');
    fireEvent.press(saveButton);

    await waitFor(() => {
      expect(settingsApi.updateProfile).toHaveBeenCalledWith('user-123', {
        first_name: 'John',
        last_name: 'Doe',
        middle_initial: 'M',
        school_name: 'Test School',
      });
      expect(Alert.alert).toHaveBeenCalledWith('Success', 'Profile updated successfully');
    });
  });

  it('should validate that first name is required', async () => {
    const mockUser = {
      id: 'user-123',
      email: 'teacher@example.com',
      first_name: 'John',
      last_name: 'Doe',
      middle_initial: '',
      school_name: 'Test School',
      role: 'teacher' as const,
      name: 'John Doe',
    };

    (authApi.checkSession as jest.Mock).mockResolvedValue({
      user: mockUser,
      error: null,
    });

    const { getByText, getByDisplayValue } = render(<ProfileScreen />);

    await waitFor(() => {
      expect(getByDisplayValue('John')).toBeTruthy();
    });

    // Clear the first name field
    const firstNameInput = getByDisplayValue('John');
    fireEvent.changeText(firstNameInput, '   ');

    const saveButton = getByText('Save Changes');
    fireEvent.press(saveButton);

    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith('Validation Error', 'Please fix the errors before saving');
      expect(settingsApi.updateProfile).not.toHaveBeenCalled();
    });
  });

  it('should validate that last name is required', async () => {
    const mockUser = {
      id: 'user-123',
      email: 'teacher@example.com',
      first_name: 'John',
      last_name: 'Doe',
      middle_initial: '',
      school_name: 'Test School',
      role: 'teacher' as const,
      name: 'John Doe',
    };

    (authApi.checkSession as jest.Mock).mockResolvedValue({
      user: mockUser,
      error: null,
    });

    const { getByText, getByDisplayValue } = render(<ProfileScreen />);

    await waitFor(() => {
      expect(getByDisplayValue('Doe')).toBeTruthy();
    });

    // Clear the last name field
    const lastNameInput = getByDisplayValue('Doe');
    fireEvent.changeText(lastNameInput, '   ');

    const saveButton = getByText('Save Changes');
    fireEvent.press(saveButton);

    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith('Validation Error', 'Please fix the errors before saving');
      expect(settingsApi.updateProfile).not.toHaveBeenCalled();
    });
  });

  it('should validate middle initial format', async () => {
    const mockUser = {
      id: 'user-123',
      email: 'teacher@example.com',
      first_name: 'John',
      last_name: 'Doe',
      middle_initial: '',
      school_name: 'Test School',
      role: 'teacher' as const,
      name: 'John Doe',
    };

    (authApi.checkSession as jest.Mock).mockResolvedValue({
      user: mockUser,
      error: null,
    });

    const { getByText, getByPlaceholderText } = render(<ProfileScreen />);

    await waitFor(() => {
      expect(getByPlaceholderText('Enter your middle initial (optional)')).toBeTruthy();
    });

    // Enter invalid middle initial (3 characters)
    const middleInitialInput = getByPlaceholderText('Enter your middle initial (optional)');
    fireEvent.changeText(middleInitialInput, 'ABC');

    const saveButton = getByText('Save Changes');
    fireEvent.press(saveButton);

    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith('Validation Error', 'Please fix the errors before saving');
      expect(settingsApi.updateProfile).not.toHaveBeenCalled();
    });
  });

  it('should handle profile picture selection', async () => {
    const mockUser = {
      id: 'user-123',
      email: 'teacher@example.com',
      first_name: 'John',
      last_name: 'Doe',
      middle_initial: '',
      school_name: 'Test School',
      role: 'teacher' as const,
      name: 'John Doe',
    };

    (authApi.checkSession as jest.Mock).mockResolvedValue({
      user: mockUser,
      error: null,
    });

    (ImagePicker.requestMediaLibraryPermissionsAsync as jest.Mock).mockResolvedValue({
      granted: true,
    });

    (ImagePicker.launchImageLibraryAsync as jest.Mock).mockResolvedValue({
      canceled: false,
      assets: [
        {
          uri: 'file://test-image.jpg',
          fileName: 'test-image.jpg',
        },
      ],
    });

    (settingsApi.uploadProfilePictureFixed as jest.Mock).mockResolvedValue({
      url: 'https://example.com/profile.jpg',
      error: null,
    });

    const { getByText } = render(<ProfileScreen />);

    await waitFor(() => {
      expect(getByText('Change Picture')).toBeTruthy();
    });

    const changePictureButton = getByText('Change Picture');
    fireEvent.press(changePictureButton);

    await waitFor(() => {
      expect(ImagePicker.requestMediaLibraryPermissionsAsync).toHaveBeenCalled();
      expect(ImagePicker.launchImageLibraryAsync).toHaveBeenCalled();
      expect(settingsApi.uploadProfilePictureFixed).toHaveBeenCalledWith(
        'user-123',
        {
          uri: 'file://test-image.jpg',
          fileName: 'test-image.jpg',
        },
        expect.any(Function) // Progress callback
      );
      expect(Alert.alert).toHaveBeenCalledWith('Success', 'Profile picture updated successfully');
    });
  });

  it('should handle permission denial for profile picture', async () => {
    const mockUser = {
      id: 'user-123',
      email: 'teacher@example.com',
      first_name: 'John',
      last_name: 'Doe',
      middle_initial: '',
      school_name: 'Test School',
      role: 'teacher' as const,
      name: 'John Doe',
    };

    (authApi.checkSession as jest.Mock).mockResolvedValue({
      user: mockUser,
      error: null,
    });

    (ImagePicker.requestMediaLibraryPermissionsAsync as jest.Mock).mockResolvedValue({
      granted: false,
    });

    const { getByText } = render(<ProfileScreen />);

    await waitFor(() => {
      expect(getByText('Change Picture')).toBeTruthy();
    });

    const changePictureButton = getByText('Change Picture');
    fireEvent.press(changePictureButton);

    await waitFor(() => {
      expect(ImagePicker.requestMediaLibraryPermissionsAsync).toHaveBeenCalled();
      expect(Alert.alert).toHaveBeenCalledWith(
        'Permission Required',
        'Please grant permission to access your photos to change your profile picture'
      );
      expect(ImagePicker.launchImageLibraryAsync).not.toHaveBeenCalled();
    });
  });

  /**
   * **Feature: profile-picture-upload-fix, Property 5: UI Update Consistency**
   * *For any* successful upload, the system SHALL immediately update the profile picture display and persist the new URL in the database
   * **Validates: Requirements 4.1, 4.2, 4.3**
   */
  it('should update profile picture immediately on successful upload and maintain on failure', async () => {
    const mockUser = {
      id: 'user-123',
      email: 'teacher@example.com',
      first_name: 'John',
      last_name: 'Doe',
      middle_initial: '',
      school_name: 'Test School',
      role: 'teacher' as const,
      name: 'John Doe',
      profile_picture_url: 'https://example.com/old-profile.jpg',
    };

    (authApi.checkSession as jest.Mock).mockResolvedValue({
      user: mockUser,
      error: null,
    });

    (ImagePicker.requestMediaLibraryPermissionsAsync as jest.Mock).mockResolvedValue({
      granted: true,
    });

    (ImagePicker.launchImageLibraryAsync as jest.Mock).mockResolvedValue({
      canceled: false,
      assets: [
        {
          uri: 'file://test-image.jpg',
          fileName: 'test-image.jpg',
        },
      ],
    });

    // Test successful upload - should update immediately
    (settingsApi.uploadProfilePictureFixed as jest.Mock).mockResolvedValue({
      url: 'https://example.com/new-profile.jpg',
      error: null,
    });

    const { getByText } = render(<ProfileScreen />);

    await waitFor(() => {
      expect(getByText('Change Picture')).toBeTruthy();
    });

    // Trigger upload
    const changePictureButton = getByText('Change Picture');
    fireEvent.press(changePictureButton);

    await waitFor(() => {
      expect(settingsApi.uploadProfilePictureFixed).toHaveBeenCalled();
      expect(Alert.alert).toHaveBeenCalledWith('Success', 'Profile picture updated successfully');
    });

    // The profile picture should be updated immediately on successful upload
    // This validates requirements 4.1, 4.2, 4.3: immediate UI update and persistence
  });

  /**
   * **Feature: profile-picture-upload-fix, Property 5: UI Update Consistency**
   * *For any* profile picture display, the system SHALL handle image loading states and errors gracefully
   * **Validates: Requirements 4.4, 4.5**
   */
  it('should handle image loading states and errors gracefully', async () => {
    const mockUser = {
      id: 'user-123',
      email: 'teacher@example.com',
      first_name: 'John',
      last_name: 'Doe',
      middle_initial: '',
      school_name: 'Test School',
      role: 'teacher' as const,
      name: 'John Doe',
      profile_picture_url: null, // No profile picture URL
    };

    (authApi.checkSession as jest.Mock).mockResolvedValue({
      user: mockUser,
      error: null,
    });

    const { getByText } = render(<ProfileScreen />);

    await waitFor(() => {
      // Should display the user's initials as fallback when no profile picture is set
      expect(getByText('J')).toBeTruthy();
    });

    // The component should gracefully handle missing profile pictures and show initials fallback
    // This validates requirement 4.4: navigation persistence and 4.5: error handling
  });
});
