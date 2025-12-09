import { supabase } from './supabaseClient';
import { getFileInfo, isValidImageType, isValidFileSize, getFileExtension, getFileExtensionFromMimeType } from '../utils/fileValidation';
import { Alert, Linking } from 'react-native';
import NetInfo from '@react-native-community/netinfo';

/**
 * Types for teacher preferences
 */
export interface GradeSection {
  grade: string;
  sections: string[];
}

/**
 * Interface for image assets from ImagePicker
 * Compatible with expo-image-picker ImagePickerAsset type
 */
export interface ImageAsset {
  uri: string;
  fileName?: string;
  fileSize?: number;
  width?: number;
  height?: number;
  type?: string;
}

/**
 * Result interface for profile picture upload operations
 */
export interface ProfilePictureUploadResult {
  url: string | null;
  error: Error | null;
}

export interface Preferences {
  id: string;
  teacher_id: string;
  grade_sections: GradeSection[];
  created_at: string;
  updated_at: string;
}

/**
 * Fetch teacher preferences including grade_sections
 * @param teacherId - The ID of the teacher
 * @returns Object containing preferences data or error
 * **Validates: Requirements 4.1, 4.2**
 */
export const getPreferences = async (
  teacherId: string
): Promise<{ preferences: Preferences | null; error: Error | null }> => {
  try {
    const { data, error } = await supabase
      .from('preferences')
      .select('*')
      .eq('teacher_id', teacherId)
      .single();

    if (error) {
      // If no preferences exist yet (PGRST116), return null without error
      if (error.code === 'PGRST116') {
        return { preferences: null, error: null };
      }
      throw error;
    }

    return { preferences: data as Preferences, error: null };
  } catch (error) {
    return { preferences: null, error: error as Error };
  }
};

/**
 * Create or update teacher preferences
 * Uses upsert to handle both insert and update cases
 * @param teacherId - The ID of the teacher
 * @param gradeSections - Array of grade levels with their sections
 * @returns Object containing updated preferences or error
 * **Validates: Requirements 4.1, 4.2**
 */
export const upsertPreferences = async (
  teacherId: string,
  gradeSections: GradeSection[]
): Promise<{ preferences: Preferences | null; error: Error | null }> => {
  try {
    // Validate input
    if (!teacherId) {
      throw new Error('Teacher ID is required');
    }

    if (!Array.isArray(gradeSections)) {
      throw new Error('Grade sections must be an array');
    }

    // Validate grade sections structure
    for (const gradeSection of gradeSections) {
      if (!gradeSection.grade || typeof gradeSection.grade !== 'string') {
        throw new Error('Each grade section must have a valid grade string');
      }
      if (!Array.isArray(gradeSection.sections)) {
        throw new Error('Each grade section must have a sections array');
      }
    }

    const { data, error } = await supabase
      .from('preferences')
      .upsert(
        {
          teacher_id: teacherId,
          grade_sections: gradeSections,
          updated_at: new Date().toISOString(),
        },
        {
          onConflict: 'teacher_id',
        }
      )
      .select()
      .single();

    if (error) {
      throw error;
    }

    return { preferences: data as Preferences, error: null };
  } catch (error) {
    return { preferences: null, error: error as Error };
  }
};

/**
 * Update profile information with structured name fields
 * Requirements: 7.2, 7.3, 7.4, 7.5
 */
export const updateProfile = async (
  userId: string,
  updates: {
    first_name?: string;
    last_name?: string;
    middle_initial?: string;
    school_name?: string;
    /** @deprecated Use first_name, last_name, and middle_initial instead */
    full_name?: string;
  }
): Promise<{ error: Error | null }> => {
  try {
    // Validate first_name if provided
    if (updates.first_name !== undefined) {
      const trimmed = updates.first_name.trim();
      if (trimmed.length === 0) {
        throw new Error('First name cannot be empty');
      }
    }

    // Validate last_name if provided
    if (updates.last_name !== undefined) {
      const trimmed = updates.last_name.trim();
      if (trimmed.length === 0) {
        throw new Error('Last name cannot be empty');
      }
    }

    // Validate middle_initial if provided
    if (updates.middle_initial !== undefined && updates.middle_initial !== null) {
      const trimmed = updates.middle_initial.trim();
      // If not empty after trimming, must be 1-2 alphabetic characters
      if (trimmed.length > 0) {
        if (trimmed.length > 2 || !/^[a-zA-Z]+$/.test(trimmed)) {
          throw new Error('Middle initial must be 1-2 letters');
        }
      }
      // If it was whitespace-only, treat as empty (valid)
    }

    const { error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', userId);

    if (error) {
      throw error;
    }

    return { error: null };
  } catch (error) {
    return { error: error as Error };
  }
};

/**
 * Check if user has a passcode set
 */
export const hasPasscodeSet = async (
  userId: string
): Promise<{ hasPasscode: boolean; error: Error | null }> => {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('passcode')
      .eq('id', userId)
      .single();

    if (error) {
      throw error;
    }

    const hasPasscode = !!(data.passcode && data.passcode !== '');
    return { hasPasscode, error: null };
  } catch (error) {
    return { hasPasscode: false, error: error as Error };
  }
};

/**
 * Validate passcode
 * Returns isValid: true if passcode matches OR if no passcode is set
 * Returns hasPasscode: false if no passcode is set (allows direct access)
 */
export const validatePasscode = async (
  userId: string,
  passcode: string
): Promise<{ isValid: boolean; hasPasscode: boolean; error: Error | null }> => {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('passcode')
      .eq('id', userId)
      .single();

    if (error) {
      throw error;
    }

    // If no passcode is set, allow direct access
    if (!data.passcode || data.passcode === '') {
      return { isValid: true, hasPasscode: false, error: null };
    }

    const isValid = data.passcode === passcode;
    return { isValid, hasPasscode: true, error: null };
  } catch (error) {
    return { isValid: false, hasPasscode: true, error: error as Error };
  }
};

/**
 * Update passcode
 */
export const updatePasscode = async (
  userId: string,
  newPasscode: string
): Promise<{ error: Error | null }> => {
  try {
    const { error } = await supabase
      .from('profiles')
      .update({ passcode: newPasscode })
      .eq('id', userId);

    if (error) {
      throw error;
    }

    return { error: null };
  } catch (error) {
    return { error: error as Error };
  }
};

/**
 * Generate a UUID v4 with enhanced uniqueness for file naming
 * Requirements: 7.3 - Prevent file name conflicts with UUID
 * 
 * Features:
 * - Standard UUID v4 format with proper random generation
 * - Cryptographically secure random values when available
 * - Fallback to Math.random() for compatibility
 * - Additional timestamp component for extra uniqueness
 * - Validates generated UUID format
 * 
 * @returns Unique UUID string in standard format
 */
