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

import { generateCSV, exportToCSV, AssessmentRecordForExport } from '../csvExport';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';

describe('csvExport', () => {
  const mockRecords: AssessmentRecordForExport[] = [
    {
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
        first_name: 'John',
        last_name: 'Doe',
        grade_level: 'Grade 3',
        section: 'A',
        age: 8,
      },
      stories: {
        title: 'The Little Red Hen',
      },
    },
    {
      id: '2',
      student_id: 'student-2',
      story_id: 'story-2',
      language: 'English',
      accuracy: 88.0,
      wpm: 100,
      word_analysis: {
        correct_words: 88,
        incorrect_words: 10,
        skipped_words: 2,
        total_words: 100,
      },
      created_at: '2024-01-16T14:20:00Z',
      students: {
        first_name: 'Jane',
        last_name: 'Smith',
        grade_level: 'Grade 2',
        section: 'B',
        age: 7,
      },
      stories: {
        title: 'The Three Little Pigs',
      },
    },
  ];

  describe('generateCSV', () => {
    it('should generate CSV with correct headers', () => {
      const csv = generateCSV(mockRecords);
      const lines = csv.split('\n');
      const headers = lines[0];

      expect(headers).toContain('Student Name');
      expect(headers).toContain('Date');
      expect(headers).toContain('Story Title');
      expect(headers).toContain('Accuracy (%)');
      expect(headers).toContain('WPM');
      expect(headers).toContain('Duration (seconds)');
    });

    it('should generate correct number of rows', () => {
      const csv = generateCSV(mockRecords);
      const lines = csv.split('\n');
      
      // Should have header + 2 data rows
      expect(lines.length).toBe(3);
    });

    it('should include all required columns per requirements', () => {
      const csv = generateCSV(mockRecords);
      const lines = csv.split('\n');
      const firstDataRow = lines[1];

      // Check that the row contains student name, date, story, accuracy, WPM
      expect(firstDataRow).toContain('John Doe');
      expect(firstDataRow).toContain('The Little Red Hen');
      expect(firstDataRow).toContain('95.50');
      expect(firstDataRow).toContain('120');
    });

    it('should handle empty records array', () => {
      const csv = generateCSV([]);
      const lines = csv.split('\n');
      
      // Should only have headers
      expect(lines.length).toBe(1);
    });

    it('should escape CSV special characters', () => {
      const recordWithComma: AssessmentRecordForExport = {
        ...mockRecords[0],
        stories: {
          title: 'Story, with comma',
        },
      };

      const csv = generateCSV([recordWithComma]);
      
      // Should wrap the title in quotes
      expect(csv).toContain('"Story, with comma"');
    });

    it('should handle missing optional fields', () => {
      const recordWithoutSection: AssessmentRecordForExport = {
        ...mockRecords[0],
        students: {
          ...mockRecords[0].students,
          section: undefined,
        },
      };

      const csv = generateCSV([recordWithoutSection]);
      
      // Should use N/A for missing section
      expect(csv).toContain('N/A');
    });
  });

  describe('exportToCSV', () => {
    beforeEach(() => {
      jest.clearAllMocks();
      
      // Setup default mocks
      (Sharing.isAvailableAsync as jest.Mock).mockResolvedValue(true);
      (FileSystem.writeAsStringAsync as jest.Mock).mockResolvedValue(undefined);
      (Sharing.shareAsync as jest.Mock).mockResolvedValue(undefined);
    });

    it('should successfully export CSV file', async () => {
      const result = await exportToCSV(mockRecords);

      expect(result.success).toBe(true);
      expect(result.message).toContain('Successfully exported 2 records');
      expect(FileSystem.writeAsStringAsync).toHaveBeenCalled();
      expect(Sharing.shareAsync).toHaveBeenCalled();
    });

    it('should handle sharing not available', async () => {
      (Sharing.isAvailableAsync as jest.Mock).mockResolvedValue(false);

      const result = await exportToCSV(mockRecords);

      expect(result.success).toBe(false);
      expect(result.message).toContain('not available');
    });

    it('should handle file write errors', async () => {
      (FileSystem.writeAsStringAsync as jest.Mock).mockRejectedValue(
        new Error('Write failed')
      );

      const result = await exportToCSV(mockRecords);

      expect(result.success).toBe(false);
      expect(result.message).toContain('failed');
    });

    it('should use custom filename if provided', async () => {
      const customFilename = 'custom_export.csv';
      await exportToCSV(mockRecords, customFilename);

      expect(FileSystem.writeAsStringAsync).toHaveBeenCalledWith(
        expect.stringContaining(customFilename),
        expect.any(String),
        expect.any(Object)
      );
    });

    it('should generate default filename with date', async () => {
      await exportToCSV(mockRecords);

      expect(FileSystem.writeAsStringAsync).toHaveBeenCalledWith(
        expect.stringContaining('assessments_'),
        expect.any(String),
        expect.any(Object)
      );
    });

    it('should handle permission errors gracefully', async () => {
      (FileSystem.writeAsStringAsync as jest.Mock).mockRejectedValue(
        new Error('permission denied')
      );

      const result = await exportToCSV(mockRecords);

      expect(result.success).toBe(false);
      expect(result.message).toContain('Permission denied');
    });
  });
});
