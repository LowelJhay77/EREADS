/**
 * Property Test: Retry Logic Reliability
 * Feature: profile-picture-upload-fix, Property 7: Retry Logic Reliability
 * Validates: Requirements 6.1, 6.2
 */

import * as fc from 'fast-check';
import { uploadProfilePictureFixed, ImageAsset } from '../settingsApi';
import { supabase } from '../supabaseClient';
import NetInfo from '@react-native-community/netinfo';

// Mock the dependencies
jest.mock('../supabaseClient', () => ({
  supabase: {
    from: jest.fn(),
    storage: {
      from: jest.fn(),
    },
  },
}));

jest.mock('../../utils/fileValidation', () => ({
  getFileInfo: jest.fn(),
  isValidImageType: jest.fn(),
  isValidFileSize: jest.fn(),
  getFileExtension: jest.fn(),
  getFileExtensionFromMimeType: jest.fn(),
}));

jest.mock('@react-native-community/netinfo', () => ({
  fetch: jest.fn(),
}));

describe('Property 7: Retry Logic Reliability', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'log').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
    
    // Mock NetInfo to return online status
    (NetInfo.fetch as jest.Mock).mockResolvedValue({
      isConnected: true,
      isInternetReachable: true,
      type: 'wifi',
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  /**
   * Property: For any network error during upload, the system SHALL retry up to 3 times
   */
  it('should retry network errors up to 3 times', async () => {
    // Test with 1 failure before success
    const { getFileInfo, isValidImageType, isValidFileSize, getFileExtension } = 
      require('../../utils/fileValidation');
    
    getFileInfo.mockResolvedValue({
      size: 1024 * 1024,
      mimeType: 'image/jpeg',
      exists: true,
      uri: 'file://test.jpg',
    });
    
    isValidImageType.mockReturnValue(true);
    isValidFileSize.mockReturnValue(true);
    getFileExtension.mockReturnValue('jpg');

    const mockAsset: ImageAsset = {
      uri: 'file://test.jpg',
      fileName: 'test.jpg',
      fileSize: 1024 * 1024,
      width: 500,
      height: 500,
      type: 'image/jpeg',
    };

    let uploadAttemptCount = 0;
    
    const mockUpload = jest.fn().mockImplementation(() => {
      uploadAttemptCount++;
      
      if (uploadAttemptCount <= 1) {
        return Promise.resolve({ 
          error: { message: 'Network request failed' } 
        });
      }
      
      return Promise.resolve({ error: null });
    });

    const mockGetPublicUrl = jest.fn().mockReturnValue({
      data: { 
        publicUrl: 'https://test.supabase.co/storage/v1/object/public/profile-pictures/user123/test-uuid.jpg' 
      }
    });

    const mockStorageFrom = jest.fn().mockReturnValue({
      upload: mockUpload,
      getPublicUrl: mockGetPublicUrl,
      remove: jest.fn().mockResolvedValue({ error: null }),
    });

    (supabase.storage as any).from = mockStorageFrom;

    const mockUpdate = jest.fn().mockReturnThis();
    const mockEq = jest.fn().mockResolvedValue({ error: null });

    (supabase.from as jest.Mock).mockReturnValue({
      update: mockUpdate,
    });
    mockUpdate.mockReturnValue({
      eq: mockEq,
    });

    const result = await uploadProfilePictureFixed('user123', mockAsset);

    // Should eventually succeed after retries
    expect(result.error).toBeNull();
    expect(result.url).toContain('test.supabase.co');
    
    // Should have attempted 2 times (1 failure + 1 success)
    expect(uploadAttemptCount).toBe(2);
  });

  /**
   * Property: For any validation error, the system SHALL NOT retry
   */
  it('should not retry validation errors', async () => {
    const { getFileInfo, isValidImageType, isValidFileSize, getFileExtension } = 
      require('../../utils/fileValidation');
    
    getFileInfo.mockResolvedValue({
      size: 1024 * 1024,
      mimeType: 'text/plain',
      exists: true,
      uri: 'file://invalid-file.txt',
    });
    
    isValidImageType.mockReturnValue(false);
    isValidFileSize.mockReturnValue(true);
    getFileExtension.mockReturnValue('txt');

    const mockAsset: ImageAsset = {
      uri: 'file://invalid-file.txt',
      fileName: 'invalid-file.txt',
      fileSize: 1024 * 1024,
      type: 'text/plain',
    };

    let uploadAttemptCount = 0;
    const mockUpload = jest.fn().mockImplementation(() => {
      uploadAttemptCount++;
      return Promise.resolve({ error: null });
    });

    const mockStorageFrom = jest.fn().mockReturnValue({
      upload: mockUpload,
      remove: jest.fn().mockResolvedValue({ error: null }),
    });

    (supabase.storage as any).from = mockStorageFrom;

    const result = await uploadProfilePictureFixed('user123', mockAsset);

    // Should fail immediately with validation error
    expect(result.error).toBeInstanceOf(Error);
    expect(result.error?.message).toContain('Invalid file type');
    expect(result.url).toBeNull();
    
    // Should NOT attempt upload at all
    expect(uploadAttemptCount).toBe(0);
  });

  /**
   * Property: After maximum retry attempts (3), the system SHALL fail
   */
  it('should fail after maximum retry attempts', async () => {
    const { getFileInfo, isValidImageType, isValidFileSize, getFileExtension } = 
      require('../../utils/fileValidation');
    
    getFileInfo.mockResolvedValue({
      size: 1024 * 1024,
      mimeType: 'image/jpeg',
      exists: true,
      uri: 'file://test-image.jpg',
    });
    
    isValidImageType.mockReturnValue(true);
    isValidFileSize.mockReturnValue(true);
    getFileExtension.mockReturnValue('jpg');

    const mockAsset: ImageAsset = {
      uri: 'file://test-image.jpg',
      fileName: 'test-image.jpg',
      fileSize: 1024 * 1024,
      width: 500,
      height: 500,
      type: 'image/jpeg',
    };

    let uploadAttemptCount = 0;
    const mockUpload = jest.fn().mockImplementation(() => {
      uploadAttemptCount++;
      return Promise.resolve({ 
        error: { message: 'Network timeout' } 
      });
    });

    const mockStorageFrom = jest.fn().mockReturnValue({
      upload: mockUpload,
      remove: jest.fn().mockResolvedValue({ error: null }),
    });

    (supabase.storage as any).from = mockStorageFrom;

    const result = await uploadProfilePictureFixed('user123', mockAsset);

    // Should fail with the network error
    expect(result.error).toBeInstanceOf(Error);
    expect(result.error?.message).toContain('Network timeout');
    expect(result.url).toBeNull();
    
    // Should attempt upload exactly 3 times
    expect(uploadAttemptCount).toBe(3);
  });

  /**
   * Property-based test: Retry logic works for various failure counts
   */
  it('should handle various retry scenarios using property-based testing', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 1, max: 2 }), // Failures before success
        fc.oneof(
          fc.constant('Network timeout'),
          fc.constant('Connection refused'),
          fc.constant('ECONNREFUSED'),
          fc.constant('Upload failed: Server error')
        ), // Various retryable error messages
        async (failuresBeforeSuccess, errorMessage) => {
          const { getFileInfo, isValidImageType, isValidFileSize, getFileExtension } = 
            require('../../utils/fileValidation');
          
          getFileInfo.mockResolvedValue({
            size: 1024 * 1024,
            mimeType: 'image/jpeg',
            exists: true,
            uri: 'file://test.jpg',
          });
          
          isValidImageType.mockReturnValue(true);
          isValidFileSize.mockReturnValue(true);
          getFileExtension.mockReturnValue('jpg');

          const mockAsset: ImageAsset = {
            uri: 'file://test.jpg',
            fileName: 'test.jpg',
            fileSize: 1024 * 1024,
            width: 500,
            height: 500,
            type: 'image/jpeg',
          };

          let uploadAttemptCount = 0;
          
          const mockUpload = jest.fn().mockImplementation(() => {
            uploadAttemptCount++;
            
            if (uploadAttemptCount <= failuresBeforeSuccess) {
              return Promise.resolve({ 
                error: { message: errorMessage } 
              });
            }
            
            return Promise.resolve({ error: null });
          });

          const mockGetPublicUrl = jest.fn().mockReturnValue({
            data: { 
              publicUrl: 'https://test.supabase.co/storage/v1/object/public/profile-pictures/user123/test-uuid.jpg' 
            }
          });

          const mockStorageFrom = jest.fn().mockReturnValue({
            upload: mockUpload,
            getPublicUrl: mockGetPublicUrl,
            remove: jest.fn().mockResolvedValue({ error: null }),
          });

          (supabase.storage as any).from = mockStorageFrom;

          const mockUpdate = jest.fn().mockReturnThis();
          const mockEq = jest.fn().mockResolvedValue({ error: null });

          (supabase.from as jest.Mock).mockReturnValue({
            update: mockUpdate,
          });
          mockUpdate.mockReturnValue({
            eq: mockEq,
          });

          const result = await uploadProfilePictureFixed('user123', mockAsset);

          // Should eventually succeed after retries
          expect(result.error).toBeNull();
          expect(result.url).toContain('test.supabase.co');
          
          // Should have attempted failuresBeforeSuccess + 1 times
          expect(uploadAttemptCount).toBe(failuresBeforeSuccess + 1);
        }
      ),
      { numRuns: 3 }
    );
  }, 30000);
});