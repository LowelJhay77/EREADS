/**
 * Audio validation utilities for reading assessment recordings
 * Provides comprehensive validation for audio files including format, size, and quality
 * 
 * **Validates: Requirements 9.1, 9.2, 9.3, 9.4, 9.5**
 */

import * as FileSystem from 'expo-file-system/legacy';

// Supported audio MIME types for Azure Speech Service
const SUPPORTED_AUDIO_TYPES = [
  'audio/m4a',
  'audio/x-m4a',
  'audio/mp4',
  'audio/wav',
  'audio/wave',
  'audio/x-wav',
  'audio/mpeg',
  'audio/mp3',
  'audio/ogg',
  'audio/flac',
] as const;

// Supported audio file extensions
const SUPPORTED_AUDIO_EXTENSIONS = [
  'm4a',
  'mp4',
  'wav',
  'wave',
  'mp3',
  'mpeg',
  'ogg',
  'flac',
] as const;

// File size limit: 25MB (Azure Speech Service limit)
const MAX_AUDIO_FILE_SIZE = 25 * 1024 * 1024; // 25MB

// Minimum file size to ensure audio is not empty (10KB)
const MIN_AUDIO_FILE_SIZE = 10 * 1024; // 10KB

// Maximum recording duration in seconds (5 minutes)
const MAX_RECORDING_DURATION = 300; // 5 minutes

// Minimum recording duration in seconds (1 second)
const MIN_RECORDING_DURATION = 1; // 1 second

/**
 * Audio file information interface
 */
export interface AudioFileInfo {
  size: number;
  mimeType: string;
  exists: boolean;
  uri: string;
  extension: string;
  duration?: number;
}

/**
 * Audio validation result interface
 */
export interface AudioValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  fileInfo?: AudioFileInfo;
  needsCompression?: boolean;
}

/**
 * Gets audio file information using React Native compatible methods
 * @param uri - Audio file URI
 * @returns Promise<AudioFileInfo> - Audio file information
 * @throws Error with specific message if file operations fail
 */
export const getAudioFileInfo = async (uri: string): Promise<AudioFileInfo> => {
  try {
    // Validate URI parameter
    if (!uri || typeof uri !== 'string') {
      throw new Error('Invalid audio file URI: URI must be a non-empty string');
    }

    // Use FileSystem.getInfoAsync to check file existence and get size
    const fileInfo = await FileSystem.getInfoAsync(uri);
    
    if (!fileInfo.exists) {
      throw new Error(`Audio file does not exist at URI: ${uri}`);
    }

    // Get file size from FileSystem info
    const fileSize = fileInfo.size || 0;
    
    if (fileSize <= 0) {
      throw new Error('Invalid audio file: File appears to be empty or corrupted');
    }

    // Determine MIME type and extension from URI
    const extension = getAudioExtensionFromUri(uri);
    const mimeType = getAudioMimeTypeFromExtension(extension);
    
    return {
      size: fileSize,
      mimeType,
      exists: fileInfo.exists,
      uri,
      extension,
    };
  } catch (error) {
    if (error instanceof Error) {
      // Re-throw our custom errors as-is
      if (error.message.includes('Invalid audio file URI') || 
          error.message.includes('Audio file does not exist') ||
          error.message.includes('Invalid audio file: File appears to be empty')) {
        throw error;
      }
      
      // Handle FileSystem API errors
      if (error.message.includes('permission') || error.message.includes('access')) {
        throw new Error(`Permission denied: Cannot access audio file at ${uri}. Please check file permissions.`);
      }
      
      if (error.message.includes('network') || error.message.includes('timeout')) {
        throw new Error(`Network error: Cannot access audio file at ${uri}. Please check your connection.`);
      }
      
      // Generic FileSystem error
      throw new Error(`Failed to get audio file information: ${error.message}`);
    }
    
    // Fallback for non-Error objects
    throw new Error(`Failed to get audio file information for URI: ${uri}`);
  }
};

/**
 * Gets audio file extension from URI or filename
 * @param uri - Audio file URI or filename
 * @returns File extension without dot (lowercase)
 */
