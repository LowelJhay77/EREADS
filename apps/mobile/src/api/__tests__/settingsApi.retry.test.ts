import { uploadProfilePictureFixed, ImageAsset } from '../settingsApi';
import { supabase } from '../supabaseClient';

// Mock the supabase client
jest.mock('../supabaseClient', () => ({
  supabase: {
    from: jest.fn(),
    storage: {
      from: jest.fn(),
    },
  },
}));

// Mock file validation utilities
jest.mock('../../utils/fileValidation', () => ({
  getFileInfo: jest.fn(),
  isValidImageType: jest.fn(),
  isValidFileSize: jest.fn(),
  getFileExtension: jest.fn(),
}));

describe('Settings API - Retry Logic', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Clear console.log calls
    jest.spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should retry upload with exponential backoff on network errors', async () => {
    const mockAsset: ImageAsset = {
      uri: 'file://test-image.jpg',
      fileName: 'test-image.jpg',
      fileSize: 1024 * 1024,
      width: 500,
      height: 500,
      type: 'image/jpeg',
    };

    // Mock file validation utilities
    const { getFileInfo, isValidImageType, isValidFileSize, getFileExtension } = require('../../utils/fileValidation');
    
    getFileInfo.mockResolvedValue({
      size: 1024 * 1024,
      mimeType: 'image/jpeg',
      exists: true,
      uri: 'file://test-image.jpg',
    });
    
    isValidImageType.mockReturnValue(true);
    isValidFileSize.mockReturnValue(true);
    getFileExtension.mockReturnValue('jpg');

    // Mock storage operations - fail twice, then succeed
    let uploadCallCount = 0;
    const mockUpload = jest.fn().mockImplementation(() => {
      uploadCallCount++;
      if (uploadCallCount <= 2) {
        return Promise.resolve({ error: { message: 'Network error' } });
      }
      return Promise.resolve({ error: null });
    });

    const mockGetPublicUrl = jest.fn().mockReturnValue({
      data: { publicUrl: 'https://test.supabase.co/storage/v1/object/public/profile-pictures/user-123/test-uuid.jpg' }
    });

    const mockStorageFrom = jest.fn().mockReturnValue({
      upload: mockUpload,
      getPublicUrl: mockGetPublicUrl,
      remove: jest.fn().mockResolvedValue({ error: null }),
    });

    (supabase.storage as any).from = mockStorageFrom;

    // Mock profile update
    const mockUpdate = jest.fn().mockReturnThis();
    const mockEq = jest.fn().mockResolvedValue({ error: null });

    (supabase.from as jest.Mock).mockReturnValue({
      update: mockUpdate,
    });
    mockUpdate.mockReturnValue({
      eq: mockEq,
    });

    const startTime = Date.now();
    const result = await uploadProfilePictureFixed('user-123', mockAsset);
    const endTime = Date.now();

    // Should succeed after retries
    expect(result.error).toBeNull();
    expect(result.url).toBe('https://test.supabase.co/storage/v1/object/public/profile-pictures/user-123/test-uuid.jpg');
    
    // Should have called upload 3 times (initial + 2 retries)
    expect(mockUpload).toHaveBeenCalledTimes(3);
    
    // Should have taken at least 3 seconds due to exponential backoff (1s + 2s)
    expect(endTime - startTime).toBeGreaterThanOrEqual(3000);
  }, 10000); // 10 second timeout for this test

  it('should not retry on validation errors', async () => {
    const mockAsset: ImageAsset = {
      uri: 'file://invalid-file.txt',
      fileName: 'invalid-file.txt',
      fileSize: 1024,
      type: 'text/plain',
    };

    // Mock file validation utilities to return invalid file type
    const { getFileInfo, isValidImageType, isValidFileSize, getFileExtension } = require('../../utils/fileValidation');
    
    getFileInfo.mockResolvedValue({
      size: 1024,
      mimeType: 'text/plain',
      exists: true,
      uri: 'file://invalid-file.txt',
    });
    
    isValidImageType.mockReturnValue(false); // Invalid file type
    isValidFileSize.mockReturnValue(true);
    getFileExtension.mockReturnValue('txt');

    const result = await uploadProfilePictureFixed('user-123', mockAsset);

    // Should fail immediately without retries
    expect(result.error).toBeInstanceOf(Error);
    expect(result.error?.message).toContain('Invalid file type: text/plain');
    expect(result.url).toBeNull();
  });

  it('should not retry on permission errors', async () => {
    const mockAsset: ImageAsset = {
      uri: 'file://test-image.jpg',
      fileName: 'test-image.jpg',
      fileSize: 1024 * 1024,
      width: 500,
      height: 500,
      type: 'image/jpeg',
    };

    // Mock file validation utilities
    const { getFileInfo, isValidImageType, isValidFileSize, getFileExtension } = require('../../utils/fileValidation');
    
    getFileInfo.mockResolvedValue({
      size: 1024 * 1024,
      mimeType: 'image/jpeg',
      exists: true,
      uri: 'file://test-image.jpg',
    });
    
    isValidImageType.mockReturnValue(true);
    isValidFileSize.mockReturnValue(true);
    getFileExtension.mockReturnValue('jpg');

    // Mock storage operations to return permission error
    const mockUpload = jest.fn().mockResolvedValue({ 
      error: { message: 'Permission denied' } 
    });

    const mockStorageFrom = jest.fn().mockReturnValue({
      upload: mockUpload,
      remove: jest.fn().mockResolvedValue({ error: null }),
    });

    (supabase.storage as any).from = mockStorageFrom;

    const result = await uploadProfilePictureFixed('user-123', mockAsset);

    // Should fail immediately without retries
    expect(result.error).toBeInstanceOf(Error);
    expect(result.error?.message).toContain('Permission denied');
    expect(result.url).toBeNull();
    
    // Should only call upload once (no retries)
    expect(mockUpload).toHaveBeenCalledTimes(1);
  });

  it('should fail after maximum retry attempts', async () => {
    const mockAsset: ImageAsset = {
      uri: 'file://test-image.jpg',
      fileName: 'test-image.jpg',
      fileSize: 1024 * 1024,
      width: 500,
      height: 500,
      type: 'image/jpeg',
    };

    // Mock file validation utilities
    const { getFileInfo, isValidImageType, isValidFileSize, getFileExtension } = require('../../utils/fileValidation');
    
    getFileInfo.mockResolvedValue({
      size: 1024 * 1024,
      mimeType: 'image/jpeg',
      exists: true,
      uri: 'file://test-image.jpg',
    });
    
    isValidImageType.mockReturnValue(true);
    isValidFileSize.mockReturnValue(true);
    getFileExtension.mockReturnValue('jpg');

    // Mock storage operations to always fail with network error
    const mockUpload = jest.fn().mockResolvedValue({ 
      error: { message: 'Network timeout' } 
    });

    const mockStorageFrom = jest.fn().mockReturnValue({
      upload: mockUpload,
      remove: jest.fn().mockResolvedValue({ error: null }),
    });

    (supabase.storage as any).from = mockStorageFrom;

    const result = await uploadProfilePictureFixed('user-123', mockAsset);

    // Should fail after all retries
    expect(result.error).toBeInstanceOf(Error);
    expect(result.error?.message).toContain('Network timeout');
    expect(result.url).toBeNull();
    
    // Should call upload 3 times (initial + 2 retries)
    expect(mockUpload).toHaveBeenCalledTimes(3);
  }, 10000); // 10 second timeout for this test
});