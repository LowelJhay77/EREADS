import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  ScrollView,
  Image,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { checkSession } from '../api/authApi';
import { 
  updateProfile, 
  uploadProfilePictureFixed, 
  ImageAsset, 
  analyzeProfilePictureError, 
  handleProfilePictureError,
  createProfilePictureRetryFunction 
} from '../api/settingsApi';
import { analyzeError } from '../utils/networkHelpers';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import OfflineIndicator from '../components/OfflineIndicator';
import { getNameError, getMiddleInitialError } from '../utils/validation';

// Upload state types for enhanced visual feedback
type UploadState = 'idle' | 'uploading' | 'success' | 'error';

interface UploadStatus {
  state: UploadState;
  progress: number;
  message?: string;
}

export default function ProfileScreen() {
  const { isOffline, wasOffline } = useNetworkStatus(() => {
    // Callback when connectivity is restored
    if (uploadStatus.state === 'error' && uploadStatus.message?.includes('offline')) {
      // Clear offline error message when connectivity is restored
      setUploadStatus({ state: 'idle', progress: 0 });
    }
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  
  // Enhanced upload state management
  const [uploadStatus, setUploadStatus] = useState<UploadStatus>({
    state: 'idle',
    progress: 0,
  });
  
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [middleInitial, setMiddleInitial] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [email, setEmail] = useState('');
  const [userId, setUserId] = useState('');
  const [profilePictureUrl, setProfilePictureUrl] = useState<string | null>(null);
  const [errors, setErrors] = useState<{
    firstName?: string;
    lastName?: string;
    middleInitial?: string;
  }>({});

  // Computed properties for backward compatibility and cleaner code
  const uploadingPicture = uploadStatus.state === 'uploading';
  const uploadProgress = uploadStatus.progress;

  useEffect(() => {
    loadProfile();
  }, []);

  // Reset image error state when profilePictureUrl changes
  useEffect(() => {
    if (profilePictureUrl) {
      setImageLoadError(false);
    }
  }, [profilePictureUrl]);

  const loadProfile = async () => {
    try {
      const { user, error } = await checkSession();
      if (error || !user) {
        Alert.alert('Error', 'Failed to load profile');
        return;
      }

      setUserId(user.id);
      setEmail(user.email || '');
      setFirstName(user.first_name || '');
      setLastName(user.last_name || '');
      setMiddleInitial(user.middle_initial || '');
      setSchoolName(user.school_name || '');
      
      // Set profile picture URL and reset any previous error states
      // This ensures navigation persistence as per requirement 4.4
      const newProfilePictureUrl = (user as any).profile_picture_url || null;
      setProfilePictureUrl(newProfilePictureUrl);
      
      // Reset image states when loading fresh profile data
      setImageLoadError(false);
      setImageLoading(false);
      
    } catch (err) {
      const errorObj = err as Error;
      const { userMessage } = analyzeError(errorObj);
      Alert.alert('Error', userMessage);
    } finally {
      setLoading(false);
    }
  };

  // Function to test navigation persistence (for testing purposes)
  // This can be called to verify that profile picture persists across navigation
  const testNavigationPersistence = async (): Promise<boolean> => {
    try {
      const { user, error } = await checkSession();
      if (error || !user) {
        return false;
      }
      
      const persistedUrl = (user as any).profile_picture_url;
      const currentUrl = profilePictureUrl;
      
      // Check if the persisted URL matches the current URL
      const isPersistent = persistedUrl === currentUrl;
      
      console.log('[ProfilePicture] Navigation persistence test:', {
        persistedUrl,
        currentUrl,
        isPersistent
      });
      
      return isPersistent;
    } catch (error) {
      console.error('[ProfilePicture] Navigation persistence test failed:', error);
      return false;
    }
  };

  const handleSave = async () => {
    // Validate all fields
    const newErrors: {
      firstName?: string;
      lastName?: string;
      middleInitial?: string;
    } = {};

    const firstNameError = getNameError(firstName);
    if (firstNameError) {
      newErrors.firstName = firstNameError;
    }

    const lastNameError = getNameError(lastName);
    if (lastNameError) {
      newErrors.lastName = lastNameError;
    }

    const middleInitialError = getMiddleInitialError(middleInitial);
    if (middleInitialError) {
      newErrors.middleInitial = middleInitialError;
    }

    setErrors(newErrors);

    // If there are errors, don't proceed
    if (Object.keys(newErrors).length > 0) {
      Alert.alert('Validation Error', 'Please fix the errors before saving');
      return;
    }

    setSaving(true);
    try {
      const { error } = await updateProfile(userId, {
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        middle_initial: middleInitial.trim() || undefined,
        school_name: schoolName.trim() || undefined,
      });

      if (error) {
        const { userMessage } = analyzeError(error);
        Alert.alert('Error', userMessage);
      } else {
        Alert.alert('Success', 'Profile updated successfully');
      }
    } catch (err) {
      const errorObj = err as Error;
      const { userMessage } = analyzeError(errorObj);
      Alert.alert('Error', userMessage);
    } finally {
      setSaving(false);
    }
  };

  const handleSelectProfilePicture = async () => {
    // Check offline status and prevent upload attempts when offline
    if (isOffline) {
      setUploadStatus({
        state: 'error',
        progress: 0,
        message: 'Cannot upload profile picture while offline'
      });
      
      Alert.alert(
        'Offline', 
        'Cannot upload profile picture while offline. Please check your internet connection and try again.',
        [{ text: 'OK', style: 'default' }]
      );
      
      // Reset error state after showing message
      setTimeout(() => {
        setUploadStatus({ state: 'idle', progress: 0 });
      }, 3000);
      
      return;
    }

    try {
      // Request permissions with better error handling
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
      
      if (!permissionResult.granted) {
        Alert.alert(
          'Permission Required',
          'Please grant permission to access your photos to change your profile picture'
        );
        return;
      }

      // Launch image picker with React Native compatible settings
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1], // Square aspect ratio
        quality: 0.8,
        exif: false, // Don't include EXIF data
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        await handleUploadProfilePicture(asset);
      }
    } catch (err) {
      const errorObj = err as Error;
      
      // Handle permission and other image picker errors appropriately
      await handleProfilePictureError(errorObj);
    }
  };

  const handleUploadProfilePicture = async (asset: ImagePicker.ImagePickerAsset) => {
    // Store the current profile picture URL to restore on failure
    // This ensures requirement 4.5: maintain previous image on upload failure
    const previousProfilePictureUrl = profilePictureUrl;
    
    // Double-check offline status before starting upload
    if (isOffline) {
      setUploadStatus({
        state: 'error',
        progress: 0,
        message: 'Cannot upload profile picture while offline'
      });
      
      Alert.alert(
        'Offline', 
        'Cannot upload profile picture while offline. Please check your internet connection and try again.'
      );
      
      // Reset error state after showing message
      setTimeout(() => {
        setUploadStatus({ state: 'idle', progress: 0 });
      }, 3000);
      
      return;
    }
    
    // Set uploading state with initial progress
    setUploadStatus({
      state: 'uploading',
      progress: 0,
      message: 'Starting upload...'
    });
    
    try {
      const { url, error } = await uploadProfilePictureFixed(
        userId, 
        asset as ImageAsset,
        (progress) => {
          // Update progress with appropriate message based on progress
          let message = 'Uploading...';
          if (progress < 0.2) {
            message = 'Preparing file...';
          } else if (progress < 0.8) {
            message = 'Uploading to server...';
          } else if (progress < 0.9) {
            message = 'Processing upload...';
          } else if (progress < 1.0) {
            message = 'Finalizing...';
          }
          
          setUploadStatus({
            state: 'uploading',
            progress,
            message
          });
        }
      );

      if (error) {
        // Use enhanced profile picture error analysis
        const analysis = analyzeProfilePictureError(error);
        
        // Set error state with specific message
        setUploadStatus({
          state: 'error',
          progress: 0,
          message: analysis.userMessage
        });
        
        // Create retry function for this specific upload
        const retryFunction = createProfilePictureRetryFunction(
          userId,
          asset as ImageAsset,
          (progress) => {
            setUploadStatus({
              state: 'uploading',
              progress,
              message: progress < 0.5 ? 'Retrying upload...' : 'Upload in progress...'
            });
          }
        );
        
        // Handle error with enhanced error handling (includes retry logic)
        await handleProfilePictureError(error, async () => {
          // Reset to uploading state for retry
          setUploadStatus({
            state: 'uploading',
            progress: 0,
            message: 'Retrying upload...'
          });
          
          try {
            const retryResult = await retryFunction();
            
            if (retryResult.error) {
              // Retry failed - show simple error without further retry options
              const retryAnalysis = analyzeProfilePictureError(retryResult.error);
              setUploadStatus({
                state: 'error',
                progress: 0,
                message: retryAnalysis.userMessage
              });
              
              // Restore previous profile picture URL on retry failure (requirement 4.5)
              if (previousProfilePictureUrl !== profilePictureUrl) {
                setProfilePictureUrl(previousProfilePictureUrl);
                console.log('[ProfilePicture] Restored previous profile picture on retry failure');
              }
              
              // Reset image states to ensure clean display of previous image
              setImageLoadError(false);
              setImageLoading(false);
              
              // Reset to idle after showing retry error
              setTimeout(() => {
                setUploadStatus({ state: 'idle', progress: 0 });
              }, 3000);
            } else if (retryResult.url) {
              // Retry succeeded
              setUploadStatus({
                state: 'success',
                progress: 1.0,
                message: 'Upload successful!'
              });
              
              // Update profile picture immediately for UI feedback
              setProfilePictureUrl(retryResult.url);
              
              // Reset image loading states to ensure clean display
              setImageLoadError(false);
              setImageLoading(false);
              
              Alert.alert('Success', 'Profile picture updated successfully');
              
              // Reset to idle after showing success
              setTimeout(() => {
                setUploadStatus({ state: 'idle', progress: 0 });
              }, 2000);
            }
          } catch (retryError) {
            // Retry threw an exception
            console.error('[ProfilePicture] Retry exception:', retryError);
            setUploadStatus({
              state: 'error',
              progress: 0,
              message: 'Retry failed. Please try again later.'
            });
            
            // Restore previous profile picture URL on retry exception (requirement 4.5)
            if (previousProfilePictureUrl !== profilePictureUrl) {
              setProfilePictureUrl(previousProfilePictureUrl);
              console.log('[ProfilePicture] Restored previous profile picture on retry exception');
            }
            
            // Reset image states to ensure clean display of previous image
            setImageLoadError(false);
            setImageLoading(false);
            
            // Reset to idle after showing retry error
            setTimeout(() => {
              setUploadStatus({ state: 'idle', progress: 0 });
            }, 3000);
          }
        });
        
        // If no retry was attempted, reset to idle after showing error
        if (!analysis.isRetryable) {
          setTimeout(() => {
            setUploadStatus({ state: 'idle', progress: 0 });
          }, 3000);
        }
        
      } else if (url) {
        // Set success state
        setUploadStatus({
          state: 'success',
          progress: 1.0,
          message: 'Upload successful!'
        });
        
        // Update profile picture immediately for UI feedback
        // This ensures immediate visual feedback as per requirement 4.1
        setProfilePictureUrl(url);
        
        // Reset image loading states to ensure clean display
        setImageLoadError(false);
        setImageLoading(false);
        
        Alert.alert('Success', 'Profile picture updated successfully');
        
        // Reset to idle after showing success briefly
        setTimeout(() => {
          setUploadStatus({ state: 'idle', progress: 0 });
        }, 2000);
      }
    } catch (err) {
      const errorObj = err as Error;
      
      // Use enhanced error analysis for caught exceptions too
      const analysis = analyzeProfilePictureError(errorObj);
      
      // Set error state
      setUploadStatus({
        state: 'error',
        progress: 0,
        message: analysis.userMessage
      });
      
      // Restore previous profile picture URL on failure (requirement 4.5)
      // This ensures the previous image is maintained when upload fails
      if (previousProfilePictureUrl !== profilePictureUrl) {
        setProfilePictureUrl(previousProfilePictureUrl);
        console.log('[ProfilePicture] Restored previous profile picture on upload failure');
      }
      
      // Reset image states to ensure clean display of previous image
      setImageLoadError(false);
      setImageLoading(false);
      
      // Handle the error with enhanced error handling
      await handleProfilePictureError(errorObj);
      
      // Reset to idle after showing error briefly
      setTimeout(() => {
        setUploadStatus({ state: 'idle', progress: 0 });
      }, 3000);
    }
  };

  // State for image loading and error handling
  const [imageLoadError, setImageLoadError] = useState(false);
  const [imageLoading, setImageLoading] = useState(false);

  // Render profile picture with enhanced visual feedback and error handling
  const renderProfilePicture = () => {
    if (uploadStatus.state === 'uploading') {
      return (
        <View style={[styles.profilePicture, styles.profilePictureUploading]}>
          <ActivityIndicator size="large" color="#fff" />
          <Text style={styles.uploadProgressText}>
            {Math.round(uploadProgress * 100)}%
          </Text>
        </View>
      );
    }

    if (uploadStatus.state === 'success') {
      return (
        <View style={[styles.profilePicture, styles.profilePictureSuccess]}>
          <Text style={styles.uploadSuccessIcon}>✓</Text>
        </View>
      );
    }

    if (uploadStatus.state === 'error') {
      return (
        <View style={[styles.profilePicture, styles.profilePictureError]}>
          <Text style={styles.uploadErrorIcon}>✗</Text>
        </View>
      );
    }

    // Default state - show profile picture or initials
    if (profilePictureUrl && !imageLoadError) {
      return (
        <View style={styles.profilePictureContainer}>
          {imageLoading && (
            <View style={[styles.profilePicture, styles.profilePictureLoading]}>
              <ActivityIndicator size="small" color="#059669" />
            </View>
          )}
          <Image
            source={{ uri: profilePictureUrl }}
            style={[
              styles.profilePictureImage,
              imageLoading && styles.profilePictureImageHidden
            ]}
            onLoadStart={() => {
              setImageLoading(true);
              setImageLoadError(false);
            }}
            onLoad={() => {
              setImageLoading(false);
              setImageLoadError(false);
            }}
            onError={(error) => {
              console.error('[ProfilePicture] Image load error:', error.nativeEvent.error);
              setImageLoading(false);
              setImageLoadError(true);
              
              // Reset to show initials fallback
              // Don't clear profilePictureUrl to maintain persistence
            }}
          />
        </View>
      );
    }

    // Fallback to initials (either no URL, or image failed to load)
    return (
      <View style={styles.profilePicture}>
        <Text style={styles.profilePictureText}>
          {firstName.charAt(0).toUpperCase() || '?'}
        </Text>
      </View>
    );
  };

  // Render upload button with enhanced states including offline handling
  const renderUploadButton = () => {
    const isDisabled = uploadingPicture || isOffline || uploadStatus.state === 'success';
    
    let buttonText = 'Change Picture';
    if (isOffline) {
      buttonText = 'Offline - No Internet';
    } else if (uploadStatus.state === 'uploading') {
      buttonText = 'Uploading...';
    } else if (uploadStatus.state === 'success') {
      buttonText = 'Upload Complete';
    } else if (uploadStatus.state === 'error') {
      // Check if error is offline-related
      if (uploadStatus.message?.toLowerCase().includes('offline')) {
        buttonText = 'Offline - Try Again';
      } else {
        buttonText = 'Try Again';
      }
    }
    
    // Show connectivity restored message briefly
    if (wasOffline && !isOffline && uploadStatus.state === 'idle') {
      buttonText = 'Connection Restored';
    }

    return (
      <TouchableOpacity
        style={[
          styles.changePictureButton,
          isDisabled && styles.changePictureButtonDisabled,
          uploadStatus.state === 'success' && styles.changePictureButtonSuccess,
          uploadStatus.state === 'error' && styles.changePictureButtonError,
        ]}
        onPress={handleSelectProfilePicture}
        disabled={isDisabled}
      >
        <Text style={[
          styles.changePictureText,
          isDisabled && styles.changePictureTextDisabled,
          uploadStatus.state === 'success' && styles.changePictureTextSuccess,
          uploadStatus.state === 'error' && styles.changePictureTextError,
        ]}>
          {buttonText}
        </Text>
      </TouchableOpacity>
    );
  };

  // Render upload status message
  const renderUploadStatus = () => {
    if (uploadStatus.state === 'idle' || !uploadStatus.message) {
      return null;
    }

    return (
      <View style={styles.uploadStatusContainer}>
        <Text style={[
          styles.uploadStatusText,
          uploadStatus.state === 'uploading' && styles.uploadStatusUploading,
          uploadStatus.state === 'success' && styles.uploadStatusSuccess,
          uploadStatus.state === 'error' && styles.uploadStatusError,
        ]}>
          {uploadStatus.message}
        </Text>
        
        {uploadStatus.state === 'uploading' && (
          <View style={styles.progressBarContainer}>
            <View style={styles.progressBarBackground}>
              <View 
                style={[
                  styles.progressBarFill,
                  { width: `${Math.round(uploadProgress * 100)}%` }
                ]} 
              />
            </View>
          </View>
        )}
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#059669" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <OfflineIndicator isOffline={isOffline} />

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Profile Picture */}
        <View style={styles.profilePictureSection}>
          {renderProfilePicture()}
          {renderUploadButton()}
          {renderUploadStatus()}
        </View>

        {/* Email (Read-only) */}
        <View style={styles.section}>
          <Text style={styles.label}>Email</Text>
          <TextInput
            style={[styles.input, styles.inputDisabled]}
            value={email}
            editable={false}
          />
          <Text style={styles.helperText}>Email cannot be changed</Text>
        </View>

        {/* First Name */}
        <View style={styles.section}>
          <Text style={styles.label}>First Name *</Text>
          <TextInput
            style={[styles.input, errors.firstName && styles.inputError]}
            value={firstName}
            onChangeText={(text) => {
              setFirstName(text);
              if (errors.firstName) {
                setErrors({ ...errors, firstName: undefined });
              }
            }}
            placeholder="Enter your first name"
            editable={!saving}
          />
          {errors.firstName && (
            <Text style={styles.errorText}>{errors.firstName}</Text>
          )}
        </View>

        {/* Last Name */}
        <View style={styles.section}>
          <Text style={styles.label}>Last Name *</Text>
          <TextInput
            style={[styles.input, errors.lastName && styles.inputError]}
            value={lastName}
            onChangeText={(text) => {
              setLastName(text);
              if (errors.lastName) {
                setErrors({ ...errors, lastName: undefined });
              }
            }}
            placeholder="Enter your last name"
            editable={!saving}
          />
          {errors.lastName && (
            <Text style={styles.errorText}>{errors.lastName}</Text>
          )}
        </View>

        {/* Middle Initial */}
        <View style={styles.section}>
          <Text style={styles.label}>Middle Initial</Text>
          <TextInput
            style={[styles.input, errors.middleInitial && styles.inputError]}
            value={middleInitial}
            onChangeText={(text) => {
              setMiddleInitial(text);
              if (errors.middleInitial) {
                setErrors({ ...errors, middleInitial: undefined });
              }
            }}
            placeholder="Enter your middle initial (optional)"
            maxLength={2}
            editable={!saving}
          />
          {errors.middleInitial && (
            <Text style={styles.errorText}>{errors.middleInitial}</Text>
          )}
          <Text style={styles.helperText}>Optional, 1-2 letters</Text>
        </View>

        {/* School Name */}
        <View style={styles.section}>
          <Text style={styles.label}>School Name</Text>
          <TextInput
            style={styles.input}
            value={schoolName}
            onChangeText={setSchoolName}
            placeholder="Enter your school name (optional)"
            editable={!saving}
          />
        </View>

        {/* Save Button */}
        <TouchableOpacity
          style={[styles.saveButton, (saving || isOffline) && styles.saveButtonDisabled]}
          onPress={handleSave}
          disabled={saving || isOffline}
        >
          {saving ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.saveButtonText}>
              {isOffline ? 'Offline - Cannot Save' : 'Save Changes'}
            </Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f3f4f6',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  profilePictureSection: {
    alignItems: 'center',
    marginBottom: 32,
  },
  profilePicture: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#059669',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  profilePictureContainer: {
    position: 'relative',
    marginBottom: 12,
  },
  profilePictureImage: {
    width: 100,
    height: 100,
    borderRadius: 50,
  },
  profilePictureImageHidden: {
    opacity: 0,
  },
  profilePictureLoading: {
    position: 'absolute',
    backgroundColor: '#f3f4f6',
    borderWidth: 2,
    borderColor: '#e5e7eb',
    zIndex: 1,
  },
  profilePictureText: {
    fontSize: 40,
    fontWeight: 'bold',
    color: '#fff',
  },
  
  // Enhanced profile picture states
  profilePictureUploading: {
    backgroundColor: '#3b82f6', // Blue for uploading
    borderWidth: 3,
    borderColor: '#1d4ed8',
  },
  profilePictureSuccess: {
    backgroundColor: '#10b981', // Green for success
    borderWidth: 3,
    borderColor: '#059669',
  },
  profilePictureError: {
    backgroundColor: '#ef4444', // Red for error
    borderWidth: 3,
    borderColor: '#dc2626',
  },
  
  // Upload status icons
  uploadSuccessIcon: {
    fontSize: 40,
    fontWeight: 'bold',
    color: '#fff',
  },
  uploadErrorIcon: {
    fontSize: 40,
    fontWeight: 'bold',
    color: '#fff',
  },
  uploadProgressText: {
    fontSize: 12,
    color: '#fff',
    fontWeight: '600',
    marginTop: 4,
  },
  
  // Enhanced button states
  changePictureButton: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 6,
  },
  changePictureButtonDisabled: {
    opacity: 0.6,
  },
  changePictureButtonSuccess: {
    backgroundColor: '#dcfce7', // Light green background
  },
  changePictureButtonError: {
    backgroundColor: '#fef2f2', // Light red background
  },
  changePictureText: {
    fontSize: 14,
    color: '#2563eb',
    fontWeight: '500',
  },
  changePictureTextDisabled: {
    color: '#9ca3af',
  },
  changePictureTextSuccess: {
    color: '#059669', // Green text for success
  },
  changePictureTextError: {
    color: '#dc2626', // Red text for error
  },
  
  // Upload status container and text
  uploadStatusContainer: {
    marginTop: 8,
    alignItems: 'center',
    minHeight: 40, // Reserve space to prevent layout shifts
  },
  uploadStatusText: {
    fontSize: 12,
    fontWeight: '500',
    textAlign: 'center',
    marginBottom: 4,
  },
  uploadStatusUploading: {
    color: '#3b82f6', // Blue for uploading
  },
  uploadStatusSuccess: {
    color: '#059669', // Green for success
  },
  uploadStatusError: {
    color: '#dc2626', // Red for error
  },
  
  // Progress bar styles
  progressBarContainer: {
    width: 120,
    marginTop: 4,
  },
  progressBarBackground: {
    height: 4,
    backgroundColor: '#e5e7eb',
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#3b82f6',
    borderRadius: 2,
  },

  section: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  inputDisabled: {
    backgroundColor: '#f9fafb',
    color: '#9ca3af',
  },
  inputError: {
    borderColor: '#ef4444',
    borderWidth: 1,
  },
  errorText: {
    fontSize: 12,
    color: '#ef4444',
    marginTop: 4,
  },
  helperText: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 4,
  },
  saveButton: {
    backgroundColor: '#059669',
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 12,
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
});