export const getAudioExtensionFromUri = (uri: string): string => {
  // Remove query parameters and fragments
  const cleanUri = uri.split('?')[0].split('#')[0];
  const parts = cleanUri.split('.');
  
  if (parts.length <= 1) {
    return 'm4a'; // Default for iOS recordings
  }
  
  const extension = parts.pop()?.toLowerCase() || 'm4a';
  return extension;
};

/**
 * Gets MIME type from audio file extension
 * @param extension - File extension (without dot)
 * @returns MIME type string
 */
export const getAudioMimeTypeFromExtension = (extension: string): string => {
  const mimeTypeMap: { [key: string]: string } = {
    'm4a': 'audio/m4a',
    'mp4': 'audio/mp4',
    'wav': 'audio/wav',
    'wave': 'audio/wav',
    'mp3': 'audio/mpeg',
    'mpeg': 'audio/mpeg',
    'ogg': 'audio/ogg',
    'flac': 'audio/flac',
  };
  
  return mimeTypeMap[extension.toLowerCase()] || 'audio/m4a';
};

/**
 * Validates if the audio format is supported by Azure Speech Service
 * @param mimeType - MIME type to validate
 * @param extension - File extension to validate
 * @returns true if valid audio format, false otherwise
 */
export const isValidAudioFormat = (mimeType: string, extension: string): boolean => {
  const isMimeTypeSupported = SUPPORTED_AUDIO_TYPES.includes(mimeType as any);
  const isExtensionSupported = SUPPORTED_AUDIO_EXTENSIONS.includes(extension.toLowerCase() as any);
  
  return isMimeTypeSupported || isExtensionSupported;
};

/**
 * Validates if the audio file size is within allowed limits
 * @param fileSize - File size in bytes
 * @returns true if file size is valid, false otherwise
 */
export const isValidAudioFileSize = (fileSize: number): boolean => {
  return fileSize >= MIN_AUDIO_FILE_SIZE && fileSize <= MAX_AUDIO_FILE_SIZE;
};

/**
 * Checks if audio file needs compression
 * @param fileSize - File size in bytes
 * @returns true if file should be compressed, false otherwise
 */
export const needsCompression = (fileSize: number): boolean => {
  // Recommend compression if file is larger than 20MB
  const COMPRESSION_THRESHOLD = 20 * 1024 * 1024; // 20MB
  return fileSize > COMPRESSION_THRESHOLD;
};

/**
 * Validates audio recording duration
 * @param duration - Recording duration in seconds
 * @returns true if duration is valid, false otherwise
 */
export const isValidRecordingDuration = (duration?: number): boolean => {
  if (duration === undefined || duration === null) {
    return true; // Duration is optional
  }
  
  return duration >= MIN_RECORDING_DURATION && duration <= MAX_RECORDING_DURATION;
};

/**
 * Estimates audio quality based on file size and duration
 * @param fileSize - File size in bytes
 * @param duration - Recording duration in seconds (optional)
 * @returns Quality assessment: 'high', 'medium', 'low', or 'unknown'
 */
export const estimateAudioQuality = (fileSize: number, duration?: number): 'high' | 'medium' | 'low' | 'unknown' => {
  if (!duration || duration <= 0) {
    return 'unknown';
  }
  
  // Calculate bitrate (bits per second)
  const bitrate = (fileSize * 8) / duration;
  
  // Quality thresholds (approximate)
  // High quality: > 128 kbps
  // Medium quality: 64-128 kbps
  // Low quality: < 64 kbps
  const HIGH_QUALITY_BITRATE = 128000; // 128 kbps
  const MEDIUM_QUALITY_BITRATE = 64000; // 64 kbps
  
  if (bitrate >= HIGH_QUALITY_BITRATE) {
    return 'high';
  } else if (bitrate >= MEDIUM_QUALITY_BITRATE) {
    return 'medium';
  } else {
    return 'low';
  }
};

/**
 * Validates an audio file comprehensively
 * @param uri - Audio file URI
 * @param duration - Recording duration in seconds (optional)
 * @returns Promise<AudioValidationResult> - Validation result with detailed errors and warnings
 */
