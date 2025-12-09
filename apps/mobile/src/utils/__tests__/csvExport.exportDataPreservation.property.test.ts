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
import { exportToCSV, generateCSV, AssessmentRecordForExport } from '../csvExport';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';

/**
 * **Feature: assessment-critical-fixes, Property 17: Export data preservation**
 * 
 * Property: For any CSV export operation, the source assessment records should remain unchanged in the database
 * Validates: Requirements 6.3
 */

describe('CSV Export Data Preservation Property Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    
    // Setup default mocks
    (Sharing.isAvailableAsync as jest.Mock).mockResolvedValue(true);
    (FileSystem.writeAsStringAsync as jest.Mock).mockResolvedValue(undefined);
    (Sharing.shareAsync as jest.Mock).mockResolvedValue(undefined);
  });

  // Generator for valid assessment records
  const assessmentRecordArbitrary = fc.record({
    id: fc.uuid(),
    student_id: fc.uuid(),
    story_id: fc.uuid(),
    language: fc.constantFrom('English', 'Filipino', 'Cebuano'),
    accuracy: fc.float({ min: 0, max: 100 }),
    wpm: fc.integer({ min: 0, max: 300 }),
    word_analysis: fc.record({
      correct_words: fc.integer({ min: 0, max: 200 }),
      incorrect_words: fc.integer({ min: 0, max: 50 }),
      skipped_words: fc.integer({ min: 0, max: 20 }),
      total_words: fc.integer({ min: 1, max: 200 }),
      duration: fc.option(fc.integer({ min: 10, max: 600 })),
    }),
    created_at: fc.date().map(d => d.toISOString()),
    is_deleted: fc.constantFrom(false, undefined), // Only active records
    students: fc.record({
      first_name: fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
      last_name: fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
      middle_name: fc.option(fc.string({ minLength: 1, maxLength: 50 })),
      grade_level: fc.constantFrom('Grade 1', 'Grade 2', 'Grade 3', 'Grade 4', 'Grade 5', 'Grade 6'),
      section: fc.option(fc.string({ minLength: 1, maxLength: 10 })),
      age: fc.option(fc.integer({ min: 5, max: 15 })),
      gender: fc.option(fc.constantFrom('Male', 'Female', 'Other')),
      sex: fc.option(fc.constantFrom('M', 'F')),
    }),
    stories: fc.record({
      title: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
    }),
  });

  test('Property 17: Export data preservation - source records remain unchanged after export', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(assessmentRecordArbitrary, { minLength: 1, maxLength: 10 }),
        async (originalRecords) => {
          // Create deep copy of original records for comparison
          const originalRecordsCopy = JSON.parse(JSON.stringify(originalRecords));
          
          // Perform export operation
          const result = await exportToCSV(originalRecords);
          
          // The key property is data preservation, regardless of export success
          // If export fails due to validation, that's a separate concern
          // The important thing is that source data is never modified
          
          // Verify that original records are completely unchanged
          expect(originalRecords).toEqual(originalRecordsCopy);
          
          // Verify that no properties were added, modified, or deleted
          for (let i = 0; i < originalRecords.length; i++) {
            const original = originalRecords[i];
            const copy = originalRecordsCopy[i];
            
            // Check all top-level properties
            expect(Object.keys(original)).toEqual(Object.keys(copy));
            expect(original.id).toBe(copy.id);
            expect(original.accuracy).toBe(copy.accuracy);
            expect(original.wpm).toBe(copy.wpm);
            expect(original.language).toBe(copy.language);
            
            // Check nested objects are unchanged
            expect(original.students).toEqual(copy.students);
            expect(original.stories).toEqual(copy.stories);
            expect(original.word_analysis).toEqual(copy.word_analysis);
          }
          
          // If export succeeded, verify it was due to valid data, not data modification
          if (result.success) {
            // Export succeeded with original data intact - this is the ideal case
            expect(originalRecords).toEqual(originalRecordsCopy);
          } else {
            // Export failed but data should still be preserved
            expect(originalRecords).toEqual(originalRecordsCopy);
            // Log the failure reason for debugging (but don't fail the test)
            console.log('Export failed (data still preserved):', result.message);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  test('Property 17: CSV generation preserves source data - generateCSV does not modify input', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(assessmentRecordArbitrary, { minLength: 1, maxLength: 5 }),
        async (originalRecords) => {
          // Create deep copy for comparison
          const originalRecordsCopy = JSON.parse(JSON.stringify(originalRecords));
          
          // Generate CSV content
          const csvContent = generateCSV(originalRecords);
          
          // Verify CSV was generated
          expect(typeof csvContent).toBe('string');
          expect(csvContent.length).toBeGreaterThan(0);
          
          // Verify original records are completely unchanged
          expect(originalRecords).toEqual(originalRecordsCopy);
          
          // Verify specific fields that might be tempting to modify during processing
          for (let i = 0; i < originalRecords.length; i++) {
            const original = originalRecords[i];
            const copy = originalRecordsCopy[i];
            
            // These fields are commonly processed and should remain unchanged
            expect(original.students.first_name).toBe(copy.students.first_name);
            expect(original.students.last_name).toBe(copy.students.last_name);
            expect(original.stories.title).toBe(copy.stories.title);
            expect(original.accuracy).toBe(copy.accuracy);
            expect(original.wpm).toBe(copy.wpm);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  test('Property 17: Multiple export operations preserve data integrity', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(assessmentRecordArbitrary, { minLength: 1, maxLength: 3 }),
        async (originalRecords) => {
          // Create deep copy for comparison
          const originalRecordsCopy = JSON.parse(JSON.stringify(originalRecords));
          
          // Perform multiple export operations
          const result1 = await exportToCSV(originalRecords);
          const result2 = await exportToCSV(originalRecords);
          const result3 = await exportToCSV(originalRecords);
          
          // The key property is that data is preserved across multiple operations
          // Original records should remain unchanged after multiple exports
          expect(originalRecords).toEqual(originalRecordsCopy);
          
          // Verify that repeated exports don't cause cumulative changes
          for (const record of originalRecords) {
            expect(record).toEqual(
              originalRecordsCopy.find(copy => copy.id === record.id)
            );
          }
          
          // If any export succeeded, verify consistency
          const successfulExports = [result1, result2, result3].filter(r => r.success);
          if (successfulExports.length > 0) {
            // All successful exports should have same behavior with unchanged data
            expect(originalRecords).toEqual(originalRecordsCopy);
          }
        }
      ),
      { numRuns: 50 }
    );
  });

  test('Property 17: Export with special characters preserves original data', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(assessmentRecordArbitrary, { minLength: 1, maxLength: 3 }).map(records =>
          records.map(record => ({
            ...record,
            students: {
              ...record.students,
              first_name: record.students.first_name + ',"\'',
              last_name: record.students.last_name + '\n\t',
            },
            stories: {
              ...record.stories,
              title: record.stories.title + ',"\n',
            },
          }))
        ),
        async (recordsWithSpecialChars) => {
          // Create deep copy for comparison
          const originalCopy = JSON.parse(JSON.stringify(recordsWithSpecialChars));
          
          // Export records with special characters
          const result = await exportToCSV(recordsWithSpecialChars);
          
          // The key property is data preservation, regardless of export success
          // Original records with special characters should be preserved exactly
          expect(recordsWithSpecialChars).toEqual(originalCopy);
          
          // Verify special characters are preserved in specific fields
          for (let i = 0; i < recordsWithSpecialChars.length; i++) {
            expect(recordsWithSpecialChars[i].students.first_name).toBe(
              originalCopy[i].students.first_name
            );
            expect(recordsWithSpecialChars[i].stories.title).toBe(
              originalCopy[i].stories.title
            );
          }
          
          // Log result for debugging but don't fail on export failure
          if (!result.success) {
            console.log('Export with special chars failed (data preserved):', result.message);
          }
        }
      ),
      { numRuns: 30 }
    );
  });
});