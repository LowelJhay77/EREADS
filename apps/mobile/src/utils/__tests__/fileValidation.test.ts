// Mock expo-file-system before importing
jest.mock('expo-file-system', () => ({
  getInfoAsync: jest.fn(),
}));

import * as FileSystem from 'expo-file-system';
import {
  getMimeTypeFromUri,
  isValidImageType,
  isValidFileSize,
  validateImageDimensions,
  validateImageFile,
  getFileExtensionFromMimeType,
  getFileExtension,
  formatFileSize,
  getFileInfo,
  FILE_VALIDATION_CONSTANTS,
} from '../fileValidation';

describe('fileValidation', () => {
  describe('getMimeTypeFromUri', () => {
    it('should return correct MIME type for JPEG files', () => {
      expect(getMimeTypeFromUri('photo.jpg')).toBe('image/jpeg');
      expect(getMimeTypeFromUri('photo.jpeg')).toBe('image/jpeg');
      expect(getMimeTypeFromUri('/path/to/photo.JPG')).toBe('image/jpeg');
    });

    it('should return correct MIME type for PNG files', () => {
      expect(getMimeTypeFromUri('photo.png')).toBe('image/png');
      expect(getMimeTypeFromUri('/path/to/photo.PNG')).toBe('image/png');
    });

    it('should return correct MIME type for GIF files', () => {
      expect(getMimeTypeFromUri('photo.gif')).toBe('image/gif');
      expect(getMimeTypeFromUri('/path/to/photo.GIF')).toBe('image/gif');
    });

    it('should return correct MIME type for WebP files', () => {
      expect(getMimeTypeFromUri('photo.webp')).toBe('image/webp');
      expect(getMimeTypeFromUri('/path/to/photo.WEBP')).toBe('image/webp');
    });

    it('should default to application/octet-stream for unknown extensions', () => {
      expect(getMimeTypeFromUri('photo.unknown')).toBe('application/octet-stream');
      expect(getMimeTypeFromUri('photo')).toBe('application/octet-stream');
      expect(getMimeTypeFromUri('')).toBe('application/octet-stream');
    });

    it('should detect common non-image types', () => {
      expect(getMimeTypeFromUri('document.pdf')).toBe('application/pdf');
      expect(getMimeTypeFromUri('file.txt')).toBe('text/plain');
    });

    it('should handle file URIs with query parameters', () => {
      expect(getMimeTypeFromUri('photo.png?v=123')).toBe('image/png');
    });
  });

  describe('isValidImageType', () => {
    it('should return true for supported image types', () => {
      expect(isValidImageType('image/jpeg')).toBe(true);
      expect(isValidImageType('image/jpg')).toBe(true);
      expect(isValidImageType('image/png')).toBe(true);
      expect(isValidImageType('image/gif')).toBe(true);
      expect(isValidImageType('image/webp')).toBe(true);
    });

    it('should return false for unsupported image types', () => {
      expect(isValidImageType('image/bmp')).toBe(false);
      expect(isValidImageType('image/tiff')).toBe(false);
      expect(isValidImageType('image/svg+xml')).toBe(false);
    });

    it('should return false for non-image types', () => {
      expect(isValidImageType('text/plain')).toBe(false);
      expect(isValidImageType('application/pdf')).toBe(false);
      expect(isValidImageType('video/mp4')).toBe(false);
    });

    it('should handle case sensitivity', () => {
      expect(isValidImageType('IMAGE/JPEG')).toBe(false);
      expect(isValidImageType('Image/Png')).toBe(false);
    });
  });

  describe('isValidFileSize', () => {
    const maxSize = FILE_VALIDATION_CONSTANTS.MAX_FILE_SIZE;

    it('should return true for valid file sizes', () => {
      expect(isValidFileSize(1024)).toBe(true); // 1KB
      expect(isValidFileSize(1024 * 1024)).toBe(true); // 1MB
      expect(isValidFileSize(maxSize)).toBe(true); // Exactly 5MB
      expect(isValidFileSize(maxSize - 1)).toBe(true); // Just under 5MB
    });

    it('should return false for oversized files', () => {
      expect(isValidFileSize(maxSize + 1)).toBe(false); // Just over 5MB
      expect(isValidFileSize(maxSize * 2)).toBe(false); // 10MB
    });

    it('should return false for zero or negative sizes', () => {
      expect(isValidFileSize(0)).toBe(false);
      expect(isValidFileSize(-1)).toBe(false);
      expect(isValidFileSize(-1024)).toBe(false);
    });
  });

  describe('validateImageDimensions', () => {
    const minWidth = FILE_VALIDATION_CONSTANTS.MIN_IMAGE_WIDTH;
    const minHeight = FILE_VALIDATION_CONSTANTS.MIN_IMAGE_HEIGHT;

    it('should return true for valid dimensions', () => {
      expect(validateImageDimensions(minWidth, minHeight)).toBe(true);
      expect(validateImageDimensions(200, 200)).toBe(true);
      expect(validateImageDimensions(1920, 1080)).toBe(true);
    });

    it('should return false for dimensions below minimum', () => {
      expect(validateImageDimensions(minWidth - 1, minHeight)).toBe(false);
      expect(validateImageDimensions(minWidth, minHeight - 1)).toBe(false);
      expect(validateImageDimensions(50, 50)).toBe(false);
    });

    it('should return false for undefined dimensions', () => {
      expect(validateImageDimensions(undefined, minHeight)).toBe(false);
      expect(validateImageDimensions(minWidth, undefined)).toBe(false);
      expect(validateImageDimensions(undefined, undefined)).toBe(false);
    });

    it('should return false for zero dimensions', () => {
      expect(validateImageDimensions(0, minHeight)).toBe(false);
      expect(validateImageDimensions(minWidth, 0)).toBe(false);
      expect(validateImageDimensions(0, 0)).toBe(false);
    });
  });

  describe('validateImageFile', () => {
    const validSize = 1024 * 1024; // 1MB
    const validWidth = 200;
    const validHeight = 200;

    it('should return valid result for completely valid image', () => {
      const result = validateImageFile('photo.jpg', validSize, validWidth, validHeight);
      
      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
      expect(result.fileInfo?.size).toBe(validSize);
      expect(result.fileInfo?.mimeType).toBe('image/jpeg');
      expect(result.fileInfo?.dimensions?.width).toBe(validWidth);
      expect(result.fileInfo?.dimensions?.height).toBe(validHeight);
    });

    it('should return invalid result for unsupported file type', () => {
      const result = validateImageFile('document.pdf', validSize, validWidth, validHeight);
      
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain(
        'Invalid file type: application/pdf. Please select a JPEG, PNG, GIF, or WebP image.'
      );
    });

    it('should return invalid result for oversized file', () => {
      const oversizedFile = FILE_VALIDATION_CONSTANTS.MAX_FILE_SIZE + 1;
      const result = validateImageFile('photo.jpg', oversizedFile, validWidth, validHeight);
      
      expect(result.isValid).toBe(false);
      expect(result.errors.some(error => error.includes('File size exceeds 5MB limit'))).toBe(true);
    });

    it('should return invalid result for empty file', () => {
      const result = validateImageFile('photo.jpg', 0, validWidth, validHeight);
      
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Invalid file: File appears to be empty or corrupted.');
    });

    it('should return invalid result for low resolution image', () => {
      const result = validateImageFile('photo.jpg', validSize, 50, 50);
      
      expect(result.isValid).toBe(false);
      expect(result.errors.some(error => error.includes('Image resolution too low'))).toBe(true);
    });

    it('should handle validation without dimensions', () => {
      const result = validateImageFile('photo.jpg', validSize);
      
      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
      expect(result.fileInfo?.dimensions).toBeUndefined();
    });

    it('should return multiple errors for multiple issues', () => {
      const oversizedFile = FILE_VALIDATION_CONSTANTS.MAX_FILE_SIZE + 1;
      const result = validateImageFile('document.txt', oversizedFile, 50, 50);
      
      expect(result.isValid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(1);
      expect(result.errors.some(error => error.includes('Invalid file type: text/plain'))).toBe(true);
      expect(result.errors.some(error => error.includes('File size exceeds'))).toBe(true);
      expect(result.errors.some(error => error.includes('Image resolution too low'))).toBe(true);
    });
  });

  describe('getFileExtensionFromMimeType', () => {
    it('should return correct extensions for image MIME types', () => {
      expect(getFileExtensionFromMimeType('image/jpeg')).toBe('jpg');
      expect(getFileExtensionFromMimeType('image/jpg')).toBe('jpg');
      expect(getFileExtensionFromMimeType('image/png')).toBe('png');
      expect(getFileExtensionFromMimeType('image/gif')).toBe('gif');
      expect(getFileExtensionFromMimeType('image/webp')).toBe('webp');
    });

    it('should default to jpg for unknown MIME types', () => {
      expect(getFileExtensionFromMimeType('image/bmp')).toBe('jpg');
      expect(getFileExtensionFromMimeType('text/plain')).toBe('jpg');
      expect(getFileExtensionFromMimeType('')).toBe('jpg');
    });
  });

  describe('getFileExtension', () => {
    it('should extract extension from filename', () => {
      expect(getFileExtension('photo.jpg')).toBe('jpg');
      expect(getFileExtension('photo.PNG')).toBe('png');
      expect(getFileExtension('/path/to/photo.gif')).toBe('gif');
    });

    it('should handle files without extension', () => {
      expect(getFileExtension('photo')).toBe('jpg');
      expect(getFileExtension('')).toBe('jpg');
    });

    it('should handle multiple dots in filename', () => {
      expect(getFileExtension('my.photo.jpg')).toBe('jpg');
      expect(getFileExtension('file.backup.png')).toBe('png');
    });
  });

  describe('formatFileSize', () => {
    it('should format bytes correctly', () => {
      expect(formatFileSize(0)).toBe('0 Bytes');
      expect(formatFileSize(512)).toBe('512 Bytes');
      expect(formatFileSize(1023)).toBe('1023 Bytes');
    });

    it('should format kilobytes correctly', () => {
      expect(formatFileSize(1024)).toBe('1 KB');
      expect(formatFileSize(1536)).toBe('1.5 KB');
      expect(formatFileSize(1024 * 1023)).toBe('1023 KB');
    });

    it('should format megabytes correctly', () => {
      expect(formatFileSize(1024 * 1024)).toBe('1 MB');
      expect(formatFileSize(1024 * 1024 * 2.5)).toBe('2.5 MB');
      expect(formatFileSize(FILE_VALIDATION_CONSTANTS.MAX_FILE_SIZE)).toBe('5 MB');
    });

    it('should format gigabytes correctly', () => {
      expect(formatFileSize(1024 * 1024 * 1024)).toBe('1 GB');
      expect(formatFileSize(1024 * 1024 * 1024 * 1.5)).toBe('1.5 GB');
    });
  });

  describe('FILE_VALIDATION_CONSTANTS', () => {
    it('should export correct constants', () => {
      expect(FILE_VALIDATION_CONSTANTS.MAX_FILE_SIZE).toBe(5 * 1024 * 1024);
      expect(FILE_VALIDATION_CONSTANTS.MIN_IMAGE_WIDTH).toBe(100);
      expect(FILE_VALIDATION_CONSTANTS.MIN_IMAGE_HEIGHT).toBe(100);
      expect(FILE_VALIDATION_CONSTANTS.SUPPORTED_IMAGE_TYPES).toContain('image/jpeg');
      expect(FILE_VALIDATION_CONSTANTS.SUPPORTED_IMAGE_TYPES).toContain('image/png');
      expect(FILE_VALIDATION_CONSTANTS.SUPPORTED_IMAGE_TYPES).toContain('image/gif');
      expect(FILE_VALIDATION_CONSTANTS.SUPPORTED_IMAGE_TYPES).toContain('image/webp');
    });
  });

  describe('getFileInfo', () => {
    const mockGetInfoAsync = FileSystem.getInfoAsync as jest.MockedFunction<typeof FileSystem.getInfoAsync>;

    beforeEach(() => {
      jest.clearAllMocks();
    });

    it('should return file info for valid existing file', async () => {
      const mockUri = 'file://path/to/photo.jpg';
      const mockFileInfo = {
        exists: true,
        size: 1024 * 1024, // 1MB
        isDirectory: false,
        uri: mockUri,
        modificationTime: Date.now(),
      };

      mockGetInfoAsync.mockResolvedValue(mockFileInfo);

      const result = await getFileInfo(mockUri);

      expect(result).toEqual({
        size: 1024 * 1024,
        mimeType: 'image/jpeg',
        exists: true,
        uri: mockUri,
      });
      expect(mockGetInfoAsync).toHaveBeenCalledWith(mockUri);
    });

    it('should throw error for non-existent file', async () => {
      const mockUri = 'file://path/to/nonexistent.jpg';
      const mockFileInfo = {
        exists: false,
        size: undefined,
        isDirectory: false,
        uri: mockUri,
        modificationTime: undefined,
      };

      mockGetInfoAsync.mockResolvedValue(mockFileInfo);

      await expect(getFileInfo(mockUri)).rejects.toThrow(
        `File does not exist at URI: ${mockUri}`
      );
    });

    it('should throw error for empty file', async () => {
      const mockUri = 'file://path/to/empty.jpg';
      const mockFileInfo = {
        exists: true,
        size: 0,
        isDirectory: false,
        uri: mockUri,
        modificationTime: Date.now(),
      };

      mockGetInfoAsync.mockResolvedValue(mockFileInfo);

      await expect(getFileInfo(mockUri)).rejects.toThrow(
        'Invalid file: File appears to be empty or corrupted'
      );
    });

    it('should throw error for invalid URI', async () => {
      await expect(getFileInfo('')).rejects.toThrow(
        'Invalid file URI: URI must be a non-empty string'
      );

      await expect(getFileInfo(null as any)).rejects.toThrow(
        'Invalid file URI: URI must be a non-empty string'
      );

      await expect(getFileInfo(undefined as any)).rejects.toThrow(
        'Invalid file URI: URI must be a non-empty string'
      );
    });

    it('should handle permission errors gracefully', async () => {
      const mockUri = 'file://path/to/restricted.jpg';
      const permissionError = new Error('permission denied');

      mockGetInfoAsync.mockRejectedValue(permissionError);

      await expect(getFileInfo(mockUri)).rejects.toThrow(
        `Permission denied: Cannot access file at ${mockUri}. Please check file permissions.`
      );
    });

    it('should handle network errors gracefully', async () => {
      const mockUri = 'file://path/to/remote.jpg';
      const networkError = new Error('network timeout');

      mockGetInfoAsync.mockRejectedValue(networkError);

      await expect(getFileInfo(mockUri)).rejects.toThrow(
        `Network error: Cannot access file at ${mockUri}. Please check your connection.`
      );
    });

    it('should handle generic FileSystem errors', async () => {
      const mockUri = 'file://path/to/photo.jpg';
      const genericError = new Error('Unknown FileSystem error');

      mockGetInfoAsync.mockRejectedValue(genericError);

      await expect(getFileInfo(mockUri)).rejects.toThrow(
        'Failed to get file information: Unknown FileSystem error'
      );
    });

    it('should detect MIME type correctly for different file extensions', async () => {
      const testCases = [
        { uri: 'file://path/to/photo.png', expectedMimeType: 'image/png' },
        { uri: 'file://path/to/photo.gif', expectedMimeType: 'image/gif' },
        { uri: 'file://path/to/photo.webp', expectedMimeType: 'image/webp' },
      ];

      for (const testCase of testCases) {
        const mockFileInfo = {
          exists: true,
          size: 1024,
          isDirectory: false,
          uri: testCase.uri,
          modificationTime: Date.now(),
        };

        mockGetInfoAsync.mockResolvedValue(mockFileInfo);

        const result = await getFileInfo(testCase.uri);
        expect(result.mimeType).toBe(testCase.expectedMimeType);
      }
    });

    it('should handle file without size property', async () => {
      const mockUri = 'file://path/to/photo.jpg';
      const mockFileInfo = {
        exists: true,
        size: undefined, // No size property
        isDirectory: false,
        uri: mockUri,
        modificationTime: Date.now(),
      };

      mockGetInfoAsync.mockResolvedValue(mockFileInfo);

      await expect(getFileInfo(mockUri)).rejects.toThrow(
        'Invalid file: File appears to be empty or corrupted'
      );
    });
  });
});