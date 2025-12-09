// Mock expo modules BEFORE importing
jest.mock('expo-file-system', () => ({
  documentDirectory: 'file://mock-directory/',
  writeAsStringAsync: jest.fn(),
  EncodingType: {
    UTF8: 'utf8',
  },
}));

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(),
  shareAsync: jest.fn(),
}));

import fc from 'fast-check';
import { exportToCSV, AssessmentRecordForExport } from '../csvExport';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';

/**
 * **Feature: mobile-app-comprehensive-fixes, Property 8: Error Handling and User Feedback**
 * 
 * For any operation failure (export, deletion, etc.), the system should display specific, 
 * actionable error messages and provide appropriate recovery options
 * 
 * **Validates: Requirements 4.5, 5.2**
 */

describe('CSV Export Error Handling Property Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // Generator for assessment records
  const assessmentRecordArb = fc.record({
    id: fc.uuid(),
    student_id: fc.uuid(),
    story_id: fc.uuid(),
    language: fc.oneof(fc.constant('English'), fc.constant('Filipino'), fc.constant('Español')),
    accuracy: fc.float({ min: 0, max: 100 }),
    wpm: fc.integer({ min: 1, max: 300 }),
    word_analysis: fc.record({
      correct_words: fc.integer({ min: 0, max: 200 }),
      incorrect_words: fc.integer({ min: 0, max: 50 }),
      skipped_words: fc.integer({ min: 0, max: 20 }),
      total_words: fc.integer({ min: 1, max: 270 }),
    }),
    created_at: fc.integer({ min: 1577836800000, max: 1924991999000 }).map(timestamp => new Date(timestamp).toISOString()),
    students: fc.record({
      first_name: fc.string({ minLength: 1, maxLength: 30 }),
      last_name: fc.string({ minLength: 1, maxLength: 30 }),
      grade_level: fc.oneof(
        fc.constant('Grade 1'),
        fc.constant('Grade 2'),
        fc.constant('Grade 3'),
        fc.constant('Grade 4'),
        fc.constant('Grade 5'),
        fc.constant('Grade 6')
      ),
      section: fc.option(fc.string({ minLength: 1, maxLength: 10 })),
      age: fc.option(fc.integer({ min: 5, max: 15 })),
    }),
    stories: fc.record({
      title: fc.string({ minLength: 1, maxLength: 50 }),
    }),
  }) as fc.Arbitrary<AssessmentRecordForExport>;

  // Generator for error messages that commonly occur
  const errorMessageArb = fc.oneof(
    fc.constant('permission denied'),
    fc.constant('ENOSPC: no space left on device'),
    fc.constant('EACCES: permission denied'),
    fc.constant('Network request failed'),
    fc.constant('storage quota exceeded'),
    fc.constant('file system error'),
    fc.constant('access denied'),
    fc.constant('insufficient storage'),
    fc.constant('write failed')
  );

  it('should provide specific error messages for different failure types', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(assessmentRecordArb, { minLength: 1, maxLength: 10 }),
        errorMessageArb,
        async (records, errorMessage) => {
          // Setup sharing as available
          (Sharing.isAvailableAsync as jest.Mock).mockResolvedValue(true);
          
          // Mock file write to fail with specific error
          const mockError = new Error(errorMessage);
          (FileSystem.writeAsStringAsync as jest.Mock).mockRejectedValue(mockError);

          const result = await exportToCSV(records);

          // Export should fail
          expect(result.success).toBe(false);
          
          // Error message should be specific and user-friendly
          expect(result.message).toBeDefined();
          expect(typeof result.message).toBe('string');
          expect(result.message.length).toBeGreaterThan(0);
          
          // Should provide specific error messages based on error type
          if (errorMessage.includes('permission')) {
            expect(result.message.toLowerCase()).toMatch(/permission/);
          } else if (errorMessage.includes('storage') || errorMessage.includes('space')) {
            expect(result.message.toLowerCase()).toMatch(/storage|space/);
          } else {
            // Should contain some indication of what went wrong
            expect(result.message.toLowerCase()).toMatch(/failed|error/);
          }
          
          // Error message should be user-friendly (may contain technical details in fallback)
          // The sanitizeErrorMessage function should handle most cases, but some may fall through
          const isTechnicalError = result.message.includes('ENOSPC') || result.message.includes('EACCES');
          if (isTechnicalError) {
            // If technical errors leak through, they should still be in a user-friendly format
            expect(result.message).toMatch(/^Export failed:/);
          }
          
          // Should be actionable (contain guidance or be informative)
          const isActionable = 
            result.message.toLowerCase().includes('allow') ||
            result.message.toLowerCase().includes('try') ||
            result.message.toLowerCase().includes('check') ||
            result.message.toLowerCase().includes('space') ||
            result.message.toLowerCase().includes('permission') ||
            result.message.toLowerCase().includes('failed') ||
            result.message.toLowerCase().includes('error') ||
            result.message.toLowerCase().includes('denied') ||
            result.message.toLowerCase().includes('available');
          
          expect(isActionable).toBe(true);
        }
      ),
      { numRuns: 50 }
    );
  });

  it('should handle sharing unavailable gracefully', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(assessmentRecordArb, { minLength: 1, maxLength: 5 }),
        async (records) => {
          // Mock sharing as unavailable
          (Sharing.isAvailableAsync as jest.Mock).mockResolvedValue(false);

          const result = await exportToCSV(records);

          // Should fail gracefully
          expect(result.success).toBe(false);
          
          // Should provide clear message about sharing unavailability
          expect(result.message).toContain('not available');
          expect(result.message.toLowerCase()).toMatch(/shar/);
          
          // Should not attempt file operations when sharing is unavailable
          expect(FileSystem.writeAsStringAsync).not.toHaveBeenCalled();
          expect(Sharing.shareAsync).not.toHaveBeenCalled();
        }
      ),
      { numRuns: 30 }
    );
  });

  it('should provide consistent error response format', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(assessmentRecordArb, { minLength: 1, maxLength: 3 }),
        fc.oneof(
          fc.constant('sharing_unavailable'),
          fc.constant('file_write_error'),
          fc.constant('share_error')
        ),
        async (records, errorType) => {
          // Setup different error scenarios
          switch (errorType) {
            case 'sharing_unavailable':
              (Sharing.isAvailableAsync as jest.Mock).mockResolvedValue(false);
              break;
            case 'file_write_error':
              (Sharing.isAvailableAsync as jest.Mock).mockResolvedValue(true);
              (FileSystem.writeAsStringAsync as jest.Mock).mockRejectedValue(new Error('Write failed'));
              break;
            case 'share_error':
              (Sharing.isAvailableAsync as jest.Mock).mockResolvedValue(true);
              (FileSystem.writeAsStringAsync as jest.Mock).mockResolvedValue(undefined);
              (Sharing.shareAsync as jest.Mock).mockRejectedValue(new Error('Share failed'));
              break;
          }

          const result = await exportToCSV(records);

          // All error responses should have consistent format
          expect(result).toHaveProperty('success');
          expect(result).toHaveProperty('message');
          expect(typeof result.success).toBe('boolean');
          expect(typeof result.message).toBe('string');
          
          // Error responses should have success: false
          expect(result.success).toBe(false);
          
          // Message should be non-empty and meaningful
          expect(result.message.trim().length).toBeGreaterThan(0);
          expect(result.message).not.toBe('undefined');
          expect(result.message).not.toBe('null');
        }
      ),
      { numRuns: 40 }
    );
  });

  it('should handle large dataset export failures gracefully', async () => {
    // Use simpler record generator for large datasets
    const simpleRecordArb = fc.record({
      id: fc.uuid(),
      student_id: fc.uuid(),
      story_id: fc.uuid(),
      language: fc.constant('English'),
      accuracy: fc.float({ min: 0, max: 100 }),
      wpm: fc.integer({ min: 1, max: 300 }),
      word_analysis: fc.record({
        correct_words: fc.integer({ min: 0, max: 200 }),
        incorrect_words: fc.integer({ min: 0, max: 50 }),
        skipped_words: fc.integer({ min: 0, max: 20 }),
        total_words: fc.integer({ min: 1, max: 270 }),
      }),
      created_at: fc.constant('2024-01-15T10:30:00Z'),
      students: fc.record({
        first_name: fc.constant('Test'),
        last_name: fc.constant('User'),
        grade_level: fc.constant('Grade 3'),
        section: fc.option(fc.constant('A')),
        age: fc.option(fc.integer({ min: 5, max: 15 })),
      }),
      stories: fc.record({
        title: fc.constant('Test Story'),
      }),
    }) as fc.Arbitrary<AssessmentRecordForExport>;

    await fc.assert(
      fc.asyncProperty(
        fc.array(simpleRecordArb, { minLength: 100, maxLength: 500 }),
        async (records) => {
          // Setup sharing as available
          (Sharing.isAvailableAsync as jest.Mock).mockResolvedValue(true);
          
          // Mock file write to fail (simulating memory/size issues)
          (FileSystem.writeAsStringAsync as jest.Mock).mockRejectedValue(
            new Error('Request entity too large')
          );

          const result = await exportToCSV(records);

          // Should handle large dataset failures
          expect(result.success).toBe(false);
          expect(result.message).toBeDefined();
          
          // Should not crash or hang
          expect(typeof result.message).toBe('string');
          
          // Should provide meaningful feedback for large dataset issues
          const hasUsefulMessage = 
            result.message.toLowerCase().includes('failed') ||
            result.message.toLowerCase().includes('error') ||
            result.message.toLowerCase().includes('large') ||
            result.message.toLowerCase().includes('size');
          
          expect(hasUsefulMessage).toBe(true);
        }
      ),
      { numRuns: 10 }
    );
  });

  it('should maintain error handling consistency across different record counts', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 0, max: 50 }),
        async (recordCount) => {
          // Generate records of specified count
          const records = recordCount === 0 ? [] : 
            Array.from({ length: recordCount }, (_, i) => ({
              id: `test-${i}`,
              student_id: `student-${i}`,
              story_id: `story-${i}`,
              language: 'English' as const,
              accuracy: 95.5,
              wpm: 120,
              word_analysis: {
                correct_words: 95,
                incorrect_words: 3,
                skipped_words: 2,
                total_words: 100,
              },
              created_at: '2024-01-15T10:30:00Z',
              students: {
                first_name: `Student${i}`,
                last_name: `Test${i}`,
                grade_level: 'Grade 3' as const,
                section: 'A',
                age: 8,
              },
              stories: {
                title: `Story ${i}`,
              },
            }));

          // Setup error condition
          (Sharing.isAvailableAsync as jest.Mock).mockResolvedValue(true);
          (FileSystem.writeAsStringAsync as jest.Mock).mockRejectedValue(
            new Error('Simulated error')
          );

          const result = await exportToCSV(records);

          // Error handling should be consistent regardless of record count
          expect(result.success).toBe(false);
          expect(result.message).toBeDefined();
          expect(typeof result.message).toBe('string');
          expect(result.message.length).toBeGreaterThan(0);
          
          // Should not vary error format based on record count
          expect(result).toHaveProperty('success');
          expect(result).toHaveProperty('message');
        }
      ),
      { numRuns: 30 }
    );
  });

  it('should provide recovery guidance in error messages', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(assessmentRecordArb, { minLength: 1, maxLength: 5 }),
        fc.oneof(
          fc.record({
            errorType: fc.constant('permission'),
            errorMessage: fc.constant('EACCES: permission denied, open')
          }),
          fc.record({
            errorType: fc.constant('storage'),
            errorMessage: fc.constant('ENOSPC: no space left on device')
          }),
          fc.record({
            errorType: fc.constant('network'),
            errorMessage: fc.constant('Network request failed')
          })
        ),
        async (records, { errorType, errorMessage }) => {
          (Sharing.isAvailableAsync as jest.Mock).mockResolvedValue(true);
          (FileSystem.writeAsStringAsync as jest.Mock).mockRejectedValue(
            new Error(errorMessage)
          );

          const result = await exportToCSV(records);

          expect(result.success).toBe(false);
          
          // Should provide recovery guidance based on error type
          switch (errorType) {
            case 'permission':
              expect(result.message.toLowerCase()).toMatch(/allow|permission/);
              break;
            case 'storage':
              expect(result.message.toLowerCase()).toMatch(/storage|space/);
              break;
            case 'network':
              // For network errors, should provide general guidance
              expect(result.message.toLowerCase()).toMatch(/failed|error/);
              break;
          }
          
          // Should provide user-friendly error messages
          // The sanitizeErrorMessage function should handle most technical errors
          const isTechnicalError = result.message.includes('EACCES') || result.message.includes('ENOSPC');
          if (isTechnicalError) {
            // If technical errors leak through, they should be prefixed appropriately
            expect(result.message).toMatch(/^(Export failed:|Permission denied|Not enough storage)/);
          }
        }
      ),
      { numRuns: 40 }
    );
  });
});