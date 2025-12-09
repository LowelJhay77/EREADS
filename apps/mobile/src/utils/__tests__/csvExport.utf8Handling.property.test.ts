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
import { generateCSV, exportToCSV, AssessmentRecordForExport } from '../csvExport';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';

/**
 * **Feature: mobile-app-comprehensive-fixes, Property 4: CSV Export UTF-8 Handling**
 * 
 * For any assessment data export including special characters, the generated CSV should have 
 * proper UTF-8 encoding and handle all Unicode characters without corruption
 * 
 * **Validates: Requirements 4.1, 4.2**
 */

describe('CSV Export UTF-8 Handling Property Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (Sharing.isAvailableAsync as jest.Mock).mockResolvedValue(true);
    (FileSystem.writeAsStringAsync as jest.Mock).mockResolvedValue(undefined);
    (Sharing.shareAsync as jest.Mock).mockResolvedValue(undefined);
  });

  // Generator for Unicode strings including special characters
  const unicodeStringArb = fc.string({
    minLength: 1,
    maxLength: 50,
  }).filter(s => s.trim().length > 0);

  // Generator for special characters that commonly cause UTF-8 issues
  const specialCharStringArb = fc.oneof(
    fc.constant('José María'),
    fc.constant('北京市'),
    fc.constant('Москва'),
    fc.constant('العربية'),
    fc.constant('हिन्दी'),
    fc.constant('Ñoño'),
    fc.constant('Café'),
    fc.constant('naïve'),
    fc.constant('résumé'),
    fc.constant('Zürich'),
    fc.constant('🎓📚'),
    fc.constant('Test "quotes" and, commas'),
    fc.constant('Line\nbreaks\nhere'),
    fc.constant('Tab\there'),
    unicodeStringArb
  );

  // Generator for assessment records with Unicode content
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
      first_name: specialCharStringArb,
      last_name: specialCharStringArb,
      grade_level: fc.oneof(
        fc.constant('Grade 1'),
        fc.constant('Grade 2'),
        fc.constant('Grade 3'),
        fc.constant('Grade 4'),
        fc.constant('Grade 5'),
        fc.constant('Grade 6')
      ),
      section: fc.option(specialCharStringArb),
      age: fc.option(fc.integer({ min: 5, max: 15 })),
    }),
    stories: fc.record({
      title: specialCharStringArb,
    }),
  }) as fc.Arbitrary<AssessmentRecordForExport>;

  it('should preserve Unicode characters in CSV generation', () => {
    fc.assert(
      fc.property(
        fc.array(assessmentRecordArb, { minLength: 1, maxLength: 10 }),
        (records) => {
          const csv = generateCSV(records);
          
          // Check that all Unicode characters from input are preserved in output
          records.forEach(record => {
            // For CSV validation, we need to account for CSV escaping rules
            // Check that the essential Unicode content is preserved somewhere in the CSV
            const firstName = record.students.first_name.trim();
            const lastName = record.students.last_name.trim();
            const storyTitle = record.stories.title.trim();
            
            // Skip empty strings as they may be handled differently
            if (firstName.length > 0) {
              // The CSV should contain the Unicode characters (accounting for CSV escaping)
              const containsFirstName = csv.includes(firstName) || 
                                      csv.includes(`"${firstName}"`) ||
                                      csv.includes(firstName.replace(/"/g, '""'));
              expect(containsFirstName).toBe(true);
            }
            
            if (lastName.length > 0) {
              const containsLastName = csv.includes(lastName) || 
                                     csv.includes(`"${lastName}"`) ||
                                     csv.includes(lastName.replace(/"/g, '""'));
              expect(containsLastName).toBe(true);
            }
            
            if (storyTitle.length > 0) {
              const containsTitle = csv.includes(storyTitle) || 
                                   csv.includes(`"${storyTitle}"`) ||
                                   csv.includes(storyTitle.replace(/"/g, '""'));
              expect(containsTitle).toBe(true);
            }
          });
          
          // CSV should be valid UTF-8 (no replacement characters)
          expect(csv).not.toContain('\uFFFD'); // Unicode replacement character
          
          // CSV should start with UTF-8 BOM
          expect(csv).toMatch(/^\uFEFF/);
          
          // CSV should have proper structure
          const lines = csv.split('\n');
          expect(lines.length).toBeGreaterThan(0); // Should have at least header
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should properly escape special characters in CSV fields', () => {
    fc.assert(
      fc.property(
        specialCharStringArb,
        specialCharStringArb,
        specialCharStringArb,
        (firstName, lastName, storyTitle) => {
          const record: AssessmentRecordForExport = {
            id: '1',
            student_id: 'student-1',
            story_id: 'story-1',
            language: 'English',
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
              first_name: firstName,
              last_name: lastName,
              grade_level: 'Grade 3',
              section: 'A',
              age: 8,
            },
            stories: {
              title: storyTitle,
            },
          };

          const csv = generateCSV([record]);
          
          // If the field contains commas, quotes, or newlines, it should be wrapped in quotes
          const hasSpecialChars = (str: string) => 
            str.includes(',') || str.includes('"') || str.includes('\n');
          
          if (hasSpecialChars(firstName) || hasSpecialChars(lastName)) {
            // Student name field should be properly quoted
            const studentName = `${firstName} ${lastName}`;
            if (hasSpecialChars(studentName)) {
              expect(csv).toMatch(/"[^"]*"/); // Should contain quoted field
            }
          }
          
          if (hasSpecialChars(storyTitle)) {
            // Story title should be properly quoted
            expect(csv).toMatch(/"[^"]*"/); // Should contain quoted field
          }
          
          // Internal quotes should be escaped as double quotes
          if (firstName.includes('"') || lastName.includes('"') || storyTitle.includes('"')) {
            expect(csv).toMatch(/""/); // Should contain escaped quotes
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should maintain data integrity during export process with UTF-8 encoding', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(assessmentRecordArb, { minLength: 1, maxLength: 5 }),
        async (records) => {
          const result = await exportToCSV(records);
          
          // Export should succeed
          expect(result.success).toBe(true);
          
          // FileSystem.writeAsStringAsync should be called with UTF-8 encoding
          expect(FileSystem.writeAsStringAsync).toHaveBeenCalledWith(
            expect.any(String),
            expect.any(String),
            expect.objectContaining({
              encoding: FileSystem.EncodingType.UTF8,
            })
          );
          
          // The written content should preserve Unicode characters
          const writeCall = (FileSystem.writeAsStringAsync as jest.Mock).mock.calls[0];
          const writtenContent = writeCall[1];
          
          // Basic UTF-8 validation
          expect(writtenContent).toBeDefined();
          expect(typeof writtenContent).toBe('string');
          expect(writtenContent.length).toBeGreaterThan(0);
          
          // Should have UTF-8 BOM
          expect(writtenContent).toMatch(/^\uFEFF/);
          
          // Should have proper CSV structure
          const lines = writtenContent.split('\n');
          expect(lines.length).toBeGreaterThan(1); // Header + data
          expect(lines[0]).toContain('Student Name');
          
          // No Unicode replacement characters should be present
          expect(writtenContent).not.toContain('\uFFFD');
          
          // Should contain some Unicode content from the records
          const hasUnicodeContent = records.some(record => 
            /[^\x00-\x7F]/.test(record.students.first_name) ||
            /[^\x00-\x7F]/.test(record.students.last_name) ||
            /[^\x00-\x7F]/.test(record.stories.title)
          );
          
          if (hasUnicodeContent) {
            // If input has Unicode, output should preserve some Unicode characters
            expect(/[^\x00-\x7F]/.test(writtenContent)).toBe(true);
          }
        }
      ),
      { numRuns: 50 }
    );
  });

  it('should handle large datasets with Unicode content without corruption', () => {
    // Use a simpler record generator for large datasets to avoid date issues
    const simpleRecordArb = fc.record({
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
      created_at: fc.constant('2024-01-15T10:30:00Z'), // Use fixed date for large datasets
      students: fc.record({
        first_name: fc.oneof(fc.constant('José'), fc.constant('María'), fc.constant('北京'), fc.constant('Test')),
        last_name: fc.oneof(fc.constant('García'), fc.constant('北京市'), fc.constant('Café'), fc.constant('User')),
        grade_level: fc.oneof(fc.constant('Grade 1'), fc.constant('Grade 2'), fc.constant('Grade 3')),
        section: fc.option(fc.constant('A')),
        age: fc.option(fc.integer({ min: 5, max: 15 })),
      }),
      stories: fc.record({
        title: fc.oneof(fc.constant('Story'), fc.constant('北京市'), fc.constant('Café'), fc.constant('Test')),
      }),
    }) as fc.Arbitrary<AssessmentRecordForExport>;

    fc.assert(
      fc.property(
        fc.array(simpleRecordArb, { minLength: 50, maxLength: 100 }),
        (records) => {
          const csv = generateCSV(records);
          
          // CSV should be generated successfully
          expect(csv).toBeDefined();
          expect(typeof csv).toBe('string');
          
          // Should have at least header + some data rows
          // Note: Line count may vary due to newlines within CSV fields
          const lines = csv.split('\n');
          expect(lines.length).toBeGreaterThan(records.length); // At least header + records
          
          // First line should be header
          expect(lines[0]).toContain('Student Name');
          expect(lines[0]).toContain('Story Title');
          
          // Should have UTF-8 BOM
          expect(csv).toMatch(/^\uFEFF/);
          
          // No Unicode corruption should occur
          expect(csv).not.toContain('\uFFFD');
          
          // CSV should contain expected number of data records
          // Count non-empty lines after header (accounting for multiline fields)
          const nonEmptyLines = lines.slice(1).filter(line => line.trim().length > 0);
          expect(nonEmptyLines.length).toBeGreaterThanOrEqual(records.length);
          
          // Basic structure validation
          expect(csv.length).toBeGreaterThan(0);
          expect(lines[0].split(',').length).toBeGreaterThan(5); // Should have multiple columns
        }
      ),
      { numRuns: 20 }
    );
  });
});

// Helper function to escape regex special characters
function escapeRegexSpecialChars(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}