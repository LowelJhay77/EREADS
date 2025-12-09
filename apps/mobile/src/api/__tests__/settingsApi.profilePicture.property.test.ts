import * as fc from 'fast-check';
import { uploadProfilePicture } from '../settingsApi';
import { supabase } from '../supabaseClient';

/**
 * Property-Based Tests for Profile Picture Upload
 * Feature: auth-profile-refactor, Property 17: Profile picture upload round-trip
 * Validates: Requirements 6.1, 6.2, 6.3, 6.4
 */

// Mock the supabase client
jest.mock('../supabaseClient', () => ({
  supabase: {
    storage: {
      from: jest.fn(),
    },
    from: jest.fn(),
  },
}));

// Mock Blob if not available
if (typeof Blob === 'undefined') {
  (global as any).Blob = class Blob {
    type: string;
    size: number;
    constructor(parts: any[], options?: { type?: string; lastModified?: number }) {
      this.type = options?.type || '';
      this.size = JSON.stringify(parts).length;
    }
  };
}

// Mock fetch globally
(global as any).fetch = jest.fn();

describe('Settings API - Profile Picture Upload (Property-Based Tests)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  /**
   * Property 17: Profile picture upload round-trip
   * For any valid image file, uploading it should result in:
   * (1) successful upload to Supabase Storage
   * (2) retrieval of public URL
   * (3) saving URL to profile_picture_url column
   * (4) display of success message
   */
  describe('Property 17: Profile picture upload round-trip', () => {
    it('should successfully upload any valid image and return public URL', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(), // userId
          fc.string({ minLength: 1, maxLength: 50 }), // fileName
          fc.constantFrom('image/jpeg', 'image/png', 'image/gif', 'image/webp'), // mimeType
          async (userId, fileName, mimeType) => {
            // Create a mock blob
            const mockBlob = new Blob(['fake-image-data'], { type: mimeType } as any);

            // Mock fetch to return the blob
            (global.fetch as jest.Mock).mockResolvedValueOnce({
              blob: jest.fn().mockResolvedValue(mockBlob),
            });

            // Mock storage upload
            const mockUpload = jest.fn().mockResolvedValue({
              data: { path: `${userId}/test-${fileName}` },
              error: null,
            });

            // Mock getPublicUrl
            const mockPublicUrl = `https://example.com/storage/${userId}/test-${fileName}`;
            const mockGetPublicUrl = jest.fn().mockReturnValue({
              data: { publicUrl: mockPublicUrl },
            });

            // Mock database update
            const mockUpdate = jest.fn().mockReturnThis();
            const mockEq = jest.fn().mockResolvedValue({
              data: { id: userId, profile_picture_url: mockPublicUrl },
              error: null,
            });

            // Setup mocks
            (supabase.storage.from as jest.Mock).mockReturnValue({
              upload: mockUpload,
              getPublicUrl: mockGetPublicUrl,
              remove: jest.fn(),
            });

            (supabase.from as jest.Mock).mockReturnValue({
              update: mockUpdate,
            });

            mockUpdate.mockReturnValue({
              eq: mockEq,
            });

            // Execute upload
            const result = await uploadProfilePicture(userId, 'file://test.jpg', fileName);

            // Verify the round-trip:
            // (1) Upload was called
            expect(mockUpload).toHaveBeenCalled();

            // (2) Public URL was retrieved
            expect(mockGetPublicUrl).toHaveBeenCalled();

            // (3) Database was updated with the URL
            expect(mockUpdate).toHaveBeenCalledWith({ profile_picture_url: mockPublicUrl });
            expect(mockEq).toHaveBeenCalledWith('id', userId);

            // (4) Success result returned (no error)
            expect(result.error).toBeNull();
            expect(result.url).toBe(mockPublicUrl);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should use UUID-based file paths for uniqueness', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(), // userId
          fc.string({ minLength: 1, maxLength: 50 }), // fileName
          async (userId, fileName) => {
            const mockBlob = new Blob(['fake-image-data'], { type: 'image/jpeg' } as any);

            (global.fetch as jest.Mock).mockResolvedValueOnce({
              blob: jest.fn().mockResolvedValue(mockBlob),
            });

            const mockUpload = jest.fn().mockResolvedValue({
              data: { path: `${userId}/uuid-${fileName}` },
              error: null,
            });

            const mockPublicUrl = `https://example.com/storage/${userId}/uuid-${fileName}`;
            const mockGetPublicUrl = jest.fn().mockReturnValue({
              data: { publicUrl: mockPublicUrl },
            });

            const mockUpdate = jest.fn().mockReturnThis();
            const mockEq = jest.fn().mockResolvedValue({
              data: { id: userId, profile_picture_url: mockPublicUrl },
              error: null,
            });

            (supabase.storage.from as jest.Mock).mockReturnValue({
              upload: mockUpload,
              getPublicUrl: mockGetPublicUrl,
              remove: jest.fn(),
            });

            (supabase.from as jest.Mock).mockReturnValue({
              update: mockUpdate,
            });

            mockUpdate.mockReturnValue({
              eq: mockEq,
            });

            await uploadProfilePicture(userId, 'file://test.jpg', fileName);

            // Verify upload was called with a path containing userId
            expect(mockUpload).toHaveBeenCalled();
            const uploadCall = mockUpload.mock.calls[0];
            const filePath = uploadCall[0];

            // File path should start with userId
            expect(filePath).toContain(userId);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should validate file type before upload', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(), // userId
          fc.string({ minLength: 1, maxLength: 50 }), // fileName
          fc.constantFrom('text/plain', 'application/pdf', 'video/mp4'), // invalid mimeType
          async (userId, fileName, invalidMimeType) => {
            const mockBlob = new Blob(['fake-data'], { type: invalidMimeType } as any);

            (global.fetch as jest.Mock).mockResolvedValueOnce({
              blob: jest.fn().mockResolvedValue(mockBlob),
            });

            const result = await uploadProfilePicture(userId, 'file://test.txt', fileName);

            // Should reject non-image files
            expect(result.error).not.toBeNull();
            expect(result.url).toBeNull();
          }
        ),
        { numRuns: 50 }
      );
    });

    it('should validate file size before upload', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(), // userId
          fc.string({ minLength: 1, maxLength: 50 }), // fileName
          async (userId, fileName) => {
            // Create a blob larger than 5MB
            const largeData = new Array(6 * 1024 * 1024).fill('x').join('');
            const mockBlob = new Blob([largeData], { type: 'image/jpeg' } as any);

            (global.fetch as jest.Mock).mockResolvedValueOnce({
              blob: jest.fn().mockResolvedValue(mockBlob),
            });

            const result = await uploadProfilePicture(userId, 'file://test.jpg', fileName);

            // Should reject files larger than 5MB
            expect(result.error).not.toBeNull();
            expect(result.url).toBeNull();
          }
        ),
        { numRuns: 50 }
      );
    });
  });

  /**
   * Property 18: Profile picture upload error handling
   * For any upload or save failure, the system should display an error message with details
   */
  describe('Property 18: Profile picture upload error handling', () => {
    it('should handle storage upload failures and return error', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(), // userId
          fc.string({ minLength: 1, maxLength: 50 }), // fileName
          fc.string({ minLength: 5, maxLength: 100 }), // error message
          async (userId, fileName, errorMessage) => {
            const mockBlob = new Blob(['fake-image-data'], { type: 'image/jpeg' } as any);

            (global.fetch as jest.Mock).mockResolvedValueOnce({
              blob: jest.fn().mockResolvedValue(mockBlob),
            });

            // Mock storage upload failure
            const mockUpload = jest.fn().mockResolvedValue({
              data: null,
              error: new Error(errorMessage),
            });

            (supabase.storage.from as jest.Mock).mockReturnValue({
              upload: mockUpload,
              getPublicUrl: jest.fn(),
              remove: jest.fn(),
            });

            const result = await uploadProfilePicture(userId, 'file://test.jpg', fileName);

            // Should return error
            expect(result.error).not.toBeNull();
            expect(result.url).toBeNull();
            expect(result.error?.message).toContain(errorMessage);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should handle database update failures and cleanup uploaded file', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(), // userId
          fc.string({ minLength: 1, maxLength: 50 }), // fileName
          fc.string({ minLength: 5, maxLength: 100 }), // error message
          async (userId, fileName, errorMessage) => {
            const mockBlob = new Blob(['fake-image-data'], { type: 'image/jpeg' } as any);

            (global.fetch as jest.Mock).mockResolvedValueOnce({
              blob: jest.fn().mockResolvedValue(mockBlob),
            });

            const mockUpload = jest.fn().mockResolvedValue({
              data: { path: `${userId}/test-${fileName}` },
              error: null,
            });

            const mockPublicUrl = `https://example.com/storage/${userId}/test-${fileName}`;
            const mockGetPublicUrl = jest.fn().mockReturnValue({
              data: { publicUrl: mockPublicUrl },
            });

            const mockRemove = jest.fn().mockResolvedValue({
              data: null,
              error: null,
            });

            (supabase.storage.from as jest.Mock).mockReturnValue({
              upload: mockUpload,
              getPublicUrl: mockGetPublicUrl,
              remove: mockRemove,
            });

            // Mock database update failure
            const mockUpdate = jest.fn().mockReturnThis();
            const mockEq = jest.fn().mockResolvedValue({
              data: null,
              error: new Error(errorMessage),
            });

            (supabase.from as jest.Mock).mockReturnValue({
              update: mockUpdate,
            });

            mockUpdate.mockReturnValue({
              eq: mockEq,
            });

            const result = await uploadProfilePicture(userId, 'file://test.jpg', fileName);

            // Should return error
            expect(result.error).not.toBeNull();
            expect(result.url).toBeNull();

            // Should cleanup uploaded file
            expect(mockRemove).toHaveBeenCalled();
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should handle network errors when fetching file', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(), // userId
          fc.string({ minLength: 1, maxLength: 50 }), // fileName
          async (userId, fileName) => {
            // Mock fetch failure
            (global.fetch as jest.Mock).mockRejectedValueOnce(new Error('Network error'));

            const result = await uploadProfilePicture(userId, 'file://test.jpg', fileName);

            // Should return error
            expect(result.error).not.toBeNull();
            expect(result.url).toBeNull();
            expect(result.error?.message).toContain('Network error');
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should provide detailed error messages for all failure types', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(), // userId
          fc.string({ minLength: 1, maxLength: 50 }), // fileName
          fc.constantFrom(
            'Storage quota exceeded',
            'Invalid file format',
            'Database connection failed',
            'Permission denied'
          ), // error types
          async (userId, fileName, errorType) => {
            const mockBlob = new Blob(['fake-image-data'], { type: 'image/jpeg' } as any);

            (global.fetch as jest.Mock).mockResolvedValueOnce({
              blob: jest.fn().mockResolvedValue(mockBlob),
            });

            const mockUpload = jest.fn().mockResolvedValue({
              data: null,
              error: new Error(errorType),
            });

            (supabase.storage.from as jest.Mock).mockReturnValue({
              upload: mockUpload,
              getPublicUrl: jest.fn(),
              remove: jest.fn(),
            });

            const result = await uploadProfilePicture(userId, 'file://test.jpg', fileName);

            // Error message should be preserved
            expect(result.error).not.toBeNull();
            expect(result.error?.message).toContain(errorType);
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
