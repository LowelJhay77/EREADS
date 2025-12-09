import { getPreferences, upsertPreferences, GradeSection, uploadProfilePictureFixed, ImageAsset } from '../settingsApi';
import { supabase } from '../supabaseClient';
import * as FileSystem from 'expo-file-system';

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

describe('Settings API - Preferences', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('getPreferences', () => {
    it('should fetch preferences successfully', async () => {
      const mockPreferences = {
        id: '1',
        teacher_id: 'teacher-123',
        grade_sections: [
          { grade: '1', sections: ['A', 'B'] },
          { grade: '2', sections: ['A'] },
        ],
        created_at: '2024-01-01',
        updated_at: '2024-01-01',
      };

      const mockSelect = jest.fn().mockReturnThis();
      const mockEq = jest.fn().mockReturnThis();
      const mockSingle = jest.fn().mockResolvedValue({
        data: mockPreferences,
        error: null,
      });

      (supabase.from as jest.Mock).mockReturnValue({
        select: mockSelect,
      });
      mockSelect.mockReturnValue({
        eq: mockEq,
      });
      mockEq.mockReturnValue({
        single: mockSingle,
      });

      const result = await getPreferences('teacher-123');

      expect(supabase.from).toHaveBeenCalledWith('preferences');
      expect(mockSelect).toHaveBeenCalledWith('*');
      expect(mockEq).toHaveBeenCalledWith('teacher_id', 'teacher-123');
      expect(result.preferences).toEqual(mockPreferences);
      expect(result.error).toBeNull();
    });

    it('should return null when no preferences exist (PGRST116)', async () => {
      const mockError = { code: 'PGRST116', message: 'No rows returned' };

      const mockSelect = jest.fn().mockReturnThis();
      const mockEq = jest.fn().mockReturnThis();
      const mockSingle = jest.fn().mockResolvedValue({
        data: null,
        error: mockError,
      });

      (supabase.from as jest.Mock).mockReturnValue({
        select: mockSelect,
      });
      mockSelect.mockReturnValue({
        eq: mockEq,
      });
      mockEq.mockReturnValue({
        single: mockSingle,
      });

      const result = await getPreferences('teacher-123');

      expect(result.preferences).toBeNull();
      expect(result.error).toBeNull();
    });

    it('should handle database errors', async () => {
      const mockError = new Error('Database connection failed');

      const mockSelect = jest.fn().mockReturnThis();
      const mockEq = jest.fn().mockReturnThis();
      const mockSingle = jest.fn().mockResolvedValue({
        data: null,
        error: mockError,
      });

      (supabase.from as jest.Mock).mockReturnValue({
        select: mockSelect,
      });
      mockSelect.mockReturnValue({
        eq: mockEq,
      });
      mockEq.mockReturnValue({
        single: mockSingle,
      });

      const result = await getPreferences('teacher-123');

      expect(result.preferences).toBeNull();
      expect(result.error).toBe(mockError);
    });
  });

  describe('upsertPreferences', () => {
    it('should create new preferences successfully', async () => {
      const gradeSections: GradeSection[] = [
        { grade: '1', sections: ['A', 'B', 'C'] },
        { grade: '2', sections: ['A', 'B'] },
      ];

      const mockPreferences = {
        id: '1',
        teacher_id: 'teacher-123',
        grade_sections: gradeSections,
        created_at: '2024-01-01',
        updated_at: '2024-01-01',
      };

      const mockUpsert = jest.fn().mockReturnThis();
      const mockSelect = jest.fn().mockReturnThis();
      const mockSingle = jest.fn().mockResolvedValue({
        data: mockPreferences,
        error: null,
      });

      (supabase.from as jest.Mock).mockReturnValue({
        upsert: mockUpsert,
      });
      mockUpsert.mockReturnValue({
        select: mockSelect,
      });
      mockSelect.mockReturnValue({
        single: mockSingle,
      });

      const result = await upsertPreferences('teacher-123', gradeSections);

      expect(supabase.from).toHaveBeenCalledWith('preferences');
      expect(mockUpsert).toHaveBeenCalledWith(
        expect.objectContaining({
          teacher_id: 'teacher-123',
          grade_sections: gradeSections,
        }),
        { onConflict: 'teacher_id' }
      );
      expect(result.preferences).toEqual(mockPreferences);
      expect(result.error).toBeNull();
    });

    it('should update existing preferences successfully', async () => {
      const gradeSections: GradeSection[] = [
        { grade: '3', sections: ['A'] },
      ];

      const mockPreferences = {
        id: '1',
        teacher_id: 'teacher-123',
        grade_sections: gradeSections,
        created_at: '2024-01-01',
        updated_at: '2024-01-02',
      };

      const mockUpsert = jest.fn().mockReturnThis();
      const mockSelect = jest.fn().mockReturnThis();
      const mockSingle = jest.fn().mockResolvedValue({
        data: mockPreferences,
        error: null,
      });

      (supabase.from as jest.Mock).mockReturnValue({
        upsert: mockUpsert,
      });
      mockUpsert.mockReturnValue({
        select: mockSelect,
      });
      mockSelect.mockReturnValue({
        single: mockSingle,
      });

      const result = await upsertPreferences('teacher-123', gradeSections);

      expect(result.preferences).toEqual(mockPreferences);
      expect(result.error).toBeNull();
    });

    it('should validate teacher ID is required', async () => {
      const gradeSections: GradeSection[] = [
        { grade: '1', sections: ['A'] },
      ];

      const result = await upsertPreferences('', gradeSections);

      expect(result.preferences).toBeNull();
      expect(result.error).toBeInstanceOf(Error);
      expect(result.error?.message).toBe('Teacher ID is required');
    });

    it('should validate grade sections is an array', async () => {
      const result = await upsertPreferences('teacher-123', null as any);

      expect(result.preferences).toBeNull();
      expect(result.error).toBeInstanceOf(Error);
      expect(result.error?.message).toBe('Grade sections must be an array');
    });

    it('should validate grade section structure - missing grade', async () => {
      const invalidGradeSections = [
        { grade: '', sections: ['A'] },
      ];

      const result = await upsertPreferences('teacher-123', invalidGradeSections);

      expect(result.preferences).toBeNull();
      expect(result.error).toBeInstanceOf(Error);
      expect(result.error?.message).toBe('Each grade section must have a valid grade string');
    });

    it('should validate grade section structure - invalid sections', async () => {
      const invalidGradeSections = [
        { grade: '1', sections: 'A' as any },
      ];

      const result = await upsertPreferences('teacher-123', invalidGradeSections);

      expect(result.preferences).toBeNull();
      expect(result.error).toBeInstanceOf(Error);
      expect(result.error?.message).toBe('Each grade section must have a sections array');
    });

    it('should handle database errors', async () => {
      const gradeSections: GradeSection[] = [
        { grade: '1', sections: ['A'] },
      ];

      const mockError = new Error('Database connection failed');

      const mockUpsert = jest.fn().mockReturnThis();
      const mockSelect = jest.fn().mockReturnThis();
      const mockSingle = jest.fn().mockResolvedValue({
        data: null,
        error: mockError,
      });

      (supabase.from as jest.Mock).mockReturnValue({
        upsert: mockUpsert,
      });
      mockUpsert.mockReturnValue({
        select: mockSelect,
      });
      mockSelect.mockReturnValue({
        single: mockSingle,
      });

      const result = await upsertPreferences('teacher-123', gradeSections);

      expect(result.preferences).toBeNull();
      expect(result.error).toBe(mockError);
    });
  });

  describe('uploadProfilePictureFixed', () => {
    it('should upload profile picture using FormData successfully', async () => {
      const mockAsset: ImageAsset = {
        uri: 'file://test-image.jpg',
        fileName: 'test-image.jpg',
        fileSize: 1024 * 1024, // 1MB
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

      // Mock storage operations
      const mockUpload = jest.fn().mockResolvedValue({ error: null });
      const mockGetPublicUrl = jest.fn().mockReturnValue({
        data: { publicUrl: 'https://test.supabase.co/storage/v1/object/public/profile-pictures/user-123/test-uuid.jpg' }
      });
      const mockRemove = jest.fn().mockResolvedValue({ error: null });

      const mockStorageFrom = jest.fn().mockReturnValue({
        upload: mockUpload,
        getPublicUrl: mockGetPublicUrl,
        remove: mockRemove,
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

      const result = await uploadProfilePictureFixed('user-123', mockAsset);

      expect(result.error).toBeNull();
      expect(result.url).toBe('https://test.supabase.co/storage/v1/object/public/profile-pictures/user-123/test-uuid.jpg');
      expect(mockUpload).toHaveBeenCalledWith(
        expect.stringMatching(/^user-123\/.*\.jpg$/),
        expect.any(FormData),
        expect.objectContaining({
          contentType: 'image/jpeg',
          upsert: true,
        })
      );
    });

    it('should handle invalid file type error', async () => {
      const mockAsset: ImageAsset = {
        uri: 'file://test-document.pdf',
        fileName: 'test-document.pdf',
        fileSize: 1024,
        type: 'application/pdf',
      };

      // Mock file validation utilities
      const { getFileInfo, isValidImageType, isValidFileSize, getFileExtension } = require('../../utils/fileValidation');
      
      getFileInfo.mockResolvedValue({
        size: 1024,
        mimeType: 'application/pdf',
        exists: true,
        uri: 'file://test-document.pdf',
      });
      
      isValidImageType.mockReturnValue(false);
      isValidFileSize.mockReturnValue(true);
      getFileExtension.mockReturnValue('pdf');

      const result = await uploadProfilePictureFixed('user-123', mockAsset);

      expect(result.error).toBeInstanceOf(Error);
      expect(result.error?.message).toContain('Invalid file type: application/pdf');
      expect(result.url).toBeNull();
    });

    it('should handle file size too large error', async () => {
      const mockAsset: ImageAsset = {
        uri: 'file://large-image.jpg',
        fileName: 'large-image.jpg',
        fileSize: 10 * 1024 * 1024, // 10MB
        type: 'image/jpeg',
      };

      // Mock file validation utilities
      const { getFileInfo, isValidImageType, isValidFileSize, getFileExtension } = require('../../utils/fileValidation');
      
      getFileInfo.mockResolvedValue({
        size: 10 * 1024 * 1024,
        mimeType: 'image/jpeg',
        exists: true,
        uri: 'file://large-image.jpg',
      });
      
      isValidImageType.mockReturnValue(true);
      isValidFileSize.mockReturnValue(false);
      getFileExtension.mockReturnValue('jpg');

      const result = await uploadProfilePictureFixed('user-123', mockAsset);

      expect(result.error).toBeInstanceOf(Error);
      expect(result.error?.message).toContain('File size exceeds maximum limit of 5MB');
      expect(result.url).toBeNull();
    });
  });
});
