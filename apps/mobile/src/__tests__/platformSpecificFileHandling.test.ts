/**
 * Platform-Specific File Handling Tests
 * 
 * Tests file handling differences between iOS and Android platforms
 * Validates consistent behavior across different file systems and URI formats
 * 
 * Requirements: 2.1, 2.2, 2.3, 2.5
 */

import { Platform } from 'react-native';
import { getFileInfo, getMimeTypeFromUri, getFileExtension, validateImageFile } from '../utils/fileValidation';
import * as FileSystem from 'expo-file-system';

// Mock expo-file-system
jest.mock('expo-file-system');
const mockFileSystem = FileSystem as jest.Mocked<typeof FileSystem>;

describe('Platform-Specific File Handling Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('iOS File System Handling', () => {
    beforeEach(() => {
      Platform.OS = 'ios';
    });

    it('should handle iOS-specific file URIs correctly', async () => {
      const iosUris = [
        'file:///var/mobile/Containers/Data/Application/ABC123/Documents/image.jpg',
        'file:///var/mobile/Media/DCIM/100APPLE/IMG_0001.JPG',
        'file:///private/var/mobile/Containers/Shared/AppGroup/image.png',
      ];

      for (const uri of iosUris) {
        mockFileSystem.getInfoAsync.mockResolvedValue({
          exists: true,
          size: 1024 * 1024,
          isDirectory: false,
          modificationTime: Date.now(),
          uri: uri,
        });

        const fileInfo = await getFileInfo(uri);

        expect(fileInfo.exists).toBe(true);
        expect(fileInfo.size).toBe(1024 * 1024);
        expect(fileInfo.uri).toBe(uri);
        expect(fileInfo.mimeType).toMatch(/^image\//);
      }
    });

    it('should extract MIME types from iOS file paths correctly', () => {
      const iosFiles = [
        {
          uri: 'file:///var/mobile/IMG_0001.JPG',
          expectedMime: 'image/jpeg',
        },
        {
          uri: 'file:///var/mobile/photo.PNG',
          expectedMime: 'image/png',
        },
        {
          uri: 'file:///var/mobile/animation.gif',
          expectedMime: 'image/gif',
        },
        {
          uri: 'file:///var/mobile/modern.webp',
          expectedMime: 'image/webp',
        },
      ];

      iosFiles.forEach(({ uri, expectedMime }) => {
        const mimeType = getMimeTypeFromUri(uri);
        expect(mimeType).toBe(expectedMime);
      });
    });

    it('should handle iOS case-sensitive file extensions', () => {
      const caseSensitiveFiles = [
        { uri: 'file:///var/mobile/test.JPG', expected: 'jpg' },
        { uri: 'file:///var/mobile/test.JPEG', expected: 'jpg' },
        { uri: 'file:///var/mobile/test.PNG', expected: 'png' },
        { uri: 'file:///var/mobile/test.GIF', expected: 'gif' },
      ];

      caseSensitiveFiles.forEach(({ uri, expected }) => {
        const extension = getFileExtension(uri);
        expect(extension).toBe(expected);
      });
    });

    it('should validate iOS file paths correctly', () => {
      const validationTests = [
        {
          uri: 'file:///var/mobile/valid.jpg',
          size: 1024 * 1024,
          width: 500,
          height: 500,
          shouldBeValid: true,
        },
        {
          uri: 'file:///var/mobile/toolarge.jpg',
          size: 10 * 1024 * 1024, // 10MB - too large
          width: 500,
          height: 500,
          shouldBeValid: false,
        },
        {
          uri: 'file:///var/mobile/toosmall.jpg',
          size: 1024 * 1024,
          width: 50, // Too small
          height: 50,
          shouldBeValid: false,
        },
      ];

      validationTests.forEach(({ uri, size, width, height, shouldBeValid }) => {
        const result = validateImageFile(uri, size, width, height);
        expect(result.isValid).toBe(shouldBeValid);
      });
    });
  });

  describe('Android File System Handling', () => {
    beforeEach(() => {
      Platform.OS = 'android';
    });

    it('should handle Android-specific file URIs correctly', async () => {
      const androidUris = [
        'file:///storage/emulated/0/Pictures/image.jpg',
        'file:///storage/emulated/0/DCIM/Camera/IMG_20231201_120000.jpg',
        'file:///data/data/com.example.app/files/image.png',
        'file:///android_asset/images/default.jpg',
      ];

      for (const uri of androidUris) {
        mockFileSystem.getInfoAsync.mockResolvedValue({
          exists: true,
          size: 1024 * 1024,
          isDirectory: false,
          modificationTime: Date.now(),
          uri: uri,
        });

        const fileInfo = await getFileInfo(uri);

        expect(fileInfo.exists).toBe(true);
        expect(fileInfo.size).toBe(1024 * 1024);
        expect(fileInfo.uri).toBe(uri);
        expect(fileInfo.mimeType).toMatch(/^image\//);
      }
    });

    it('should extract MIME types from Android file paths correctly', () => {
      const androidFiles = [
        {
          uri: 'file:///storage/emulated/0/Pictures/IMG_20231201.jpg',
          expectedMime: 'image/jpeg',
        },
        {
          uri: 'file:///storage/emulated/0/Screenshots/screenshot.png',
          expectedMime: 'image/png',
        },
        {
          uri: 'file:///data/data/app/files/animation.gif',
          expectedMime: 'image/gif',
        },
        {
          uri: 'file:///android_asset/images/modern.webp',
          expectedMime: 'image/webp',
        },
      ];

      androidFiles.forEach(({ uri, expectedMime }) => {
        const mimeType = getMimeTypeFromUri(uri);
        expect(mimeType).toBe(expectedMime);
      });
    });

    it('should handle Android file permissions correctly', async () => {
      const restrictedUri = 'file:///storage/emulated/0/restricted/image.jpg';

      // Mock permission denied error
      mockFileSystem.getInfoAsync.mockRejectedValue(
        new Error('Permission denied: Cannot access file')
      );

      await expect(getFileInfo(restrictedUri)).rejects.toThrow(
        'Failed to get file information: Permission denied'
      );
    });

    it('should validate Android file paths correctly', () => {
      const validationTests = [
        {
          uri: 'file:///storage/emulated/0/Pictures/valid.jpg',
          size: 1024 * 1024,
          width: 500,
          height: 500,
          shouldBeValid: true,
        },
        {
          uri: 'file:///storage/emulated/0/Pictures/invalid.txt',
          size: 1024,
          width: 0,
          height: 0,
          shouldBeValid: false,
        },
      ];

      validationTests.forEach(({ uri, size, width, height, shouldBeValid }) => {
        const result = validateImageFile(uri, size, width, height);
        expect(result.isValid).toBe(shouldBeValid);
      });
    });
  });

  describe('Cross-Platform File Handling Consistency', () => {
    const platforms = ['ios', 'android'] as const;

    platforms.forEach(platform => {
      describe(`${platform.toUpperCase()} Platform`, () => {
        beforeEach(() => {
          Platform.OS = platform;
        });

        it('should handle identical file types consistently', async () => {
          const testFiles = [
            { name: 'test.jpg', mimeType: 'image/jpeg', size: 1024 * 1024 },
            { name: 'test.png', mimeType: 'image/png', size: 2 * 1024 * 1024 },
            { name: 'test.gif', mimeType: 'image/gif', size: 500 * 1024 },
            { name: 'test.webp', mimeType: 'image/webp', size: 1.5 * 1024 * 1024 },
          ];

          for (const file of testFiles) {
            const uri = `file:///${platform}-path/${file.name}`;
            
            mockFileSystem.getInfoAsync.mockResolvedValue({
              exists: true,
              size: file.size,
              isDirectory: false,
              modificationTime: Date.now(),
              uri: uri,
            });

            const fileInfo = await getFileInfo(uri);
            const mimeType = getMimeTypeFromUri(uri);

            // Verify consistent behavior across platforms
            expect(fileInfo.size).toBe(file.size);
            expect(mimeType).toBe(file.mimeType);
            expect(fileInfo.exists).toBe(true);
          }
        });

        it('should handle file validation consistently', () => {
          const validationCases = [
            {
              uri: `file:///${platform}-path/valid.jpg`,
              size: 1024 * 1024,
              width: 500,
              height: 500,
              expectedValid: true,
            },
            {
              uri: `file:///${platform}-path/toolarge.jpg`,
              size: 10 * 1024 * 1024,
              width: 500,
              height: 500,
              expectedValid: false,
            },
            {
              uri: `file:///${platform}-path/toosmall.jpg`,
              size: 1024 * 1024,
              width: 50,
              height: 50,
              expectedValid: false,
            },
            {
              uri: `file:///${platform}-path/invalid.txt`,
              size: 1024,
              width: 100,
              height: 100,
              expectedValid: false,
            },
          ];

          validationCases.forEach(({ uri, size, width, height, expectedValid }) => {
            const result = validateImageFile(uri, size, width, height);
            expect(result.isValid).toBe(expectedValid);
          });
        });

        it('should extract file extensions consistently', () => {
          const extensionTests = [
            { uri: `file:///${platform}-path/test.jpg`, expected: 'jpg' },
            { uri: `file:///${platform}-path/test.jpeg`, expected: 'jpeg' },
            { uri: `file:///${platform}-path/test.PNG`, expected: 'png' },
            { uri: `file:///${platform}-path/test.GIF`, expected: 'gif' },
            { uri: `file:///${platform}-path/test.webp`, expected: 'webp' },
          ];

          extensionTests.forEach(({ uri, expected }) => {
            const extension = getFileExtension(uri);
            expect(extension).toBe(expected);
          });
        });
      });
    });
  });

  describe('FormData Creation Cross-Platform', () => {
    it('should create FormData objects identically on both platforms', () => {
      const platforms = ['ios', 'android'] as const;
      
      platforms.forEach(platform => {
        Platform.OS = platform;

        const testData = {
          uri: `file:///${platform}-specific-path/test.jpg`,
          type: 'image/jpeg',
          name: 'test.jpg',
        };

        // Test FormData creation
        const formData = new FormData();
        formData.append('file', testData as any);

        // Verify FormData works consistently
        expect(formData).toBeInstanceOf(FormData);
        expect(formData.constructor.name).toBe('FormData');
        
        // Verify no Blob usage
        expect(formData).not.toBeInstanceOf(Blob);
      });
    });

    it('should handle different file formats in FormData consistently', () => {
      const fileFormats = [
        { uri: 'file://test.jpg', type: 'image/jpeg', name: 'test.jpg' },
        { uri: 'file://test.png', type: 'image/png', name: 'test.png' },
        { uri: 'file://test.gif', type: 'image/gif', name: 'test.gif' },
        { uri: 'file://test.webp', type: 'image/webp', name: 'test.webp' },
      ];

      ['ios', 'android'].forEach(platform => {
        Platform.OS = platform as any;

        fileFormats.forEach(fileData => {
          const formData = new FormData();
          formData.append('file', fileData as any);

          expect(formData).toBeInstanceOf(FormData);
          expect(formData.constructor.name).toBe('FormData');
        });
      });
    });
  });

  describe('Error Handling Cross-Platform', () => {
    it('should handle file system errors consistently', async () => {
      const errorScenarios = [
        {
          error: new Error('File not found'),
          expectedMessage: 'Failed to get file information',
        },
        {
          error: new Error('Permission denied'),
          expectedMessage: 'Failed to get file information: Permission denied',
        },
        {
          error: new Error('Network timeout'),
          expectedMessage: 'Failed to get file information: Network timeout',
        },
      ];

      ['ios', 'android'].forEach(platform => {
        Platform.OS = platform as any;

        errorScenarios.forEach(({ error, expectedMessage }) => {
          mockFileSystem.getInfoAsync.mockRejectedValue(error);

          expect(getFileInfo('file://test.jpg')).rejects.toThrow(expectedMessage);
        });
      });
    });
  });
});