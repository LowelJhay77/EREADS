/**
 * File validation utilities for profile picture upload
 * Provides comprehensive validation for image files including type, size, and dimensions
 */

import * as FileSystem from 'expo-file-system/legacy';

// Supported image MIME types
const SUPPORTED_IMAGE_TYPES = [
  'image/jpeg',
  'image/jpg', 
  'image/png',
  'image/gif',
  'image/webp'
] as const;

// File size limit: 5MB in bytes
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

// Minimum image dimensions
const MIN_IMAGE_WIDTH = 100;
const MIN_IMAGE_HEIGHT = 100;

/**
 * File information interface returned by getFileInfo
 */
export interface FileInfo {
  size: number;
  mimeType: string;
  exists: boolean;
  uri: string;
}

/**
 * Gets file information using React Native compatible methods
 * Uses expo-file-system instead of fetch/blob for React Native compatibility
 * @param uri - File URI to get information for
 * @returns Promise<FileInfo> - File information including size, MIME type, and existence
 * @throws Error with specific message if file operations fail
 */
export const getFileInfo = async (uri: string): Promise<FileInfo> => {
  try {
    // Validate URI parameter
    if (!uri || typeof uri !== 'string') {
      throw new Error('Invalid file URI: URI must be a non-empty string');
    }

    // Use FileSystem.getInfoAsync to check file existence and get size
    const fileInfo = await FileSystem.getInfoAsync(uri);
    
    if (!fileInfo.exists) {
      throw new Error(`File does not exist at URI: ${uri}`);
    }

    // Get file size from FileSystem info
    const fileSize = fileInfo.size || 0;
    
    if (fileSize <= 0) {
      throw new Error('Invalid file: File appears to be empty or corrupted');
    }

    // Determine MIME type from file extension or URI
    const mimeType = getMimeTypeFromUri(uri);
    
    return {
      size: fileSize,
      mimeType,
      exists: fileInfo.exists,
      uri,
    };
  } catch (error) {
    // Handle specific error types with descriptive messages
    if (error instanceof Error) {
      // Re-throw our custom errors as-is
      if (error.message.includes('Invalid file URI') || 
          error.message.includes('File does not exist') ||
          error.message.includes('Invalid file: File appears to be empty')) {
        throw error;
      }
      
      // Handle FileSystem API errors
      if (error.message.includes('permission') || error.message.includes('access')) {
        throw new Error(`Permission denied: Cannot access file at ${uri}. Please check file permissions.`);
      }
      
      if (error.message.includes('network') || error.message.includes('timeout')) {
        throw new Error(`Network error: Cannot access file at ${uri}. Please check your connection.`);
      }
      
      // Generic FileSystem error
      throw new Error(`Failed to get file information: ${error.message}`);
    }
    
    // Fallback for non-Error objects
    throw new Error(`Failed to get file information for URI: ${uri}`);
  }
};

/**
 * Determines MIME type from file URI or filename
 * @param uri - File URI or filename
 * @returns MIME type string
 */
