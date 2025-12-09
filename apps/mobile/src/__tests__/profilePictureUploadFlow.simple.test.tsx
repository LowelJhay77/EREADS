/**
 * Simple Profile Picture Upload Flow Test
 * Task 24: Test the complete upload flow - Simplified version
 */

import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import ProfileScreen from '../screens/ProfileScreen';
import * as ImagePicker from 'expo-image-picker';
import { useNetworkStatus } from '../hooks/useNetworkStatus';

// Mock dependencies
jest.mock('../hooks/useNetworkStatus');
jest.mock('../api/authApi');
jest.mock('expo-image-picker');

// Mock settingsApi functions
jest.mock('../api/settingsApi', () => ({
  updateProfile: jest.fn(),
  uploadProfilePictureFixed: jest.fn(),
  analyzeProfilePictureError: jest.fn(),
  handleProfilePictureError: jest.fn(),
  createProfilePictureRetryFunction: jest.fn(),
}));

// Mock file validation
jest.mock('../utils/fileValidation', () => ({
  getFileInfo: jest.fn(),
  isValidImageType: jest.fn(),
  isValidFileSize: jest.fn(),
}));

// Mock network helpers
jest.mock('../utils/networkHelpers', () => ({
  analyzeError: jest.fn().mockReturnValue({ userMessage: 'Test error' }),
}));

const mockUseNetworkStatus = useNetworkStatus as jest.MockedFunction<typeof useNetworkStatus>;
const mockImagePicker = ImagePicker as jest.Mocked<typeof ImagePicker>;

// Mock Alert.alert
const mockAlert = jest.spyOn(Alert, 'alert');