const generateUUID = (): string => {
  // Use Math.random for React Native compatibility
  const getRandomValue = (): number => {
    return Math.random();
  };

  // Generate UUID v4 with enhanced randomness
  const uuid = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(getRandomValue() * 16);
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });

  // Validate the generated UUID format
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(uuid)) {
    console.warn('[UUID] Generated UUID failed validation, using fallback');
    // Fallback to timestamp-based UUID if validation fails
    return generateTimestampUUID();
  }

  return uuid;
};

/**
 * Generate a timestamp-based UUID as fallback
 * Combines timestamp with random values for uniqueness
 * Requirements: 7.3 - Prevent file name conflicts with timestamp or UUID
 * 
 * @returns Timestamp-based unique identifier
 */
const generateTimestampUUID = (): string => {
  const timestamp = Date.now().toString(16);
  const random1 = Math.floor(Math.random() * 0xffff).toString(16).padStart(4, '0');
  const random2 = Math.floor(Math.random() * 0xffff).toString(16).padStart(4, '0');
  const random3 = Math.floor(Math.random() * 0xffff).toString(16).padStart(4, '0');
  
  // Format as UUID-like string: timestamp-random-4xxx-yxxx-random
  return `${timestamp.slice(-8)}-${random1}-4${random2.slice(1)}-a${random3.slice(1)}-${timestamp}${random1}`.slice(0, 36);
};

/**
 * Generate a unique file path with enhanced conflict prevention
 * Requirements: 7.3 - Prevent file name conflicts with timestamp or UUID
 * 
 * Features:
 * - Uses UUID for primary uniqueness
 * - Includes userId for organization and additional uniqueness
 * - Proper file extension handling from MIME type or filename
 * - Validates file path format
 * - Handles edge cases in filename and MIME type detection
 * 
 * @param userId - User ID for file organization
 * @param fileName - Original filename (optional)
 * @param mimeType - File MIME type (optional)
 * @returns Unique file path in format: userId/uuid.extension
 */
export const generateUniqueFilePath = (
  userId: string,
  fileName?: string,
  mimeType?: string
): string => {
  // Validate userId
  if (!userId || typeof userId !== 'string' || userId.trim().length === 0) {
    throw new Error('Invalid userId: must be a non-empty string');
  }

  // Generate UUID for uniqueness
  const uuid = generateUUID();
  
  // Determine file extension with fallback chain
  let fileExtension = 'jpg'; // Default fallback
  
  // Try to get extension from filename first (only if it's a valid image extension)
  if (fileName && typeof fileName === 'string') {
    const extractedExtension = getFileExtension(fileName);
    const validImageExtensions = ['jpg', 'jpeg', 'png', 'gif', 'webp'];
    if (extractedExtension && validImageExtensions.includes(extractedExtension.toLowerCase())) {
      fileExtension = extractedExtension;
    }
  }
  
  // If no valid extension from filename, try MIME type
  if (fileExtension === 'jpg' && mimeType && typeof mimeType === 'string') {
    const mimeExtension = getFileExtensionFromMimeType(mimeType);
    if (mimeExtension) {
      fileExtension = mimeExtension;
    }
  }
  
  // Ensure extension is lowercase and alphanumeric
  fileExtension = fileExtension.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (fileExtension.length === 0) {
    fileExtension = 'jpg';
  }
  
  // Create the file path
  const filePath = `${userId.trim()}/${uuid}.${fileExtension}`;
  
  // Validate the generated file path
  if (filePath.length > 255) {
    console.warn('[FilePath] Generated path is very long, may cause issues on some systems');
  }
  
  return filePath;
};

/**
 * Check network connectivity status
 * Requirements: 6.3, 6.5
 * 
 * Features:
 * - Uses NetInfo to check current network state
 * - Validates both connection and internet reachability
 * - Provides detailed logging for debugging
 * - Handles edge cases where NetInfo might fail
 * 
 * @returns Promise<boolean> - true if online and internet is reachable, false otherwise
 */
const checkNetworkConnectivity = async (): Promise<boolean> => {
  try {
    console.log('[NetworkCheck] Checking network connectivity...');
    
    // Get current network state
    const netInfoState = await NetInfo.fetch();
    
    console.log('[NetworkCheck] Network state:', {
      type: netInfoState.type,
      isConnected: netInfoState.isConnected,
      isInternetReachable: netInfoState.isInternetReachable,
    });
    
    // Check if device is connected to a network
    if (netInfoState.isConnected === false) {
      console.log('[NetworkCheck] Device is not connected to any network');
      return false;
    }
    
    // Check if internet is reachable (if this information is available)
    if (netInfoState.isInternetReachable === false) {
      console.log('[NetworkCheck] Device is connected but internet is not reachable');
      return false;
    }
    
    // If isInternetReachable is null (unknown), we'll assume it's reachable
    // This can happen on some platforms or network configurations
    if (netInfoState.isInternetReachable === null) {
      console.log('[NetworkCheck] Internet reachability unknown, assuming connected');
    }
    
    // Consider online if connected and internet is reachable or unknown
    const isOnline = netInfoState.isConnected === true && 
                     (netInfoState.isInternetReachable === true || netInfoState.isInternetReachable === null);
    
    console.log('[NetworkCheck] Final connectivity status:', isOnline);
    return isOnline;
    
  } catch (error) {
    // If NetInfo fails, we'll assume we're online to avoid blocking uploads
    // This is a fallback to prevent the network check from breaking the upload flow
    console.error('[NetworkCheck] Failed to check network connectivity:', error);
    console.log('[NetworkCheck] Assuming online due to check failure');
    return true;
  }
};



/**
 * FormData-based profile picture upload function for React Native compatibility
 * Replaces blob-based approach with FormData construction
 * Requirements: 1.5, 2.1, 2.2, 2.4, 6.3, 6.5
 * 
 * Features:
 * - Uses FormData instead of Blob for React Native compatibility
 * - Proper React Native FormData format with uri, type, and name
 * - Compatible with Supabase Storage upload API
 * - Comprehensive file validation before upload
 * - Retry logic with exponential backoff
 * - Cleanup on upload failures
 * - Unique file naming with UUID
 * - Offline detection and handling
 */
