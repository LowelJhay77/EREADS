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
import { exportToCSV, generateCSV, filterActiveRecordsForExport, AssessmentRecordForExport } from '../csvExport';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';

/**
 * **Feature: assessment-critical-fixes, Property 18: Active records only**
 * 
 * Property: For any CSV export, only records where is_deleted = false should be included in the export
 * Validates: Requirements 6.2
 */

describe('CSV Export Active Records Only Property Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    
    // Setup default mocks
    (Sharing.isAvailableAsync as jest.Mock).mockResolvedValue(true);
    (FileSystem.writeAsStringAsync as jest.Mock).mockResolvedValue(undefined);
    (Sharing.shareAsync as jest.Mock).mockResolvedValue(undefined);
  });

  // Generator for assessment records with mixed deletion status
  const mixedRecordsArbitrary = fc.array(
    fc.record({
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
      is_deleted: fc.boolean(), // Mix of true and false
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
    }),
    { minLength: 2, maxLength: 10 }
  );

  test('Property 18: Active records only - filterActiveRecordsForExport excludes deleted records', async () => {
    await fc.assert(
      fc.asyncProperty(
        mixedRecordsArbitrary,
        async (mixedRecords) => {
          // Filter using the function
          const activeRecords = filterActiveRecordsForExport(mixedRecords);
          
          // Verify that all returned records are not deleted
          for (const record of activeRecords) {
            expect(record.is_deleted).not.toBe(true);
          }
          
          // Verify that no deleted records are included
          const deletedRecords = mixedRecords.filter(r => r.is_deleted === true);
          const activeRecordIds = new Set(activeRecords.map(r => r.id));
          
          for (const deletedRecord of deletedRecords) {
            expect(activeRecordIds.has(deletedRecord.id)).toBe(false);
          }
          
          // Verify that all non-deleted records with valid data are included
          const expectedActiveRecords = mixedRecords.filter(r => 
            r.is_deleted !== true && 
            r.id && 
            r.students?.first_name && 
            r.students?.last_name
          );
          
          expect(activeRecords.length).toBe(expectedActiveRecords.length);
        }
      ),
      { numRuns: 100 }
    );
  });

  test('Property 18: CSV generation only processes active records', async () => {
    await fc.assert(
      fc.asyncProperty(
        mixedRecordsArbitrary,
        async (mixedRecords) => {
          // Ensure we have at least one active record for CSV generation
          const hasActiveRecord = mixedRecords.some(r => r.is_deleted !== true);
          if (!hasActiveRecord) {
            // Add at least one active record
            mixedRecords[0] = { ...mixedRecords[0], is_deleted: false };
          }
          
          // Generate CSV content
          const csvContent = generateCSV(mixedRecords);
          
          // Count lines in CSV (header + data rows)
          const lines = csvContent.split('\n').filter(line => line.trim().length > 0);
          const dataRowCount = lines.length - 1; // Subtract header
          
          // Count expected active records
          const activeRecords = filterActiveRecordsForExport(mixedRecords);
          
          // CSV should only contain active records
          expect(dataRowCount).toBe(activeRecords.length);
          
          // Verify no deleted record data appears in CSV
          const deletedRecords = mixedRecords.filter(r => r.is_deleted === true);
          for (const deletedRecord of deletedRecords) {
            // Check that deleted record's unique data doesn't appear in CSV
            const uniqueData = `${deletedRecord.students.first_name} ${deletedRecord.students.last_name}`;
            if (uniqueData.trim().length > 2) { // Only check if meaningful data
              // Allow for the case where active records might have same name
              const activeWithSameName = activeRecords.some(ar => 
                `${ar.students.first_name} ${ar.students.last_name}` === uniqueData
              );
              if (!activeWithSameName) {
                expect(csvContent.includes(uniqueData)).toBe(false);
              }
            }
          }
        }
      ),
      { numRuns: 50 }
    );
  });

  test('Property 18: Export function filters out deleted records', async () => {
    await fc.assert(
      fc.asyncProperty(
        mixedRecordsArbitrary,
        async (mixedRecords) => {
          // Ensure we have at least one active record
          const hasActiveRecord = mixedRecords.some(r => r.is_deleted !== true);
          if (!hasActiveRecord) {
            mixedRecords[0] = { ...mixedRecords[0], is_deleted: false };
          }
          
          // Count active and deleted records
          const activeCount = mixedRecords.filter(r => r.is_deleted !== true && r.id && r.students?.first_name && r.students?.last_name).length;
          const deletedCount = mixedRecords.filter(r => r.is_deleted === true).length;
          
          // Perform export
          const result = await exportToCSV(mixedRecords);
          
          // If export succeeded, verify the message reflects only active records
          if (result.success) {
            expect(result.message).toContain(`${activeCount} record`);
            
            // Message should not reference the total count if there were deleted records
            if (deletedCount > 0) {
              const totalCount = mixedRecords.length;
              if (totalCount !== activeCount) {
                expect(result.message).not.toContain(`${totalCount} record`);
              }
            }
          }
          
          // Regardless of export success, verify that the filtering logic worked
          const filteredRecords = filterActiveRecordsForExport(mixedRecords);
          expect(filteredRecords.length).toBe(activeCount);
        }
      ),
      { numRuns: 50 }
    );
  });

  test('Property 18: All deleted records are excluded from export', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(
          fc.record({
            id: fc.uuid(),
            student_id: fc.uuid(),
            story_id: fc.uuid(),
            language: fc.constantFrom('English', 'Filipino'),
            accuracy: fc.float({ min: 0, max: 100 }),
            wpm: fc.integer({ min: 0, max: 300 }),
            word_analysis: fc.record({
              correct_words: fc.integer({ min: 0, max: 100 }),
              incorrect_words: fc.integer({ min: 0, max: 20 }),
              skipped_words: fc.integer({ min: 0, max: 10 }),
              total_words: fc.integer({ min: 1, max: 100 }),
            }),
            created_at: fc.date().map(d => d.toISOString()),
            is_deleted: fc.constant(true), // All records are deleted
            students: fc.record({
              first_name: fc.string({ minLength: 1, maxLength: 30 }).filter(s => s.trim().length > 0),
              last_name: fc.string({ minLength: 1, maxLength: 30 }).filter(s => s.trim().length > 0),
              grade_level: fc.constantFrom('Grade 1', 'Grade 2', 'Grade 3'),
            }),
            stories: fc.record({
              title: fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
            }),
          }),
          { minLength: 1, maxLength: 5 }
        ),
        async (allDeletedRecords) => {
          // Filter records
          const activeRecords = filterActiveRecordsForExport(allDeletedRecords);
          
          // Should return empty array when all records are deleted
          expect(activeRecords).toEqual([]);
          
          // Export should fail with no active records
          const result = await exportToCSV(allDeletedRecords);
          expect(result.success).toBe(false);
          expect(result.message).toContain('No active records to export');
        }
      ),
      { numRuns: 30 }
    );
  });

  test('Property 18: Records with missing required data are excluded', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(
          fc.record({
            id: fc.option(fc.uuid()), // Sometimes missing
            student_id: fc.uuid(),
            story_id: fc.uuid(),
            language: fc.constantFrom('English', 'Filipino'),
            accuracy: fc.float({ min: 0, max: 100 }),
            wpm: fc.integer({ min: 0, max: 300 }),
            word_analysis: fc.record({
              correct_words: fc.integer({ min: 0, max: 100 }),
              incorrect_words: fc.integer({ min: 0, max: 20 }),
              skipped_words: fc.integer({ min: 0, max: 10 }),
              total_words: fc.integer({ min: 1, max: 100 }),
            }),
            created_at: fc.date().map(d => d.toISOString()),
            is_deleted: fc.constantFrom(false, undefined), // Active records
            students: fc.record({
              first_name: fc.option(fc.string({ minLength: 1, maxLength: 30 })), // Sometimes missing
              last_name: fc.option(fc.string({ minLength: 1, maxLength: 30 })), // Sometimes missing
              grade_level: fc.constantFrom('Grade 1', 'Grade 2', 'Grade 3'),
            }),
            stories: fc.record({
              title: fc.option(fc.string({ minLength: 1, maxLength: 50 })), // Sometimes missing
            }),
          }),
          { minLength: 2, maxLength: 8 }
        ),
        async (recordsWithMissingData) => {
          // Filter records
          const activeRecords = filterActiveRecordsForExport(recordsWithMissingData);
          
          // Verify that all returned records have required data
          for (const record of activeRecords) {
            expect(record.id).toBeTruthy();
            expect(record.students?.first_name).toBeTruthy();
            expect(record.students?.last_name).toBeTruthy();
            expect(record.is_deleted).not.toBe(true);
          }
          
          // Count expected valid records
          const expectedValidRecords = recordsWithMissingData.filter(r =>
            r.is_deleted !== true &&
            r.id &&
            r.students?.first_name &&
            r.students?.last_name
          );
          
          expect(activeRecords.length).toBe(expectedValidRecords.length);
        }
      ),
      { numRuns: 50 }
    );
  });
});