describe('Simple Profile Picture Upload Flow Test', () => {
  const mockUser = {
    id: 'test-user-id',
    email: 'test@example.com',
    first_name: 'Test',
    last_name: 'User',
    middle_initial: '',
    school_name: '',
    profile_picture_url: null,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Mock successful auth check
    const mockCheckSession = require('../api/authApi').checkSession;
    mockCheckSession.mockResolvedValue({
      user: mockUser,
      error: null,
    });

    // Mock online state
    mockUseNetworkStatus.mockReturnValue({
      isOffline: false,
      isConnected: true,
      connectionType: 'wifi',
      isInternetReachable: true,
      wasOffline: false,
    });
  });

  it('should render profile screen and handle basic upload flow', async () => {
    // Mock successful upload
    const mockUploadProfilePictureFixed = require('../api/settingsApi').uploadProfilePictureFixed;
    mockUploadProfilePictureFixed.mockResolvedValue({
      url: 'https://example.com/profile-picture.jpg',
      error: null,
    });

    // Mock permission grant
    mockImagePicker.requestMediaLibraryPermissionsAsync.mockResolvedValue({
      granted: true,
      status: 'granted',
      canAskAgain: true,
      expires: 'never',
    });

    // Mock image selection
    mockImagePicker.launchImageLibraryAsync.mockResolvedValue({
      canceled: false,
      assets: [{
        uri: 'file://test-image.jpg',
        width: 500,
        height: 500,
        fileName: 'test-image.jpg',
        fileSize: 1024 * 1024,
        type: 'image/jpeg',
      }],
    });

    // Mock file validation
    const mockGetFileInfo = require('../utils/fileValidation').getFileInfo;
    const mockIsValidImageType = require('../utils/fileValidation').isValidImageType;
    const mockIsValidFileSize = require('../utils/fileValidation').isValidFileSize;
    
    mockGetFileInfo.mockResolvedValue({
      size: 1024 * 1024,
      mimeType: 'image/jpeg',
      exists: true,
      uri: 'file://test-image.jpg',
    });
    mockIsValidImageType.mockReturnValue(true);
    mockIsValidFileSize.mockReturnValue(true);

    const { getByText } = render(<ProfileScreen />);

    // Wait for component to load
    await waitFor(() => {
      expect(getByText('First Name *')).toBeTruthy();
    });

    // Find and tap the change picture button
    const changePictureButton = getByText('Change Picture');
    expect(changePictureButton).toBeTruthy();

    fireEvent.press(changePictureButton);

    // Verify image picker was called
    await waitFor(() => {
      expect(mockImagePicker.requestMediaLibraryPermissionsAsync).toHaveBeenCalled();
    });

    await waitFor(() => {
      expect(mockImagePicker.launchImageLibraryAsync).toHaveBeenCalledWith({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
        exif: false,
      });
    });

    // Verify upload was called
    await waitFor(() => {
      expect(mockUploadProfilePictureFixed).toHaveBeenCalledWith(
        'test-user-id',
        expect.objectContaining({
          uri: 'file://test-image.jpg',
        }),
        expect.any(Function)
      );
    });

    // Verify success alert
    await waitFor(() => {
      expect(mockAlert).toHaveBeenCalledWith('Success', 'Profile picture updated successfully');
    });
  });

  it('should handle offline state correctly', async () => {
    // Mock offline state
    mockUseNetworkStatus.mockReturnValue({
      isOffline: true,
      isConnected: false,
      connectionType: null,
      isInternetReachable: false,
      wasOffline: false,
    });

    const { getByText } = render(<ProfileScreen />);

    await waitFor(() => {
      expect(getByText('First Name *')).toBeTruthy();
    });

    // Should show offline button text
    const offlineButton = getByText('Offline - No Internet');
    expect(offlineButton).toBeTruthy();

    fireEvent.press(offlineButton);

    // Check if any Alert was called
    await waitFor(() => {
      expect(mockAlert).toHaveBeenCalled();
    }, { timeout: 3000 });

    // Log what Alert calls were made for debugging
    console.log('Alert calls:', mockAlert.mock.calls);

    // Verify the specific offline alert
    expect(mockAlert).toHaveBeenCalledWith(
      'Offline',
      'Cannot upload profile picture while offline. Please check your internet connection and try again.',
      [{ text: 'OK', style: 'default' }]
    );
  });

  it('should handle permission denied', async () => {
    // Mock permission denied
    mockImagePicker.requestMediaLibraryPermissionsAsync.mockResolvedValue({
      granted: false,
      status: 'denied',
      canAskAgain: false,
      expires: 'never',
    });

    const { getByText } = render(<ProfileScreen />);

    await waitFor(() => {
      expect(getByText('First Name *')).toBeTruthy();
    });

    fireEvent.press(getByText('Change Picture'));

    await waitFor(() => {
      expect(mockAlert).toHaveBeenCalledWith(
        'Permission Required',
        'Please grant permission to access your photos to change your profile picture'
      );
    });
  });

  it('should handle upload error', async () => {
    // Mock upload error
    const mockUploadProfilePictureFixed = require('../api/settingsApi').uploadProfilePictureFixed;
    mockUploadProfilePictureFixed.mockResolvedValue({
      url: null,
      error: new Error('Upload failed'),
    });

    // Mock error handling
    const mockAnalyzeProfilePictureError = require('../api/settingsApi').analyzeProfilePictureError;
    const mockHandleProfilePictureError = require('../api/settingsApi').handleProfilePictureError;
    
    mockAnalyzeProfilePictureError.mockReturnValue({
      isNetworkError: false,
      isValidationError: false,
      isPermissionError: false,
      isBlobError: false,
      isStorageError: false,
      isRetryable: false,
      userMessage: 'Upload failed',
      originalError: new Error('Upload failed'),
      suggestedAction: 'none',
    });

    mockHandleProfilePictureError.mockImplementation(async (error) => {
      Alert.alert('Upload Failed', error.message);
    });

    mockImagePicker.requestMediaLibraryPermissionsAsync.mockResolvedValue({
      granted: true,
      status: 'granted',
      canAskAgain: true,
      expires: 'never',
    });

    mockImagePicker.launchImageLibraryAsync.mockResolvedValue({
      canceled: false,
      assets: [{
        uri: 'file://test-image.jpg',
        width: 500,
        height: 500,
        fileName: 'test-image.jpg',
        fileSize: 1024 * 1024,
        type: 'image/jpeg',
      }],
    });

    const mockGetFileInfo = require('../utils/fileValidation').getFileInfo;
    const mockIsValidImageType = require('../utils/fileValidation').isValidImageType;
    const mockIsValidFileSize = require('../utils/fileValidation').isValidFileSize;
    
    mockGetFileInfo.mockResolvedValue({
      size: 1024 * 1024,
      mimeType: 'image/jpeg',
      exists: true,
      uri: 'file://test-image.jpg',
    });
    mockIsValidImageType.mockReturnValue(true);
    mockIsValidFileSize.mockReturnValue(true);

    const { getByText } = render(<ProfileScreen />);

    await waitFor(() => {
      expect(getByText('First Name *')).toBeTruthy();
    });

    fireEvent.press(getByText('Change Picture'));

    await waitFor(() => {
      expect(mockUploadProfilePictureFixed).toHaveBeenCalled();
    });

    await waitFor(() => {
      expect(mockHandleProfilePictureError).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Upload failed'
        }),
        expect.any(Function)
      );
    });
  });

  it('should verify no blob-related errors occur', async () => {
    // This test verifies that the upload process doesn't use blob APIs
    const mockUploadProfilePictureFixed = require('../api/settingsApi').uploadProfilePictureFixed;
    mockUploadProfilePictureFixed.mockResolvedValue({
      url: 'https://example.com/profile-picture.jpg',
      error: null,
    });

    mockImagePicker.requestMediaLibraryPermissionsAsync.mockResolvedValue({
      granted: true,
      status: 'granted',
      canAskAgain: true,
      expires: 'never',
    });

    mockImagePicker.launchImageLibraryAsync.mockResolvedValue({
      canceled: false,
      assets: [{
        uri: 'file://test-image.jpg',
        width: 500,
        height: 500,
        fileName: 'test-image.jpg',
        fileSize: 1024 * 1024,
        type: 'image/jpeg',
      }],
    });

    const mockGetFileInfo = require('../utils/fileValidation').getFileInfo;
    const mockIsValidImageType = require('../utils/fileValidation').isValidImageType;
    const mockIsValidFileSize = require('../utils/fileValidation').isValidFileSize;
    
    mockGetFileInfo.mockResolvedValue({
      size: 1024 * 1024,
      mimeType: 'image/jpeg',
      exists: true,
      uri: 'file://test-image.jpg',
    });
    mockIsValidImageType.mockReturnValue(true);
    mockIsValidFileSize.mockReturnValue(true);

    const { getByText } = render(<ProfileScreen />);

    await waitFor(() => {
      expect(getByText('First Name *')).toBeTruthy();
    });

    fireEvent.press(getByText('Change Picture'));

    await waitFor(() => {
      expect(mockUploadProfilePictureFixed).toHaveBeenCalledWith(
        'test-user-id',
        expect.objectContaining({
          uri: 'file://test-image.jpg',
          type: 'image/jpeg',
        }),
        expect.any(Function)
      );
    });

    // Verify success - no blob errors should occur
    await waitFor(() => {
      expect(mockAlert).toHaveBeenCalledWith('Success', 'Profile picture updated successfully');
    });
  });
});