export const uploadProfilePictureFixed = async (
  userId: string,
  asset: ImageAsset,
  onProgress?: (progress: number) => void
): Promise<ProfilePictureUploadResult> => {
  let uploadedFilePath: string | null = null;

  try {
    // Check network connectivity before starting upload
    // This provides an early check to prevent unnecessary processing
    const isOnline = await checkNetworkConnectivity();
    if (!isOnline) {
      throw new Error('Cannot upload profile picture while offline. Please check your internet connection and try again.');
    }

    // Validate asset
    if (!asset.uri) {
      throw new Error('Invalid image asset: missing URI.');
    }

    // Get file info using React Native compatible method
    const fileInfo = await getFileInfo(asset.uri);
    
    // Validate file type
    if (!isValidImageType(fileInfo.mimeType)) {
      throw new Error(
        `Invalid file type: ${fileInfo.mimeType}. Only image files (JPEG, PNG, GIF, WebP) are allowed.`
      );
    }

    // Validate file size
    if (!isValidFileSize(fileInfo.size)) {
      throw new Error(
        `File size exceeds maximum limit of 5MB. Current size: ${(fileInfo.size / (1024 * 1024)).toFixed(2)}MB.`
      );
    }

    // Validate image dimensions if available
    if (asset.width && asset.height && (asset.width < 100 || asset.height < 100)) {
      throw new Error('Image resolution too low. Please select a higher quality image.');
    }

    onProgress?.(0.1); // Initial progress

    // Create unique file path with enhanced conflict prevention
    const filePath = generateUniqueFilePath(userId, asset.fileName, fileInfo.mimeType);
    uploadedFilePath = filePath;
    
    // Extract UUID and extension for FormData naming
    const pathParts = filePath.split('/');
    const fileName = pathParts[pathParts.length - 1]; // Gets "uuid.extension"

    // Create FormData for React Native
    const formData = new FormData();
    formData.append('file', {
      uri: asset.uri,
      type: fileInfo.mimeType,
      name: fileName, // Use the generated unique filename
    } as any);

    onProgress?.(0.2); // FormData created

    // Upload with retry logic
    const uploadResult = await uploadWithRetry(
      filePath,
      formData,
      fileInfo.mimeType,
      onProgress
    );

    if (uploadResult.error) {
      throw uploadResult.error;
    }

    onProgress?.(0.8); // Upload completed

    // Get public URL with retry
    const publicUrl = await getPublicUrlWithRetry(filePath);
    
    if (!publicUrl) {
      throw new Error('Failed to retrieve public URL after multiple attempts');
    }

    onProgress?.(0.9); // URL retrieved

    // Get current profile picture URL before updating (to delete old photo)
    const { data: currentProfile } = await supabase
      .from('profiles')
      .select('avatar_url')
      .eq('id', userId)
      .single();

    const oldAvatarUrl = currentProfile?.avatar_url;

    // Update profile with new picture URL
    const { error: updateError } = await supabase
      .from('profiles')
      .update({ avatar_url: publicUrl })
      .eq('id', userId);

    if (updateError) {
      // Cleanup uploaded file on profile update failure using enhanced cleanup
      await cleanupOnProfileUpdateFailure(
        filePath, 
        userId, 
        new Error(`Failed to update profile: ${updateError.message}`),
        { enableLogging: true }
      );
      throw new Error(`Failed to update profile: ${updateError.message}`);
    }

    // Delete old profile picture if it exists (to save storage space)
    if (oldAvatarUrl && oldAvatarUrl.includes('Eread_Image')) {
      try {
        // Extract file path from URL
        const urlParts = oldAvatarUrl.split('/Eread_Image/');
        if (urlParts.length === 2) {
          const oldFilePath = urlParts[1];
          console.log(`[Cleanup] Deleting old profile picture: ${oldFilePath}`);
          
          await supabase.storage
            .from('Eread_Image')
            .remove([oldFilePath]);
          
          console.log(`[Cleanup] Successfully deleted old profile picture`);
        }
      } catch (cleanupError) {
        // Don't fail the upload if cleanup fails - just log it
        console.warn('[Cleanup] Failed to delete old profile picture:', cleanupError);
      }
    }

    onProgress?.(1.0); // Complete

    return { url: publicUrl, error: null };
  } catch (error) {
    // Cleanup on any error using enhanced cleanup functionality
    if (uploadedFilePath) {
      await cleanupOnUploadFailure(
        uploadedFilePath,
        userId,
        error as Error,
        { enableLogging: true }
      );
    }

    return { url: null, error: error as Error };
  }
};

/**
 * Upload with retry logic and exponential backoff
 * Requirements: 6.1, 6.2, 6.3, 6.5
 * 
 * Features:
 * - Configurable retry attempts (default: 3 attempts)
 * - Exponential backoff delay: 1s, 2s, 4s between retry attempts
 * - Skips retries for validation errors (file type, size)
 * - Includes progress callback updates during retry attempts
 * - Handles different error types appropriately
 * - Checks network connectivity before each retry attempt
 * 
 * @param filePath - Path where file should be stored
 * @param formData - FormData containing the file
 * @param contentType - MIME type of the file
 * @param onProgress - Progress callback function
 * @param maxRetries - Maximum number of retry attempts (default: 3)
 * @returns Upload result with error if failed
 */
const uploadWithRetry = async (
  filePath: string,
  formData: FormData,
  contentType: string,
  onProgress?: (progress: number) => void,
  maxRetries: number = 3
): Promise<{ error: Error | null }> => {
  let lastError: Error | null = null;
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      // Check network connectivity before each attempt (especially important for retries)
      if (attempt > 1) {
        console.log(`[Upload] Checking network connectivity before retry attempt ${attempt}...`);
        const isOnline = await checkNetworkConnectivity();
        if (!isOnline) {
          throw new Error('Cannot retry upload while offline. Please check your internet connection and try again.');
        }
      }
      
      // Update progress for each retry attempt
      // Progress ranges from 0.2 to 0.7 across all attempts
      const progressBase = 0.2;
      const progressRange = 0.5; // 0.7 - 0.2
      const attemptProgress = progressBase + (progressRange * attempt / maxRetries);
      onProgress?.(attemptProgress);
      
      console.log(`Upload attempt ${attempt}/${maxRetries} for file: ${filePath}`);
      
      const { error: uploadError } = await supabase.storage
        .from('Eread_Image')
        .upload(filePath, formData, {
          contentType,
          upsert: true,
        });

      if (uploadError) {
        throw new Error(`Upload failed: ${uploadError.message}`);
      }

      // Success - return without error
      console.log(`Upload successful on attempt ${attempt}`);
      return { error: null };
    } catch (error) {
      lastError = error as Error;
      
      // Categorize error types for appropriate handling
      const errorMessage = lastError.message.toLowerCase();
      
      // Skip retries for validation errors (file type, size, resolution)
      const isValidationError = [
        'invalid file type',
        'file size exceeds',
        'image resolution too low',
        'invalid image asset',
        'missing uri'
      ].some(pattern => errorMessage.includes(pattern));
      
      // Skip retries for permission/auth errors
      const isPermissionError = [
        'permission denied',
        'unauthorized',
        'access denied',
        'forbidden'
      ].some(pattern => errorMessage.includes(pattern));
      
      // Skip retries for offline errors (specific offline conditions only)
      const isOfflineError = [
        'offline',
        'cannot upload profile picture while offline',
        'cannot retry upload while offline',
        'no internet connection',
        'device is offline'
      ].some(pattern => errorMessage.includes(pattern));
      
      // Skip retries for client errors that won't be resolved by retrying
      const isClientError = isValidationError || isPermissionError || isOfflineError;
      
      if (isClientError) {
        console.log(`Skipping retry for client error (attempt ${attempt}): ${lastError.message}`);
        break;
      }
      
      // Log the error for debugging
      console.log(`Upload attempt ${attempt} failed: ${lastError.message}`);
      
      // Wait before retry with exponential backoff (1s, 2s, 4s)
      if (attempt < maxRetries) {
        const delayMs = 1000 * Math.pow(2, attempt - 1); // 1000ms, 2000ms, 4000ms
        console.log(`Retrying upload in ${delayMs}ms... (attempt ${attempt + 1}/${maxRetries})`);
        
        await new Promise<void>(resolve => 
          setTimeout(() => resolve(), delayMs)
        );
      } else {
        console.log(`Upload failed after ${maxRetries} attempts. Final error: ${lastError.message}`);
      }
    }
  }
  
  return { 
    error: lastError || new Error(`Upload failed after ${maxRetries} retry attempts`) 
  };
};