export const validateAudioFile = async (
  uri: string,
  duration?: number
): Promise<AudioValidationResult> => {
  const errors: string[] = [];
  const warnings: string[] = [];
  
  try {
    // Get audio file information
    const fileInfo = await getAudioFileInfo(uri);
    
    // Validate audio format
    if (!isValidAudioFormat(fileInfo.mimeType, fileInfo.extension)) {
      errors.push(
        `Unsupported audio format: ${fileInfo.extension.toUpperCase()}. ` +
        `Supported formats: M4A, WAV, MP3, OGG, FLAC. ` +
        `Please record again or convert the file.`
      );
    }
    
    // Validate file size
    if (!isValidAudioFileSize(fileInfo.size)) {
      if (fileInfo.size < MIN_AUDIO_FILE_SIZE) {
        errors.push(
          `Audio file is too small (${formatAudioFileSize(fileInfo.size)}). ` +
          `The recording may be empty or corrupted. Please record again.`
        );
      } else if (fileInfo.size > MAX_AUDIO_FILE_SIZE) {
        errors.push(
          `Audio file is too large (${formatAudioFileSize(fileInfo.size)}). ` +
          `Maximum size: 25MB. Please record a shorter passage.`
        );
      }
    }
    
    // Check if compression is recommended
    const shouldCompress = needsCompression(fileInfo.size);
    if (shouldCompress && fileInfo.size <= MAX_AUDIO_FILE_SIZE) {
      warnings.push(
        `Large audio file (${formatAudioFileSize(fileInfo.size)}). ` +
        `Compression is recommended to reduce upload time.`
      );
    }
    
    // Validate recording duration if provided
    if (duration !== undefined) {
      if (!isValidRecordingDuration(duration)) {
        if (duration < MIN_RECORDING_DURATION) {
          errors.push(
            `Recording is too short (${duration.toFixed(1)}s). ` +
            `Minimum duration: ${MIN_RECORDING_DURATION}s. Please record again.`
          );
        } else if (duration > MAX_RECORDING_DURATION) {
          errors.push(
            `Recording is too long (${formatDuration(duration)}). ` +
            `Maximum duration: ${formatDuration(MAX_RECORDING_DURATION)}. ` +
            `Please record a shorter passage.`
          );
        }
      }
      
      // Estimate audio quality
      const quality = estimateAudioQuality(fileInfo.size, duration);
      if (quality === 'low') {
        warnings.push(
          `Low audio quality detected. This may affect pronunciation assessment accuracy. ` +
          `For best results, record in a quiet environment with the device close to the speaker.`
        );
      }
    }
    
    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      fileInfo: {
        ...fileInfo,
        duration,
      },
      needsCompression: shouldCompress,
    };
  } catch (error) {
    // Handle file access errors
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
    errors.push(errorMessage);
    
    return {
      isValid: false,
      errors,
      warnings,
      needsCompression: false,
    };
  }
};

/**
 * Formats audio file size for display
 * @param bytes - File size in bytes
 * @returns Formatted file size string
 */
export const formatAudioFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 Bytes';
  
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

/**
 * Formats duration for display
 * @param seconds - Duration in seconds
 * @returns Formatted duration string (e.g., "2m 30s" or "45s")
 */
export const formatDuration = (seconds: number): string => {
  if (seconds < 60) {
    return `${Math.round(seconds)}s`;
  }
  
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.round(seconds % 60);
  
  if (remainingSeconds === 0) {
    return `${minutes}m`;
  }
  
  return `${minutes}m ${remainingSeconds}s`;
};

/**
 * Constants for external use
 */
export const AUDIO_VALIDATION_CONSTANTS = {
  MAX_AUDIO_FILE_SIZE,
  MIN_AUDIO_FILE_SIZE,
  MAX_RECORDING_DURATION,
  MIN_RECORDING_DURATION,
  SUPPORTED_AUDIO_TYPES,
  SUPPORTED_AUDIO_EXTENSIONS,
} as const;
