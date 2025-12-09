import React from 'react';
import { render, waitFor, fireEvent } from '@testing-library/react-native';
import * as fc from 'fast-check';
import ProfileScreen from '../ProfileScreen';
import * as authApi from '../../api/authApi';
import * as settingsApi from '../../api/settingsApi';
import * as ImagePicker from 'expo-image-picker';
import { Alert } from 'react-native';

// Mock dependencies
jest.mock('../../api/authApi');
jest.mock('../../api/settingsApi');
jest.mock('../../utils/networkHelpers', () => ({
  analyzeError: () => ({
    userMessage: 'An error occurred',
    isNetworkError: false,
  }),
}));
jest.mock('../../hooks/useNetworkStatus', () => ({
  useNetworkStatus: () => ({ isOffline: false, wasOffline: false }),
}));
jest.mock('../../components/OfflineIndicator', () => 'OfflineIndicator');

/**
 * **Feature: profile-picture-upload-fix, Property 1: Permission Request Consistency**
 * *For any* profile picture change request, the system SHALL request media library permissions before attempting to open the image picker.
 * **Validates: Requirements 1.1, 1.2**
 */
describe('ProfileScreen Permission Handling Property Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    
    // Mock Alert using jest.spyOn like other tests
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    
    // Mock successful session check with valid user
    (authApi.checkSession as jest.Mock).mockResolvedValue({
      user: {
        id: 'user-123',
        email: 'teacher@example.com',
        first_name: 'John',
        last_name: 'Doe',
        middle_initial: 'M',
        school_name: 'Test School',
        role: 'teacher' as const,
        name: 'John Doe',
        profile_picture_url: null,
      },
      error: null,
    });
  });

  it('should always request media library permissions before opening image picker', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate different permission scenarios
        fc.record({
          permissionGranted: fc.boolean(),
        }),
        async ({ permissionGranted }) => {
          // Setup permission mock
          (ImagePicker.requestMediaLibraryPermissionsAsync as jest.Mock).mockResolvedValue({
            granted: permissionGranted,
          });

          // Setup image picker mock
          (ImagePicker.launchImageLibraryAsync as jest.Mock).mockResolvedValue({
            canceled: true,
            assets: null,
          });

          const { getByText } = render(<ProfileScreen />);

          // Wait for component to load
          await waitFor(() => {
            expect(getByText('Change Picture')).toBeTruthy();
          });

          // Reset mocks to track calls
          jest.clearAllMocks();
          (ImagePicker.requestMediaLibraryPermissionsAsync as jest.Mock).mockResolvedValue({
            granted: permissionGranted,
          });
          (ImagePicker.launchImageLibraryAsync as jest.Mock).mockResolvedValue({
            canceled: true,
            assets: null,
          });

          // Trigger profile picture change
          const changePictureButton = getByText('Change Picture');
          fireEvent.press(changePictureButton);

          // Wait for async operations
          await waitFor(() => {
            // Property: Permission request MUST always be called first
            expect(ImagePicker.requestMediaLibraryPermissionsAsync).toHaveBeenCalledTimes(1);
          });

          if (permissionGranted) {
            // Property: Image picker MUST only be called AFTER permissions are granted
            await waitFor(() => {
              expect(ImagePicker.launchImageLibraryAsync).toHaveBeenCalledTimes(1);
            });

            // Verify image picker is called with correct parameters
            expect(ImagePicker.launchImageLibraryAsync).toHaveBeenCalledWith({
              mediaTypes: ImagePicker.MediaTypeOptions.Images,
              allowsEditing: true,
              aspect: [1, 1], // Square aspect ratio
              quality: 0.8,
              exif: false, // Don't include EXIF data
            });
          } else {
            // Property: Image picker MUST NOT be called when permissions are denied
            expect(ImagePicker.launchImageLibraryAsync).not.toHaveBeenCalled();
            
            // Property: User MUST be informed about permission requirement
            await waitFor(() => {
              expect(Alert.alert).toHaveBeenCalledWith(
                'Permission Required',
                'Please grant permission to access your photos to change your profile picture'
              );
            });
          }
        }
      ),
      { numRuns: 100 } // Run 100 iterations as specified in design document
    );
  }, 30000); // Increase timeout

  // Additional property tests can be added here for more comprehensive coverage
  // These are simplified for performance while still validating the core property
});