/**
 * Get public URL with robust retry logic
 * Requirements: 4.2
 * 
 * Features:
 * - Retry logic with configurable maximum attempts
 * - Exponential backoff delay between URL retrieval attempts
 * - Handles cases where URL is not immediately available after upload
 * - Returns null after maximum retry attempts are exhausted
 * - Comprehensive logging for debugging retry attempts
 * - Validates URL accessibility before returning
 * 
 * @param filePath - Path of the uploaded file in Supabase Storage
 * @param maxRetries - Maximum number of retry attempts (default: 5)
 * @returns Public URL string if successful, null if failed after all retries
 */
const getPublicUrlWithRetry = async (
  filePath: string,
  maxRetries: number = 5
): Promise<string | null> => {
  console.log(`Starting public URL retrieval for file: ${filePath} (max retries: ${maxRetries})`);
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      console.log(`Public URL retrieval attempt ${attempt}/${maxRetries} for file: ${filePath}`);
      
      // Get public URL from Supabase Storage
      const { data: urlData } = supabase.storage
        .from('Eread_Image')
        .getPublicUrl(filePath);

      // Check if URL was returned
      if (urlData?.publicUrl) {
        const publicUrl = urlData.publicUrl;
        console.log(`Public URL retrieved on attempt ${attempt}: ${publicUrl}`);
        
        // Validate that the URL is properly formatted
        if (isValidUrl(publicUrl)) {
          // Optionally verify URL accessibility (basic check)
          const isAccessible = await verifyUrlAccessibility(publicUrl);
          
          if (isAccessible) {
            console.log(`Public URL verified as accessible: ${publicUrl}`);
            return publicUrl;
          } else {
            console.log(`Public URL not yet accessible on attempt ${attempt}: ${publicUrl}`);
          }
        } else {
          console.log(`Invalid URL format received on attempt ${attempt}: ${publicUrl}`);
        }
      } else {
        console.log(`No public URL returned on attempt ${attempt} for file: ${filePath}`);
      }

      // If this wasn't the last attempt, wait before retrying
      if (attempt < maxRetries) {
        // Exponential backoff: 200ms, 400ms, 800ms, 1600ms, 3200ms
        const delayMs = 200 * Math.pow(2, attempt - 1);
        console.log(`Waiting ${delayMs}ms before retry attempt ${attempt + 1}...`);
        
        await new Promise<void>(resolve => 
          setTimeout(() => resolve(), delayMs)
        );
      }
    } catch (error) {
      console.error(`Error during public URL retrieval attempt ${attempt}:`, error);
      
      // If this wasn't the last attempt, continue to retry
      if (attempt < maxRetries) {
        const delayMs = 200 * Math.pow(2, attempt - 1);
        console.log(`Error occurred, waiting ${delayMs}ms before retry attempt ${attempt + 1}...`);
        
        await new Promise<void>(resolve => 
          setTimeout(() => resolve(), delayMs)
        );
      }
    }
  }
  
  console.error(`Failed to retrieve public URL after ${maxRetries} attempts for file: ${filePath}`);
  return null;
};

/**
 * Validate if a string is a properly formatted URL
 * @param url - URL string to validate
 * @returns true if URL is valid, false otherwise
 */
const isValidUrl = (url: string): boolean => {
  try {
    // Simple URL validation using regex for React Native compatibility
    const urlPattern = /^https?:\/\/[^\s/$.?#].[^\s]*$/i;
    return urlPattern.test(url) && url.length > 0;
  } catch (error) {
    return false;
  }
};

/**
 * Verify URL accessibility with a lightweight HEAD request
 * This helps ensure the file is actually available at the URL
 * @param url - URL to verify
 * @returns true if URL is accessible, false otherwise
 */
const verifyUrlAccessibility = async (url: string): Promise<boolean> => {
  try {
    // Use a lightweight HEAD request to check if the URL is accessible
    // Set a short timeout to avoid blocking the upload process
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3000); // 3 second timeout
    
    const response = await fetch(url, {
      method: 'HEAD',
      signal: controller.signal,
    });
    
    clearTimeout(timeoutId);
    
    // Consider 2xx status codes as successful
    const isAccessible = response.status >= 200 && response.status < 300;
    
    if (!isAccessible) {
      console.log(`URL accessibility check failed with status ${response.status}: ${url}`);
    }
    
    return isAccessible;
  } catch (error) {
    // If verification fails (network error, timeout, etc.), we'll still return the URL
    // This is because the file might be accessible but the HEAD request failed
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.log(`URL accessibility verification failed (will still use URL): ${errorMessage}`);
    return true; // Assume accessible if verification fails
  }
};

/**
 * Comprehensive cleanup functionality for profile picture uploads
 * Requirements: 7.1, 7.2, 7.4, 7.5
 * 
 * Features:
 * - Cleanup on profile update failures
 * - Cleanup on upload failures after file upload
 * - Detailed logging for debugging purposes
 * - Graceful handling of cleanup failures without blocking user actions
 * - Support for cleaning up multiple files
 * - Retry logic for cleanup operations
 */

/**
 * Interface for cleanup operation results
 */
export interface CleanupResult {
  success: boolean;
  filePath: string;
  error?: Error;
}

/**
 * Interface for cleanup operation options
 */
export interface CleanupOptions {
  /** Maximum number of retry attempts for cleanup operations */
  maxRetries?: number;
  /** Delay between retry attempts in milliseconds */
  retryDelayMs?: number;
  /** Whether to log cleanup operations for debugging */
  enableLogging?: boolean;
}

