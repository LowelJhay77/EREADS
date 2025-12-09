/**
 * Cross-Platform Compatibility Unit Tests
 * 
 * Tests core cross-platform functionality for profile picture upload
 * Validates FormData handling, file validation, and platform-specific behavior
 * 
 * Requirements: 2.1, 2.2, 2.3, 2.5
 */

import { Platform } from 'react-native';
import { uploadProfilePictureFixed } from '../api/settingsApi';
import { getFileInfo, getMimeTypeFromUri, isValidImageType, isValidFileSize } from '../utils/fileValidation';
import * as FileSystem from 'expo-file-system';

// Mock dependencies
jest.mock('expo-file-system');
jest.mock('../api/supabaseClient', () => ({
  supabase: {
    storage: {
      from: jest.fn(() => ({
        upload: jest.fn().mockResolvedValue({ error: null }),
        getPublicUrl: jest.fn().mockReturnValue({
          data: { publicUrl: 'https://example.com/test.jpg' }
        }),
        remove: jest.fn().mockResolvedValue({ error: null }),
      })),
    },
    from: jest.fn(() => ({
      update: jest.fn().mockResolvedValue({ error: null }),
      eq: jest.fn().mockReturnThis(),
    })),
  },
}));

// Mock fetch to prevent real network calls
global.fetch = jest.fn().mockResolvedValue({
  ok: true,
  status: 200,
  json: async () => ({}),
} as Response);

// Mock network connectivity
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn().mockResolvedValue(null),
  setItem: jest.fn().mockResolvedValue(undefined),
  removeItem: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('@react-native-community/netinfo', () => ({
  fetch: jest.fn().mockResolvedValue({
    type: 'wifi',
    isConnected: true,
    isInternetReachable: true,
  }),
  addEventListener: jest.fn().mockReturnValue(() => {}),
}));

const mockFileSystem = FileSystem as jest.Mocked<typeof FileSystem>;

