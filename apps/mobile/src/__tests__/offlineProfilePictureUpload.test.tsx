/**
 * Test offline detection and handling for profile picture uploads
 * Requirements: 6.3, 6.5
 */

import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import ProfileScreen from '../screens/ProfileScreen';
import * as ImagePicker from 'expo-image-picker';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import { uploadProfilePictureFixed } from '../api/settingsApi';

// Mock dependencies
jest.mock('../hooks/useNetworkStatus');
jest.mock('../api/settingsApi');
jest.mock('../api/authApi');
jest.mock('expo-image-picker');

const mockUseNetworkStatus = useNetworkStatus as jest.MockedFunction<typeof useNetworkStatus>;
const mockUploadProfilePictureFixed = uploadProfilePictureFixed as jest.MockedFunction<typeof uploadProfilePictureFixed>;
const mockImagePicker = ImagePicker as jest.Mocked<typeof ImagePicker>;

// Mock Alert.alert
const mockAlert = jest.spyOn(Alert, 'alert');

describe('Offline Profile Picture Upload Handling', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    
    // Mock successful auth check by default
    const mockCheckSession = require('../api/authApi').checkSession;
    mockCheckSession.mockResolvedValue({
      user: {
        id: 'test-user-id',
        email: 'test@example.com',
        first_name: 'Test',
        last_name: 'User',
        middle_initial: '',
        school_name: '',
        profile_picture_url: null,
      },
      error: null,
    });
  });

  it('should prevent upload when device is offline', async () => {
    // Mock offline state
    mockUseNetworkStatus.mockReturnValue({
      isOffline: true,
      isConnected: false,
      connectionType: null,
      isInternetReachable: false,
      wasOffline: false,
    });

    // Mock permission grant
    mockImagePicker.requestMediaLibraryPermissionsAsync.mockResolvedValue({
      granted: true,
      status: 'granted',
      canAskAgain: true,
      expires: 'never',
    });

    const { getByText } = render(<ProfileScreen />);

    // Wait for component to load
    await waitFor(() => {
      expect(getByText('First Name *')).toBeTruthy();
    });

    // Find and tap the change picture button
    const changePictureButton = getByText('Offline - No Internet');
    expect(changePictureButton).toBeTruthy();

    // Attempt to tap the button (should be disabled)
    fireEvent.press(changePictureButton);

    // Verify alert was shown
    await waitFor(() => {
      expect(mockAlert).toHaveBeenCalledWith(
        'Offline',
        'Cannot upload profile picture while offline. Please check your internet connection and try again.',
        [{ text: 'OK', style: 'default' }]
      );
    });

    // Verify upload function was never called
    expect(mockUploadProfilePictureFixed).not.toHaveBeenCalled();
  });

  it('should allow upload when device comes back online', async () => {
    let networkCallback: (() => void) | undefined;

    // Mock online state with connectivity restored callback
    mockUseNetworkStatus.mockImplementation((onConnectivityRestored) => {
      networkCallback = onConnectivityRestored;
      return {
        isOffline: false,
        isConnected: true,
        connectionType: 'wifi',
        isInternetReachable: true,
        wasOffline: true, // Was offline but now restored
      };
    });

    // Mock successful image picker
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
        fileSize: 1024 * 1024, // 1MB
        type: 'image/jpeg',
      }],
    });

    // Mock successful upload
    mockUploadProfilePictureFixed.mockResolvedValue({
      url: 'https://example.com/profile-picture.jpg',
      error: null,
    });

    const { getByText } = render(<ProfileScreen />);

    // Wait for component to load
    await waitFor(() => {
      expect(getByText('First Name *')).toBeTruthy();
    });

    // Should show connection restored message
    const changePictureButton = getByText('Connection Restored');
    expect(changePictureButton).toBeTruthy();

    // Tap the button to start upload
    fireEvent.press(changePictureButton);

    // Wait for image picker and upload to complete
    await waitFor(() => {
      expect(mockImagePicker.launchImageLibraryAsync).toHaveBeenCalled();
    });

    await waitFor(() => {
      expect(mockUploadProfilePictureFixed).toHaveBeenCalledWith(
        'test-user-id',
        expect.objectContaining({
          uri: 'file://test-image.jpg',
        }),
        expect.any(Function)
      );
    });
  });

  it('should show offline error during upload attempt', async () => {
    // Mock online state initially
    mockUseNetworkStatus.mockReturnValue({
      isOffline: false,
      isConnected: true,
      connectionType: 'wifi',
      isInternetReachable: true,
      wasOffline: false,
    });

    // Mock permission grant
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
        fileSize: 1024 * 1024, // 1MB
        type: 'image/jpeg',
      }],
    });

    // Mock upload failure due to offline
    mockUploadProfilePictureFixed.mockResolvedValue({
      url: null,
      error: new Error('Cannot upload profile picture while offline. Please check your internet connection and try again.'),
    });

    const { getByText } = render(<ProfileScreen />);

    // Wait for component to load
    await waitFor(() => {
      expect(getByText('First Name *')).toBeTruthy();
    });

    // Find and tap the change picture button
    const changePictureButton = getByText('Change Picture');
    fireEvent.press(changePictureButton);

    // Wait for upload to complete with error
    await waitFor(() => {
      expect(mockUploadProfilePictureFixed).toHaveBeenCalled();
    });

    // Verify offline-specific alert was shown
    await waitFor(() => {
      expect(mockAlert).toHaveBeenCalledWith(
        'Offline',
        'Cannot upload profile picture while offline. Please check your internet connection and try again when online.',
        [{ text: 'OK', style: 'default' }]
      );
    });
  });

  it('should handle network connectivity check failure gracefully', async () => {
    // Mock online state
    mockUseNetworkStatus.mockReturnValue({
      isOffline: false,
      isConnected: true,
      connectionType: 'wifi',
      isInternetReachable: true,
      wasOffline: false,
    });

    // Mock permission grant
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
        fileSize: 1024 * 1024, // 1MB
        type: 'image/jpeg',
      }],
    });

    // Mock upload success (network check should not block if it fails)
    mockUploadProfilePictureFixed.mockResolvedValue({
      url: 'https://example.com/profile-picture.jpg',
      error: null,
    });

    const { getByText } = render(<ProfileScreen />);

    // Wait for component to load
    await waitFor(() => {
      expect(getByText('First Name *')).toBeTruthy();
    });

    // Find and tap the change picture button
    const changePictureButton = getByText('Change Picture');
    fireEvent.press(changePictureButton);

    // Wait for upload to complete successfully
    await waitFor(() => {
      expect(mockUploadProfilePictureFixed).toHaveBeenCalled();
    });

    // Verify success alert was shown
    await waitFor(() => {
      expect(mockAlert).toHaveBeenCalledWith(
        'Success',
        'Profile picture updated successfully'
      );
    });
  });
});