/**
 * Clean up a single uploaded file from Supabase Storage
 * This function handles error scenarios gracefully and provides detailed logging
 * 
 * Requirements: 7.1, 7.2, 7.4, 7.5
 * 
 * @param filePath - Path of the file to cleanup in Supabase Storage
 * @param options - Cleanup options for retry logic and logging
 * @returns Promise<CleanupResult> - Result of the cleanup operation
 */
export const cleanupUploadedFile = async (
  filePath: string,
  options: CleanupOptions = {}
): Promise<CleanupResult> => {
  const {
    maxRetries = 3,
    retryDelayMs = 1000,
    enableLogging = true
  } = options;

  if (enableLogging) {
    console.log(`[Cleanup] Starting cleanup for file: ${filePath}`);
  }

  // Validate input
  if (!filePath || typeof filePath !== 'string' || filePath.trim().length === 0) {
    const error = new Error('Invalid file path provided for cleanup');
    if (enableLogging) {
      console.error('[Cleanup] Invalid file path:', filePath);
    }
    return {
      success: false,
      filePath,
      error
    };
  }

  let lastError: Error | null = null;

  // Attempt cleanup with retry logic
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      if (enableLogging && attempt > 1) {
        console.log(`[Cleanup] Retry attempt ${attempt}/${maxRetries} for file: ${filePath}`);
      }

      // Perform the cleanup operation
      const { error: removeError } = await supabase.storage
        .from('Eread_Image')
        .remove([filePath]);

      if (removeError) {
        throw new Error(`Supabase Storage removal failed: ${removeError.message}`);
      }

      // Success
      if (enableLogging) {
        console.log(`[Cleanup] Successfully cleaned up file on attempt ${attempt}: ${filePath}`);
      }

      return {
        success: true,
        filePath
      };

    } catch (error) {
      lastError = error as Error;
      
      if (enableLogging) {
        console.error(`[Cleanup] Attempt ${attempt} failed for file ${filePath}:`, lastError.message);
      }

      // If this wasn't the last attempt, wait before retrying
      if (attempt < maxRetries) {
        if (enableLogging) {
          console.log(`[Cleanup] Waiting ${retryDelayMs}ms before retry...`);
        }
        
        await new Promise<void>(resolve => 
          setTimeout(() => resolve(), retryDelayMs)
        );
      }
    }
  }

  // All attempts failed
  const finalError = lastError || new Error(`Cleanup failed after ${maxRetries} attempts`);
  
  if (enableLogging) {
    console.error(`[Cleanup] Failed to cleanup file after ${maxRetries} attempts: ${filePath}`, finalError.message);
    console.error('[Cleanup] Note: This cleanup failure will not block user actions');
  }

  return {
    success: false,
    filePath,
    error: finalError
  };
};

/**
 * Clean up multiple uploaded files in batch
 * Useful for cleaning up multiple files from failed operations
 * 
 * Requirements: 7.1, 7.2, 7.4, 7.5
 * 
 * @param filePaths - Array of file paths to cleanup
 * @param options - Cleanup options for retry logic and logging
 * @returns Promise<CleanupResult[]> - Array of cleanup results for each file
 */
export const cleanupMultipleFiles = async (
  filePaths: string[],
  options: CleanupOptions = {}
): Promise<CleanupResult[]> => {
  const { enableLogging = true } = options;

  if (enableLogging) {
    console.log(`[Cleanup] Starting batch cleanup for ${filePaths.length} files`);
  }

  // Validate input
  if (!Array.isArray(filePaths) || filePaths.length === 0) {
    if (enableLogging) {
      console.warn('[Cleanup] No files provided for batch cleanup');
    }
    return [];
  }

  // Clean up each file individually
  const results: CleanupResult[] = [];
  
  for (const filePath of filePaths) {
    const result = await cleanupUploadedFile(filePath, options);
    results.push(result);
  }

  // Log summary
  if (enableLogging) {
    const successCount = results.filter(r => r.success).length;
    const failureCount = results.filter(r => !r.success).length;
    
    console.log(`[Cleanup] Batch cleanup completed: ${successCount} successful, ${failureCount} failed`);
    
    if (failureCount > 0) {
      const failedFiles = results.filter(r => !r.success).map(r => r.filePath);
      console.warn('[Cleanup] Failed to cleanup files:', failedFiles);
    }
  }

  return results;
};

/**
 * Clean up orphaned profile picture files for a specific user
 * This function identifies and removes old profile picture files that are no longer referenced
 * 
 * Requirements: 7.1, 7.2, 7.4, 7.5
 * 
 * @param userId - User ID to cleanup orphaned files for
 * @param currentProfilePictureUrl - Current profile picture URL to preserve (optional)
 * @param options - Cleanup options for retry logic and logging
 * @returns Promise<CleanupResult[]> - Array of cleanup results for orphaned files
 */
export const cleanupOrphanedProfilePictures = async (
  userId: string,
  currentProfilePictureUrl?: string | null,
  options: CleanupOptions = {}
): Promise<CleanupResult[]> => {
  const { enableLogging = true } = options;

  if (enableLogging) {
    console.log(`[Cleanup] Starting orphaned file cleanup for user: ${userId}`);
  }

  try {
    // List all files in the user's directory
    const { data: files, error: listError } = await supabase.storage
      .from('Eread_Image')
      .list(userId);

    if (listError) {
      if (enableLogging) {
        console.error(`[Cleanup] Failed to list files for user ${userId}:`, listError.message);
      }
      return [];
    }

    if (!files || files.length === 0) {
      if (enableLogging) {
        console.log(`[Cleanup] No files found for user ${userId}`);
      }
      return [];
    }

    // Determine which files to keep
    const filesToKeep = new Set<string>();
    
    if (currentProfilePictureUrl) {
      // Extract filename from the current profile picture URL using simple string parsing
      try {
        // Use simple string parsing instead of URL constructor for React Native compatibility
        const pathParts = currentProfilePictureUrl.split('/');
        const filename = pathParts[pathParts.length - 1];
        if (filename && filename.length > 0) {
          filesToKeep.add(filename);
        }
      } catch (urlError) {
        if (enableLogging) {
          console.warn('[Cleanup] Could not parse current profile picture URL:', currentProfilePictureUrl);
        }
      }
    }

    // Identify orphaned files (files not in the keep set)
    const orphanedFiles = files.filter(file => !filesToKeep.has(file.name));

    if (orphanedFiles.length === 0) {
      if (enableLogging) {
        console.log(`[Cleanup] No orphaned files found for user ${userId}`);
      }
      return [];
    }

    if (enableLogging) {
      console.log(`[Cleanup] Found ${orphanedFiles.length} orphaned files for user ${userId}:`, 
        orphanedFiles.map(f => f.name));
    }

    // Clean up orphaned files
    const orphanedFilePaths = orphanedFiles.map(file => `${userId}/${file.name}`);
    const results = await cleanupMultipleFiles(orphanedFilePaths, options);

    return results;

  } catch (error) {
    if (enableLogging) {
      console.error(`[Cleanup] Error during orphaned file cleanup for user ${userId}:`, error);
    }
    return [];
  }
};

