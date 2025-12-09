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
import { generateCSV, validateRequiredColumns, AssessmentRecordForExport } from '../csvExport';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';

/**
 * **Feature: assessment-critical-fixes, Property 19: Required column completeness**
 * 
 * Property: For any generated CSV file, it should contain columns for Last Name, Middle Initial, First Name, Grade Level, Sex/Gender, and Oral Reading Level
 * Validates: Requirements 6.4
 */

describe('CSV Export Required Column Completeness Property Tests', () => {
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

  test('Property 19: Required column completeness - CSV contains all required columns', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(assessmentRecordArbitrary, { minLength: 1, maxLength: 5 }),
        async (records) => {
          // Generate CSV content
          const csvContent = generateCSV(records);
          
          // Parse CSV headers
          const lines = csvContent.split('\n');
          expect(lines.length).toBeGreaterThan(0);
          
          const headerLine = lines[0];
          const headers = headerLine.split(',').map(h => h.replace(/"/g, '').trim());
          
          // Define required columns as per requirements
          const requiredColumns = [
            'Last Name',
            'Middle Initial', 
            'First Name',
            'Grade Level',
            'Sex/Gender',
            'Oral Reading Level'
          ];
          
          // Verify all required columns are present
          for (const requiredColumn of requiredColumns) {
            const found = headers.some(header => 
              header.toLowerCase().includes(requiredColumn.toLowerCase()) ||
              requiredColumn.toLowerCase().includes(header.toLowerCase())
            );
            expect(found).toBe(true);
          }
          
          // Use the validation function to double-check
          const validation = validateRequiredColumns(headers);
          expect(validation.isValid).toBe(true);
          expect(validation.missingColumns).toEqual([]);
        }
      ),
      { numRuns: 100 }
    );
  });

  test('Property 19: Header validation function correctly identifies required columns', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(
          fc.string({ minLength: 1, maxLength: 30 }).filter(s => s.trim().length > 0),
          { minLength: 3, maxLength: 15 }
        ),
        async (randomHeaders) => {
          // Test with random headers (should fail validation)
          const validation = validateRequiredColumns(randomHeaders);
          
          // Should identify missing columns
          expect(validation.requiredColumns).toEqual([
            'Last Name',
            'Middle Initial', 
            'First Name',
            'Grade Level',
            'Sex/Gender',
            'Oral Reading Level'
          ]);
          
          // The validation function should determine if all required columns are present
          // We don't need to duplicate the logic here, just verify the validation works
          
          // If validation says it's valid, then all required columns should be found
          if (validation.isValid) {
            expect(validation.missingColumns).toEqual([]);
          } else {
            expect(validation.missingColumns.length).toBeGreaterThan(0);
          }
          
          // The validation result should be consistent with missing columns
          expect(validation.isValid).toBe(validation.missingColumns.length === 0);
        }
      ),
      { numRuns: 50 }
    );
  });

  test('Property 19: CSV with correct headers passes validation', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(assessmentRecordArbitrary, { minLength: 1, maxLength: 3 }),
        async (records) => {
          // Generate CSV with our function (should have correct headers)
          const csvContent = generateCSV(records);
          
          // Extract headers
          const lines = csvContent.split('\n');
          const headerLine = lines[0];
          const headers = headerLine.split(',').map(h => h.replace(/"/g, '').trim());
          
          // Validate headers
          const validation = validateRequiredColumns(headers);
          
          // Should pass validation
          expect(validation.isValid).toBe(true);
          expect(validation.missingColumns).toEqual([]);
          
          // Should contain all required columns
          const requiredColumns = [
            'Last Name',
            'Middle Initial', 
            'First Name',
            'Grade Level',
            'Sex/Gender',
            'Oral Reading Level'
          ];
          
          for (const required of requiredColumns) {
            expect(headers.some(h => 
              h.toLowerCase().includes(required.toLowerCase()) ||
              required.toLowerCase().includes(h.toLowerCase())
            )).toBe(true);
          }
        }
      ),
      { numRuns: 50 }
    );
  });

  test('Property 19: Additional columns are allowed alongside required ones', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(assessmentRecordArbitrary, { minLength: 1, maxLength: 2 }),
        async (records) => {
          // Generate CSV content
          const csvContent = generateCSV(records);
          
          // Parse headers
          const lines = csvContent.split('\n');
          const headerLine = lines[0];
          const headers = headerLine.split(',').map(h => h.replace(/"/g, '').trim());
          
          // Should have more than just the required columns (additional useful columns)
          const requiredColumns = [
            'Last Name',
            'Middle Initial', 
            'First Name',
            'Grade Level',
            'Sex/Gender',
            'Oral Reading Level'
          ];
          
          // Verify we have at least the required columns
          expect(headers.length).toBeGreaterThanOrEqual(requiredColumns.length);
          
          // Verify all required columns are present
          const validation = validateRequiredColumns(headers);
          expect(validation.isValid).toBe(true);
          
          // Additional columns like Date, Story Title, Accuracy, WPM should also be present
          const expectedAdditionalColumns = ['Date', 'Story Title', 'Accuracy', 'WPM'];
          for (const additional of expectedAdditionalColumns) {
            const found = headers.some(h => 
              h.toLowerCase().includes(additional.toLowerCase()) ||
              additional.toLowerCase().includes(h.toLowerCase())
            );
            expect(found).toBe(true);
          }
        }
      ),
      { numRuns: 30 }
    );
  });

  test('Property 19: Column order is consistent across different record sets', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.tuple(
          fc.array(assessmentRecordArbitrary, { minLength: 1, maxLength: 3 }),
          fc.array(assessmentRecordArbitrary, { minLength: 1, maxLength: 3 })
        ),
        async ([records1, records2]) => {
          // Generate CSV for both record sets
          const csv1 = generateCSV(records1);
          const csv2 = generateCSV(records2);
          
          // Extract headers from both
          const headers1 = csv1.split('\n')[0].split(',').map(h => h.replace(/"/g, '').trim());
          const headers2 = csv2.split('\n')[0].split(',').map(h => h.replace(/"/g, '').trim());
          
          // Headers should be identical regardless of input data
          expect(headers1).toEqual(headers2);
          
          // Both should pass validation
          const validation1 = validateRequiredColumns(headers1);
          const validation2 = validateRequiredColumns(headers2);
          
          expect(validation1.isValid).toBe(true);
          expect(validation2.isValid).toBe(true);
        }
      ),
      { numRuns: 30 }
    );
  });

  test('Property 19: Empty record set still produces correct headers', async () => {
    // Generate CSV with empty array
    const csvContent = generateCSV([]);
    
    // Should still have headers
    const lines = csvContent.split('\n').filter(line => line.trim().length > 0);
    expect(lines.length).toBe(1); // Only header line
    
    const headers = lines[0].split(',').map(h => h.replace(/"/g, '').trim());
    
    // Should still have all required columns
    const validation = validateRequiredColumns(headers);
    expect(validation.isValid).toBe(true);
    expect(validation.missingColumns).toEqual([]);
  });
});