/**
 * Tests for unique file naming functionality in settingsApi
 * Requirements: 7.3 - Prevent file name conflicts with timestamp or UUID
 */

import { generateUniqueFilePath } from '../settingsApi';

describe('Unique File Naming', () => {
  describe('generateUniqueFilePath', () => {
    it('should generate unique file paths for the same user', () => {
      const userId = 'test-user-123';
      const fileName = 'profile.jpg';
      const mimeType = 'image/jpeg';

      const path1 = generateUniqueFilePath(userId, fileName, mimeType);
      const path2 = generateUniqueFilePath(userId, fileName, mimeType);

      expect(path1).not.toBe(path2);
      expect(path1).toMatch(/^test-user-123\/[0-9a-f-]+\.jpg$/);
      expect(path2).toMatch(/^test-user-123\/[0-9a-f-]+\.jpg$/);
    });

    it('should handle different image types correctly', () => {
      const userId = 'test-user-123';
      
      const testCases = [
        { fileName: 'image.jpg', mimeType: 'image/jpeg', expectedExt: 'jpg' },
        { fileName: 'image.jpeg', mimeType: 'image/jpeg', expectedExt: 'jpeg' },
        { fileName: 'image.png', mimeType: 'image/png', expectedExt: 'png' },
        { fileName: 'image.gif', mimeType: 'image/gif', expectedExt: 'gif' },
        { fileName: 'image.webp', mimeType: 'image/webp', expectedExt: 'webp' },
      ];

      testCases.forEach(({ fileName, mimeType, expectedExt }) => {
        const filePath = generateUniqueFilePath(userId, fileName, mimeType);
        expect(filePath).toMatch(new RegExp(`^${userId}/[0-9a-f-]+\\.${expectedExt}$`));
      });
    });

    it('should use MIME type when filename has no extension', () => {
      const userId = 'test-user-123';
      const fileName = 'profile';
      const mimeType = 'image/png';

      const filePath = generateUniqueFilePath(userId, fileName, mimeType);
      expect(filePath).toMatch(/^test-user-123\/[0-9a-f-]+\.png$/);
    });

    it('should use MIME type when filename is undefined', () => {
      const userId = 'test-user-123';
      const mimeType = 'image/webp';

      const filePath = generateUniqueFilePath(userId, undefined, mimeType);
      expect(filePath).toMatch(/^test-user-123\/[0-9a-f-]+\.webp$/);
    });

    it('should fallback to jpg when no extension or MIME type is provided', () => {
      const userId = 'test-user-123';

      const filePath = generateUniqueFilePath(userId);
      expect(filePath).toMatch(/^test-user-123\/[0-9a-f-]+\.jpg$/);
    });

    it('should handle invalid filename characters', () => {
      const userId = 'test-user-123';
      const fileName = 'profile@#$%.jpg';
      const mimeType = 'image/jpeg';

      const filePath = generateUniqueFilePath(userId, fileName, mimeType);
      expect(filePath).toMatch(/^test-user-123\/[0-9a-f-]+\.jpg$/);
    });

    it('should throw error for invalid userId', () => {
      expect(() => generateUniqueFilePath('')).toThrow('Invalid userId');
      expect(() => generateUniqueFilePath('   ')).toThrow('Invalid userId');
      expect(() => generateUniqueFilePath(null as any)).toThrow('Invalid userId');
      expect(() => generateUniqueFilePath(undefined as any)).toThrow('Invalid userId');
    });

    it('should generate paths with proper UUID format', () => {
      const userId = 'test-user-123';
      const fileName = 'profile.jpg';

      const filePath = generateUniqueFilePath(userId, fileName);
      const pathParts = filePath.split('/');
      const fileNamePart = pathParts[1];
      const uuidPart = fileNamePart.split('.')[0];

      // UUID v4 format: xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
      expect(uuidPart).toMatch(uuidRegex);
    });

    it('should handle edge case MIME types', () => {
      const userId = 'test-user-123';
      
      const edgeCases = [
        { mimeType: 'image/jpeg', expectedExt: 'jpg' },
        { mimeType: 'image/jpg', expectedExt: 'jpg' },
        { mimeType: 'application/octet-stream', expectedExt: 'jpg' }, // fallback
        { mimeType: '', expectedExt: 'jpg' }, // empty string
        { mimeType: 'invalid/type', expectedExt: 'jpg' }, // invalid MIME type
      ];

      edgeCases.forEach(({ mimeType, expectedExt }) => {
        const filePath = generateUniqueFilePath(userId, undefined, mimeType);
        expect(filePath).toMatch(new RegExp(`^${userId}/[0-9a-f-]+\\.${expectedExt}$`));
      });
    });

    it('should generate unique paths across multiple calls', () => {
      const userId = 'test-user-123';
      const fileName = 'profile.jpg';
      const mimeType = 'image/jpeg';
      
      const paths = new Set<string>();
      const iterations = 100;

      for (let i = 0; i < iterations; i++) {
        const path = generateUniqueFilePath(userId, fileName, mimeType);
        expect(paths.has(path)).toBe(false); // Should not have duplicates
        paths.add(path);
      }

      expect(paths.size).toBe(iterations);
    });

    it('should handle long userIds appropriately', () => {
      const longUserId = 'a'.repeat(200); // Very long user ID
      const fileName = 'profile.jpg';

      const filePath = generateUniqueFilePath(longUserId, fileName);
      expect(filePath).toContain(longUserId);
      expect(filePath).toMatch(/\.jpg$/);
    });

    it('should preserve case sensitivity in userId', () => {
      const userId1 = 'TestUser123';
      const userId2 = 'testuser123';
      const fileName = 'profile.jpg';

      const path1 = generateUniqueFilePath(userId1, fileName);
      const path2 = generateUniqueFilePath(userId2, fileName);

      expect(path1).toContain('TestUser123');
      expect(path2).toContain('testuser123');
      expect(path1.split('/')[0]).not.toBe(path2.split('/')[0]);
    });

    it('should handle special characters in userId', () => {
      const userId = 'user-123_test@domain.com';
      const fileName = 'profile.jpg';

      const filePath = generateUniqueFilePath(userId, fileName);
      expect(filePath).toContain(userId);
      expect(filePath).toMatch(/\.jpg$/);
    });
  });

  describe('File Extension Handling', () => {
    it('should prioritize filename extension over MIME type', () => {
      const userId = 'test-user';
      const fileName = 'image.png';
      const mimeType = 'image/jpeg'; // Different from filename extension

      const filePath = generateUniqueFilePath(userId, fileName, mimeType);
      expect(filePath).toMatch(/\.png$/); // Should use filename extension
    });

    it('should use MIME type when filename extension is invalid', () => {
      const userId = 'test-user';
      const fileName = 'image.invalid';
      const mimeType = 'image/webp';

      const filePath = generateUniqueFilePath(userId, fileName, mimeType);
      expect(filePath).toMatch(/\.webp$/); // Should fallback to MIME type
    });

    it('should handle multiple dots in filename', () => {
      const userId = 'test-user';
      const fileName = 'my.profile.image.jpg';
      const mimeType = 'image/jpeg';

      const filePath = generateUniqueFilePath(userId, fileName, mimeType);
      expect(filePath).toMatch(/\.jpg$/); // Should use last extension
    });

    it('should handle filename with query parameters', () => {
      const userId = 'test-user';
      const fileName = 'image.jpg?v=123&size=large';
      const mimeType = 'image/jpeg';

      const filePath = generateUniqueFilePath(userId, fileName, mimeType);
      expect(filePath).toMatch(/\.jpg$/); // Should extract extension correctly
    });
  });

  describe('Conflict Prevention', () => {
    it('should generate different paths for rapid successive calls', async () => {
      const userId = 'test-user';
      const fileName = 'profile.jpg';
      
      const paths: string[] = [];
      
      // Generate multiple paths in rapid succession
      for (let i = 0; i < 10; i++) {
        paths.push(generateUniqueFilePath(userId, fileName));
      }
      
      // All paths should be unique
      const uniquePaths = new Set(paths);
      expect(uniquePaths.size).toBe(paths.length);
    });

    it('should generate different UUIDs even with identical inputs', () => {
      const userId = 'test-user';
      const fileName = 'profile.jpg';
      const mimeType = 'image/jpeg';
      
      const path1 = generateUniqueFilePath(userId, fileName, mimeType);
      const path2 = generateUniqueFilePath(userId, fileName, mimeType);
      
      // Extract UUIDs from paths
      const uuid1 = path1.split('/')[1].split('.')[0];
      const uuid2 = path2.split('/')[1].split('.')[0];
      
      expect(uuid1).not.toBe(uuid2);
    });

    it('should handle concurrent path generation', async () => {
      const userId = 'test-user';
      const fileName = 'profile.jpg';
      
      // Generate paths concurrently
      const promises = Array.from({ length: 20 }, () => 
        Promise.resolve(generateUniqueFilePath(userId, fileName))
      );
      
      const paths = await Promise.all(promises);
      const uniquePaths = new Set(paths);
      
      expect(uniquePaths.size).toBe(paths.length);
    });
  });
});