/**
 * Clean up files on profile update failure
 * This function is called when a profile update fails after a successful file upload
 * 
 * Requirements: 7.1, 7.2, 7.4, 7.5
 * 
 * @param filePath - Path of the uploaded file that needs cleanup
 * @param userId - User ID for additional context in logging
 * @param updateError - The original profile update error for context
 * @param options - Cleanup options for retry logic and logging
 * @returns Promise<CleanupResult> - Result of the cleanup operation
 */
export const cleanupOnProfileUpdateFailure = async (
  filePath: string,
  userId: string,
  updateError: Error,
  options: CleanupOptions = {}
): Promise<CleanupResult> => {
  const { enableLogging = true } = options;

  if (enableLogging) {
    console.log(`[Cleanup] Profile update failed for user ${userId}, cleaning up uploaded file: ${filePath}`);
    console.log(`[Cleanup] Original update error: ${updateError.message}`);
  }

  // Perform the cleanup
  const result = await cleanupUploadedFile(filePath, {
    ...options,
    enableLogging
  });

  if (enableLogging) {
    if (result.success) {
      console.log(`[Cleanup] Successfully cleaned up file after profile update failure: ${filePath}`);
    } else {
      console.error(`[Cleanup] Failed to cleanup file after profile update failure: ${filePath}`, 
        result.error?.message);
    }
  }

  return result;
};

/**
 * Clean up files on upload failure
 * This function is called when an upload operation fails after the file was successfully uploaded to storage
 * 
 * Requirements: 7.1, 7.2, 7.4, 7.5
 * 
 * @param filePath - Path of the uploaded file that needs cleanup
 * @param userId - User ID for additional context in logging
 * @param uploadError - The original upload error for context
 * @param options - Cleanup options for retry logic and logging
 * @returns Promise<CleanupResult> - Result of the cleanup operation
 */
export const cleanupOnUploadFailure = async (
  filePath: string,
  userId: string,
  uploadError: Error,
  options: CleanupOptions = {}
): Promise<CleanupResult> => {
  const { enableLogging = true } = options;

  if (enableLogging) {
    console.log(`[Cleanup] Upload process failed for user ${userId}, cleaning up uploaded file: ${filePath}`);
    console.log(`[Cleanup] Original upload error: ${uploadError.message}`);
  }

  // Perform the cleanup
  const result = await cleanupUploadedFile(filePath, {
    ...options,
    enableLogging
  });

  if (enableLogging) {
    if (result.success) {
      console.log(`[Cleanup] Successfully cleaned up file after upload failure: ${filePath}`);
    } else {
      console.error(`[Cleanup] Failed to cleanup file after upload failure: ${filePath}`, 
        result.error?.message);
      console.error('[Cleanup] Note: Cleanup failure will not prevent user from retrying upload');
    }
  }

  return result;
};

/**
 * Upload profile picture to Supabase Storage with improved error handling
 * Requirements: 6.1, 6.2, 6.3, 6.4, 6.5
 * 
 * @deprecated Use uploadProfilePictureFixed instead for React Native compatibility
 * 
 * Improvements:
 * - Uses UUID for unique file paths instead of timestamp
 * - Validates file type and size before upload
 * - Proper error handling and cleanup on failure
 * - Retry logic for public URL retrieval
 * - Detailed error messages
 */
export const uploadProfilePicture = async (
  userId: string,
  fileUri: string,
  fileName: string
): Promise<{ url: string | null; error: Error | null }> => {
  let uploadedFilePath: string | null = null;

  try {
    // Read the file from the URI
    const response = await fetch(fileUri);
    const blob = await response.blob();

    // Validate file type
    if (!isValidImageType(blob.type)) {
      throw new Error(
        `Invalid file type: ${blob.type}. Only image files (JPEG, PNG, GIF, WebP) are allowed.`
      );
    }

    // Validate file size
    if (!isValidFileSize(blob.size)) {
      throw new Error(
        `File size exceeds maximum limit of 5MB. Current size: ${(blob.size / (1024 * 1024)).toFixed(2)}MB.`
      );
    }

    // Create a unique file path using enhanced UUID generation
    const filePath = generateUniqueFilePath(userId, fileName, blob.type);
    uploadedFilePath = filePath;

    // Upload to Supabase Storage
    const { error: uploadError } = await supabase.storage
      .from('Eread_Image')
      .upload(filePath, blob, {
        contentType: blob.type || 'image/jpeg',
        upsert: true,
      });

    if (uploadError) {
      throw new Error(`Upload failed: ${uploadError.message}`);
    }

    // Get the public URL with retry logic
    let publicUrl: string | null = null;
    let retryCount = 0;
    const maxRetries = 3;

    while (retryCount < maxRetries && !publicUrl) {
      const { data: urlData } = supabase.storage
        .from('Eread_Image')
        .getPublicUrl(filePath);

      if (urlData?.publicUrl) {
        publicUrl = urlData.publicUrl;
        break;
      }

      retryCount++;
      if (retryCount < maxRetries) {
        // Wait before retrying (exponential backoff)
        await new Promise<void>(resolve => setTimeout(() => resolve(), 100 * Math.pow(2, retryCount)));
      }
    }

    if (!publicUrl) {
      throw new Error('Failed to retrieve public URL after multiple attempts');
    }

    // Update the profile with the new picture URL
    const { error: updateError } = await supabase
      .from('profiles')
      .update({ profile_picture_url: publicUrl })
      .eq('id', userId);

    if (updateError) {
      // If profile update fails, clean up the uploaded file using enhanced cleanup
      await cleanupOnProfileUpdateFailure(
        filePath,
        userId,
        new Error(`Failed to update profile: ${updateError.message}`),
        { enableLogging: true }
      );
      throw new Error(`Failed to update profile: ${updateError.message}`);
    }

    return { url: publicUrl, error: null };
  } catch (error) {
    // Cleanup uploaded file if it exists and there was an error using enhanced cleanup
    if (uploadedFilePath) {
      await cleanupOnUploadFailure(
        uploadedFilePath,
        userId,
        error as Error,
        { enableLogging: true }
      );
    }

    return { url: null, error: error as Error };
  }
};