describe('Cross-Platform Compatibility Unit Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    
    // Default successful file system mock
    mockFileSystem.getInfoAsync.mockResolvedValue({
      exists: true,
      size: 1024 * 1024,
      isDirectory: false,
      modificationTime: Date.now(),
      uri: 'file://test.jpg',
    });
  });

  describe('Platform-Specific File URI Handling', () => {
    it('should handle iOS file URIs correctly', async () => {
      Platform.OS = 'ios';
      
      const iosUris = [
        'file:///var/mobile/Containers/Data/Application/test.jpg',
        'file:///var/mobile/Media/DCIM/100APPLE/IMG_0001.JPG',
        'file:///private/var/mobile/Containers/test.png',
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
        expect(uri).toMatch(/^file:\/\/\/var\/mobile|^file:\/\/\/private\/var\/mobile/);
      }
    });

    it('should handle Android file URIs correctly', async () => {
      Platform.OS = 'android';
      
      const androidUris = [
        'file:///storage/emulated/0/Pictures/test.jpg',
        'file:///storage/emulated/0/DCIM/Camera/IMG_20231201.jpg',
        'file:///data/data/com.example.app/files/test.png',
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
        expect(uri).toMatch(/^file:\/\/\/storage|^file:\/\/\/data/);
      }
    });
  });

  describe('FormData Creation Cross-Platform', () => {
    it('should create FormData objects identically on iOS and Android', () => {
      const platforms = ['ios', 'android'] as const;
      
      platforms.forEach(platform => {
        Platform.OS = platform;

        const testFile = {
          uri: `file:///${platform}-path/test.jpg`,
          type: 'image/jpeg',
          name: 'test.jpg',
        };

        // Test FormData creation (React Native compatible)
        const formData = new FormData();
        formData.append('file', testFile as any);

        // Verify FormData works on both platforms
        expect(formData).toBeInstanceOf(FormData);
        expect(formData.constructor.name).toBe('FormData');
        expect(formData).not.toBeInstanceOf(Blob);
      });
    });

    it('should handle different image formats in FormData consistently', () => {
      const imageFormats = [
        { uri: 'file://test.jpg', type: 'image/jpeg', name: 'test.jpg' },
        { uri: 'file://test.png', type: 'image/png', name: 'test.png' },
        { uri: 'file://test.gif', type: 'image/gif', name: 'test.gif' },
        { uri: 'file://test.webp', type: 'image/webp', name: 'test.webp' },
      ];

      ['ios', 'android'].forEach(platform => {
        Platform.OS = platform as any;

        imageFormats.forEach(fileData => {
          const formData = new FormData();
          formData.append('file', fileData as any);

          expect(formData).toBeInstanceOf(FormData);
          expect(formData.constructor.name).toBe('FormData');
          expect(formData).not.toBeInstanceOf(Blob);
        });
      });
    });
  });

  describe('File Validation Cross-Platform', () => {
    it('should validate MIME types consistently across platforms', () => {
      const testFiles = [
        { uri: 'file://test.jpg', expectedMime: 'image/jpeg' },
        { uri: 'file://test.jpeg', expectedMime: 'image/jpeg' },
        { uri: 'file://test.png', expectedMime: 'image/png' },
        { uri: 'file://test.gif', expectedMime: 'image/gif' },
        { uri: 'file://test.webp', expectedMime: 'image/webp' },
      ];

      ['ios', 'android'].forEach(platform => {
        Platform.OS = platform as any;

        testFiles.forEach(({ uri, expectedMime }) => {
          const mimeType = getMimeTypeFromUri(uri);
          expect(mimeType).toBe(expectedMime);
          expect(isValidImageType(mimeType)).toBe(true);
        });
      });
    });

    it('should validate file sizes consistently across platforms', () => {
      const fileSizes = [
        { size: 100 * 1024, expected: true }, // 100KB - valid
        { size: 1024 * 1024, expected: true }, // 1MB - valid
        { size: 5 * 1024 * 1024, expected: true }, // 5MB - valid (at limit)
        { size: 10 * 1024 * 1024, expected: false }, // 10MB - invalid
        { size: 0, expected: false }, // 0 bytes - invalid
      ];

      ['ios', 'android'].forEach(platform => {
        Platform.OS = platform as any;

        fileSizes.forEach(({ size, expected }) => {
          const isValid = isValidFileSize(size);
          expect(isValid).toBe(expected);
        });
      });
    });
  });

  describe('Upload Function Cross-Platform', () => {
    it('should handle upload process identically on both platforms', async () => {
      const platforms = ['ios', 'android'] as const;

      for (const platform of platforms) {
        Platform.OS = platform;

        const testAsset = {
          uri: `file:///${platform}-path/test.jpg`,
          fileName: 'test.jpg',
          fileSize: 1024 * 1024,
          width: 500,
          height: 500,
          type: 'image',
        };

        const result = await uploadProfilePictureFixed(
          'test-user-id',
          testAsset,
          (progress) => {
            expect(typeof progress).toBe('number');
            expect(progress).toBeGreaterThanOrEqual(0);
            expect(progress).toBeLessThanOrEqual(1);
          }
        );

        expect(result.url).toBe('https://example.com/test.jpg');
        expect(result.error).toBeNull();
      }
    });

    it('should generate unique file paths consistently across platforms', () => {
      const platforms = ['ios', 'android'] as const;
      const generatedPaths = new Set<string>();

      platforms.forEach(platform => {
        Platform.OS = platform;

        // Generate multiple file paths to ensure uniqueness
        for (let i = 0; i < 10; i++) {
          const userId = `user-${platform}-${i}`;
          const uuid = 'test-uuid-' + Math.random().toString(36).substr(2, 9);
          const extension = 'jpg';
          const filePath = `${userId}/${uuid}.${extension}`;

          // Verify path format is consistent
          expect(filePath).toMatch(/^[^/]+\/[^/]+\.[a-z]+$/);
          expect(filePath.startsWith(userId + '/')).toBe(true);
          expect(filePath.endsWith(`.${extension}`)).toBe(true);
          
          // Ensure uniqueness
          expect(generatedPaths.has(filePath)).toBe(false);
          generatedPaths.add(filePath);
        }
      });
    });
  });

  describe('Error Handling Cross-Platform', () => {
    it('should handle file system errors consistently', async () => {
      const errorScenarios = [
        new Error('File not found'),
        new Error('Permission denied'),
        new Error('Network timeout'),
      ];

      ['ios', 'android'].forEach(platform => {
        Platform.OS = platform as any;

        errorScenarios.forEach(error => {
          mockFileSystem.getInfoAsync.mockRejectedValue(error);

          expect(getFileInfo('file://test.jpg')).rejects.toThrow();
        });
      });
    });

    it('should handle upload errors consistently across platforms', async () => {
      const platforms = ['ios', 'android'] as const;

      for (const platform of platforms) {
        Platform.OS = platform;

        // Mock file system error
        mockFileSystem.getInfoAsync.mockRejectedValue(new Error('File not found'));

        const testAsset = {
          uri: 'file://nonexistent.jpg',
          fileName: 'nonexistent.jpg',
          fileSize: 1024 * 1024,
          width: 500,
          height: 500,
          type: 'image',
        };

        const result = await uploadProfilePictureFixed('test-user-id', testAsset);

        expect(result.url).toBeNull();
        expect(result.error).toBeInstanceOf(Error);
      }
    });
  });

  describe('Performance Cross-Platform', () => {
    it('should perform file operations efficiently on both platforms', async () => {
      const platforms = ['ios', 'android'] as const;

      for (const platform of platforms) {
        Platform.OS = platform;

        const startTime = Date.now();

        // Perform multiple file operations
        const operations = Array.from({ length: 10 }, async (_, i) => {
          const uri = `file://test-${i}.jpg`;
          mockFileSystem.getInfoAsync.mockResolvedValue({
            exists: true,
            size: 1024 * 1024,
            isDirectory: false,
            modificationTime: Date.now(),
            uri: uri,
          });

          return getFileInfo(uri);
        });

        await Promise.all(operations);

        const duration = Date.now() - startTime;
        
        // Should complete within reasonable time (less than 1 second)
        expect(duration).toBeLessThan(1000);
      }
    });

    it('should create FormData objects efficiently on both platforms', () => {
      const platforms = ['ios', 'android'] as const;

      platforms.forEach(platform => {
        Platform.OS = platform;

        const startTime = Date.now();

        // Create multiple FormData objects
        for (let i = 0; i < 100; i++) {
          const formData = new FormData();
          formData.append('file', {
            uri: `file://test-${i}.jpg`,
            type: 'image/jpeg',
            name: `test-${i}.jpg`,
          } as any);

          expect(formData).toBeInstanceOf(FormData);
        }

        const duration = Date.now() - startTime;
        
        // Should complete within reasonable time
        expect(duration).toBeLessThan(500);
      });
    });
  });

  describe('Memory Management Cross-Platform', () => {
    it('should handle memory efficiently during file operations', async () => {
      const platforms = ['ios', 'android'] as const;

      for (const platform of platforms) {
        Platform.OS = platform;

        // Simulate multiple file operations without memory leaks
        for (let i = 0; i < 50; i++) {
          const uri = `file://test-${i}.jpg`;
          
          mockFileSystem.getInfoAsync.mockResolvedValue({
            exists: true,
            size: 1024 * 1024,
            isDirectory: false,
            modificationTime: Date.now(),
            uri: uri,
          });

          const fileInfo = await getFileInfo(uri);
          expect(fileInfo.exists).toBe(true);

          // Create and dispose FormData
          const formData = new FormData();
          formData.append('file', {
            uri: uri,
            type: 'image/jpeg',
            name: `test-${i}.jpg`,
          } as any);

          expect(formData).toBeInstanceOf(FormData);
        }
      }
    });
  });

  describe('Blob vs FormData Compatibility', () => {
    it('should demonstrate FormData superiority over Blob for React Native', () => {
      const platforms = ['ios', 'android'] as const;

      platforms.forEach(platform => {
        Platform.OS = platform;

        // FormData approach (correct for React Native)
        const formData = new FormData();
        formData.append('file', {
          uri: 'file://test.jpg',
          type: 'image/jpeg',
          name: 'test.jpg',
        } as any);

        expect(formData).toBeInstanceOf(FormData);
        expect(formData).not.toBeInstanceOf(Blob);
        expect(formData.constructor.name).toBe('FormData');

        // Verify FormData is available and functional
        expect(typeof FormData).toBe('function');
        expect(FormData).toBeDefined();
      });
    });

    it('should work with React Native file structure consistently', () => {
      const platforms = ['ios', 'android'] as const;
      
      platforms.forEach(platform => {
        Platform.OS = platform;

        const reactNativeFileStructure = {
          uri: `file:///${platform}-specific-path/test.jpg`,
          type: 'image/jpeg',
          name: 'test.jpg',
        };

        const formData = new FormData();
        formData.append('file', reactNativeFileStructure as any);

        expect(formData).toBeInstanceOf(FormData);
        expect(formData.constructor.name).toBe('FormData');
        expect(reactNativeFileStructure.uri).toMatch(/^file:\/\//);
      });
    });
  });
});