export const getMimeTypeFromUri = (uri: string): string => {
  // Remove query parameters and fragments
  const cleanUri = uri.split('?')[0].split('#')[0];
  const extension = cleanUri.split('.').pop()?.toLowerCase();
  
  const mimeTypeMap: { [key: string]: string } = {
    'jpg': 'image/jpeg',
    'jpeg': 'image/jpeg',
    'png': 'image/png',
    'gif': 'image/gif',
    'webp': 'image/webp',
    // Common non-image types that should be detected
    'pdf': 'application/pdf',
    'txt': 'text/plain',
    'doc': 'application/msword',
    'docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  };
  
  return mimeTypeMap[extension || ''] || 'application/octet-stream';
};

/**
 * Validates if the file type is a supported image format
 * @param mimeType - MIME type to validate
 * @returns true if valid image type, false otherwise
 */
export const isValidImageType = (mimeType: string): boolean => {
  return SUPPORTED_IMAGE_TYPES.includes(mimeType as any);
};

/**
 * Validates if the file size is within the allowed limit
 * @param fileSize - File size in bytes
 * @returns true if file size is valid, false otherwise
 */
export const isValidFileSize = (fileSize: number): boolean => {
  return fileSize > 0 && fileSize <= MAX_FILE_SIZE;
};

/**
 * Validates image dimensions meet minimum requirements
 * @param width - Image width in pixels
 * @param height - Image height in pixels
 * @returns true if dimensions are valid, false otherwise
 */
export const validateImageDimensions = (width?: number, height?: number): boolean => {
  if (!width || !height) {
    return false;
  }
  
  return width >= MIN_IMAGE_WIDTH && height >= MIN_IMAGE_HEIGHT;
};

/**
 * Comprehensive file validation result interface
 */
export interface FileValidationResult {
  isValid: boolean;
  errors: string[];
  fileInfo?: {
    size: number;
    mimeType: string;
    dimensions?: {
      width: number;
      height: number;
    };
  };
}

/**
 * Validates an image file comprehensively
 * @param uri - File URI
 * @param fileSize - File size in bytes
 * @param width - Image width (optional)
 * @param height - Image height (optional)
 * @returns Validation result with detailed error messages
 */
export const validateImageFile = (
  uri: string,
  fileSize: number,
  width?: number,
  height?: number
): FileValidationResult => {
  const errors: string[] = [];
  const mimeType = getMimeTypeFromUri(uri);
  
  // Validate file type
  if (!isValidImageType(mimeType)) {
    errors.push(
      `Invalid file type: ${mimeType}. Please select a JPEG, PNG, GIF, or WebP image.`
    );
  }
  
  // Validate file size
  if (!isValidFileSize(fileSize)) {
    if (fileSize <= 0) {
      errors.push('Invalid file: File appears to be empty or corrupted.');
    } else {
      const fileSizeMB = (fileSize / (1024 * 1024)).toFixed(2);
      errors.push(
        `File size exceeds 5MB limit. Current size: ${fileSizeMB}MB. Please select a smaller image.`
      );
    }
  }
  
  // Validate image dimensions if provided
  if (width !== undefined && height !== undefined) {
    if (!validateImageDimensions(width, height)) {
      errors.push(
        `Image resolution too low. Minimum required: ${MIN_IMAGE_WIDTH}x${MIN_IMAGE_HEIGHT} pixels. ` +
        `Current: ${width}x${height} pixels. Please select a higher quality image.`
      );
    }
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    fileInfo: {
      size: fileSize,
      mimeType,
      dimensions: width && height ? { width, height } : undefined,
    },
  };
};

/**
 * Gets file extension from MIME type
 * @param mimeType - MIME type string
 * @returns File extension without dot
 */
export const getFileExtensionFromMimeType = (mimeType: string): string => {
  const extensionMap: { [key: string]: string } = {
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/png': 'png',
    'image/gif': 'gif',
    'image/webp': 'webp',
  };
  
  return extensionMap[mimeType] || 'jpg';
};

/**
 * Gets file extension from filename or URI
 * @param filename - Filename or URI
 * @returns File extension without dot
 */
export const getFileExtension = (filename: string): string => {
  // Remove query parameters and fragments
  const cleanFilename = filename.split('?')[0].split('#')[0];
  const parts = cleanFilename.split('.');
  
  // If there's no extension or only one part, return default
  if (parts.length <= 1) {
    return 'jpg';
  }
  
  const extension = parts.pop()?.toLowerCase();
  return extension || 'jpg';
};

/**
 * Formats file size for display
 * @param bytes - File size in bytes
 * @returns Formatted file size string
 */
export const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 Bytes';
  
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

/**
 * Constants for external use
 */
export const FILE_VALIDATION_CONSTANTS = {
  MAX_FILE_SIZE,
  MIN_IMAGE_WIDTH,
  MIN_IMAGE_HEIGHT,
  SUPPORTED_IMAGE_TYPES,
} as const;