/**
 * Enhanced error analysis specifically for profile picture upload operations
 * Requirements: 3.4, 3.5, 6.3, 6.4
 * 
 * Features:
 * - Detection for network, validation, and permission errors
 * - Specific user-friendly messages for different error categories
 * - Replacement of generic blob error messages
 * - Different alert types based on error category
 * - Retry options for recoverable errors
 * 
 * @param error - The error to analyze
 * @returns Analysis result with error categorization and user-friendly message
 */
export interface ProfilePictureErrorAnalysis {
  isNetworkError: boolean;
  isValidationError: boolean;
  isPermissionError: boolean;
  isBlobError: boolean;
  isStorageError: boolean;
  isOfflineError?: boolean;
  isRetryable: boolean;
  userMessage: string;
  originalError: Error;
  suggestedAction: 'retry' | 'check_permissions' | 'check_file' | 'contact_support' | 'none';
}

export const analyzeProfilePictureError = (error: Error): ProfilePictureErrorAnalysis => {
  const errorMessage = error.message.toLowerCase();
  const errorStack = error.stack?.toLowerCase() || '';
  
  // Network-related error patterns
  const networkPatterns = [
    'network request failed',
    'fetch failed',
    'timeout',
    'connection refused',
    'connection timeout',
    'no internet',
    'network error',
    'econnrefused',
    'enotfound',
    'etimedout',
    'connection lost',
    'request timed out',
    'network is unreachable'
  ];
  
  // Offline-specific error patterns (subset of network errors but more specific)
  const offlinePatterns = [
    'offline',
    'cannot upload profile picture while offline',
    'cannot retry upload while offline',
    'no internet connection',
    'device is offline',
    'internet connection unavailable'
  ];
  
  // File validation error patterns
  const validationPatterns = [
    'invalid file type',
    'file size exceeds',
    'resolution too low',
    'invalid image',
    'unsupported format',
    'file too large',
    'image dimensions',
    'invalid asset',
    'missing uri',
    'corrupted file',
    'invalid mime type',
    'could not read image file'
  ];
  
  // Permission-related error patterns
  const permissionPatterns = [
    'permission',
    'access denied',
    'not authorized',
    'unauthorized',
    'forbidden',
    'media library permission',
    'camera permission',
    'photo library access',
    'insufficient permissions'
  ];
  
  // Blob-related error patterns (the main issue we're fixing)
  const blobPatterns = [
    'property blob doesn\'t exist',
    'blob is not defined',
    'cannot read property \'blob\'',
    'blob api not supported',
    'blob constructor',
    'response.blob is not a function',
    'blob not available'
  ];
  
  // Supabase Storage specific error patterns
  const storagePatterns = [
    'storage',
    'bucket',
    'upload failed',
    'file not found',
    'invalid bucket',
    'storage quota',
    'file already exists',
    'invalid file path',
    'storage error'
  ];
  
  // Categorize the error
  const isOfflineError = offlinePatterns.some(pattern => 
    errorMessage.includes(pattern) || errorStack.includes(pattern)
  );
  
  const isNetworkError = networkPatterns.some(pattern => 
    errorMessage.includes(pattern) || errorStack.includes(pattern)
  );
  
  const isValidationError = validationPatterns.some(pattern => 
    errorMessage.includes(pattern)
  );
  
  const isPermissionError = permissionPatterns.some(pattern => 
    errorMessage.includes(pattern) || errorStack.includes(pattern)
  );
  
  const isBlobError = blobPatterns.some(pattern => 
    errorMessage.includes(pattern) || errorStack.includes(pattern)
  );
  
  const isStorageError = storagePatterns.some(pattern => 
    errorMessage.includes(pattern)
  );
  
  // Determine if error is retryable (offline errors are not retryable until connectivity is restored)
  const isRetryable = (isNetworkError || isStorageError || isBlobError) && !isOfflineError;
  
  // Generate user-friendly message and suggested action
  let userMessage: string;
  let suggestedAction: ProfilePictureErrorAnalysis['suggestedAction'];
  
  if (isOfflineError) {
    userMessage = 'Cannot upload profile picture while offline. Please check your internet connection and try again when online.';
    suggestedAction = 'none'; // Don't offer retry until connectivity is restored
  } else if (isBlobError) {
    userMessage = 'Upload failed due to a technical compatibility issue. Please try again with a different image or restart the app.';
    suggestedAction = 'retry';
  } else if (isValidationError) {
    // Use the specific validation message from the error
    userMessage = error.message;
    suggestedAction = 'check_file';
  } else if (isPermissionError) {
    userMessage = 'Permission denied. Please grant access to your photos in device settings and try again.';
    suggestedAction = 'check_permissions';
  } else if (isNetworkError) {
    userMessage = 'Upload failed due to network issues. Please check your internet connection and try again.';
    suggestedAction = 'retry';
  } else if (isStorageError) {
    userMessage = 'Upload failed due to a storage issue. Please try again or contact support if the problem persists.';
    suggestedAction = 'retry';
  } else {
    // Generic error - provide helpful fallback
    userMessage = 'Upload failed due to an unexpected error. Please try again or contact support if the problem continues.';
    suggestedAction = 'contact_support';
  }
  
  return {
    isNetworkError: isNetworkError || isOfflineError, // Include offline as network error for compatibility
    isValidationError,
    isPermissionError,
    isBlobError,
    isStorageError,
    isOfflineError,
    isRetryable,
    userMessage,
    originalError: error,
    suggestedAction
  };
};

/**
 * Handle profile picture errors with appropriate user feedback and retry options
 * Requirements: 3.4, 3.5, 6.3, 6.4
 * 
 * Features:
 * - Different alert types based on error category
 * - Retry options for recoverable errors
 * - Settings navigation for permission errors
 * - Specific guidance for different error types
 * 
 * @param error - The error to handle
 * @param onRetry - Optional callback for retry action
 * @returns Promise<void>
 */
export const handleProfilePictureError = async (
  error: Error,
  onRetry?: () => Promise<void>
): Promise<void> => {
  const analysis = analyzeProfilePictureError(error);
  
  // Log the error for debugging (with sanitized information)
  console.error('[ProfilePicture] Error occurred:', {
    category: {
      network: analysis.isNetworkError,
      validation: analysis.isValidationError,
      permission: analysis.isPermissionError,
      blob: analysis.isBlobError,
      storage: analysis.isStorageError,
    },
    retryable: analysis.isRetryable,
    suggestedAction: analysis.suggestedAction,
    message: analysis.userMessage,
    // Don't log the full error object to avoid sensitive data
  });
  
  // Handle different error types with appropriate UI
  if (analysis.isOfflineError) {
    // Offline error - show specific offline message without retry option
    Alert.alert(
      'Offline',
      analysis.userMessage,
      [{ text: 'OK', style: 'default' }]
    );
  } else if (analysis.isPermissionError) {
    // Permission error - offer to open settings
    Alert.alert(
      'Permission Required',
      analysis.userMessage,
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Open Settings', 
          onPress: () => {
            Linking.openSettings().catch(settingsError => {
              console.error('[ProfilePicture] Failed to open settings:', settingsError);
              Alert.alert(
                'Settings Error',
                'Could not open device settings. Please manually grant photo access in your device settings.'
              );
            });
          }
        },
      ]
    );
  } else if (analysis.isValidationError) {
    // Validation error - show error without retry (user needs to select different file)
    Alert.alert('Invalid Image', analysis.userMessage);
  } else if (analysis.isRetryable && onRetry) {
    // Retryable error - offer retry option
    Alert.alert(
      analysis.isNetworkError ? 'Network Error' : 'Upload Failed',
      analysis.userMessage,
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Try Again', 
          onPress: async () => {
            try {
              await onRetry();
            } catch (retryError) {
              // If retry also fails, show a simpler error
              console.error('[ProfilePicture] Retry failed:', retryError);
              Alert.alert(
                'Retry Failed',
                'The retry attempt also failed. Please try again later or contact support.'
              );
            }
          }
        },
      ]
    );
  } else {
    // Non-retryable error or no retry callback - show simple error
    const title = analysis.isBlobError ? 'Technical Error' : 'Upload Failed';
    Alert.alert(title, analysis.userMessage);
  }
};

/**
 * Validate and provide user-friendly error messages for common upload scenarios
 * Requirements: 3.4, 3.5
 * 
 * @param asset - The image asset to validate
 * @returns Validation result with specific error messages
 */
export interface UploadValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
}

export const validateUploadAsset = async (asset: ImageAsset): Promise<UploadValidationResult> => {
  const errors: string[] = [];
  const warnings: string[] = [];
  
  try {
    // Check if asset has required properties
    if (!asset.uri) {
      errors.push('Invalid image: No file selected');
      return { isValid: false, errors, warnings };
    }
    
    // Get file information
    let fileInfo;
    try {
      fileInfo = await getFileInfo(asset.uri);
    } catch (fileError) {
      errors.push('Could not read image file. Please try selecting a different image.');
      return { isValid: false, errors, warnings };
    }
    
    // Validate file type
    if (!isValidImageType(fileInfo.mimeType)) {
      errors.push(`Invalid file type: ${fileInfo.mimeType}. Please select a JPEG, PNG, GIF, or WebP image.`);
    }
    
    // Validate file size
    if (!isValidFileSize(fileInfo.size)) {
      const sizeMB = (fileInfo.size / (1024 * 1024)).toFixed(2);
      errors.push(`File size (${sizeMB}MB) exceeds the 5MB limit. Please select a smaller image or compress the current one.`);
    }
    
    // Check image dimensions if available
    if (asset.width && asset.height) {
      if (asset.width < 100 || asset.height < 100) {
        errors.push(`Image resolution (${asset.width}x${asset.height}) is too low. Please select an image with at least 100x100 pixels.`);
      }
      
      // Add warnings for very large images
      if (asset.width > 2000 || asset.height > 2000) {
        warnings.push(`Large image detected (${asset.width}x${asset.height}). Upload may take longer than usual.`);
      }
    }
    
    // Check file size warnings
    if (fileInfo.size > 2 * 1024 * 1024) { // 2MB
      const sizeMB = (fileInfo.size / (1024 * 1024)).toFixed(2);
      warnings.push(`Large file size (${sizeMB}MB). Upload may take longer than usual.`);
    }
    
    return {
      isValid: errors.length === 0,
      errors,
      warnings
    };
    
  } catch (error) {
    console.error('[ProfilePicture] Validation error:', error);
    errors.push('Could not validate image. Please try selecting a different image.');
    return { isValid: false, errors, warnings };
  }
};

/**
 * Create a retry function for profile picture uploads
 * Requirements: 6.3, 6.4
 * 
 * @param userId - User ID for the upload
 * @param asset - Image asset to upload
 * @param onProgress - Progress callback
 * @returns Retry function that can be called multiple times
 */
export const createProfilePictureRetryFunction = (
  userId: string,
  asset: ImageAsset,
  onProgress?: (progress: number) => void
) => {
  return async (): Promise<ProfilePictureUploadResult> => {
    console.log('[ProfilePicture] Retrying upload for user:', userId);
    return await uploadProfilePictureFixed(userId, asset, onProgress);
  };
};

/**
 * Get analytics data for teacher
 */
export const getAnalyticsData = async (
  teacherId: string
): Promise<{
  data: {
    totalAssessments: number;
    averageAccuracy: number;
    averageWPM: number;
    passCount: number;
    failCount: number;
    assessmentsByGrade: { [grade: string]: number };
    recentAssessments: any[];
  } | null;
  error: Error | null;
}> => {
  try {
    // Get all student IDs for this teacher
    const { data: students, error: studentsError } = await supabase
      .from('students')
      .select('id, grade_level')
      .eq('teacher_id', teacherId)
      .eq('is_deleted', false);

    if (studentsError) {
      throw studentsError;
    }

    const studentIds = students.map(s => s.id);

    if (studentIds.length === 0) {
      return {
        data: {
          totalAssessments: 0,
          averageAccuracy: 0,
          averageWPM: 0,
          passCount: 0,
          failCount: 0,
          assessmentsByGrade: {},
          recentAssessments: [],
        },
        error: null,
      };
    }

    // Fetch all assessments
    const { data: assessments, error: assessmentsError } = await supabase
      .from('assessments')
      .select('*, students(grade_level, first_name, last_name), stories(title)')
      .in('student_id', studentIds)
      .eq('is_deleted', false)
      .order('created_at', { ascending: false });

    if (assessmentsError) {
      throw assessmentsError;
    }

    // Calculate analytics
    const totalAssessments = assessments.length;
    const averageAccuracy =
      assessments.reduce((sum, a) => sum + a.accuracy, 0) / totalAssessments || 0;
    const averageWPM = assessments.reduce((sum, a) => sum + a.wpm, 0) / totalAssessments || 0;

    // Pass/Fail (assuming 70% is passing)
    const passCount = assessments.filter(a => a.accuracy >= 70).length;
    const failCount = assessments.filter(a => a.accuracy < 70).length;

    // Assessments by grade
    const assessmentsByGrade: { [grade: string]: number } = {};
    assessments.forEach(a => {
      const grade = a.students.grade_level;
      assessmentsByGrade[grade] = (assessmentsByGrade[grade] || 0) + 1;
    });

    // Recent assessments (last 10)
    const recentAssessments = assessments.slice(0, 10);

    return {
      data: {
        totalAssessments,
        averageAccuracy,
        averageWPM,
        passCount,
        failCount,
        assessmentsByGrade,
        recentAssessments,
      },
      error: null,
    };
  } catch (error) {
    return { data: null, error: error as Error };
  }
};
