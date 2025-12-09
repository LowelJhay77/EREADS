/**
 * Integration tests for Assessment Critical Fixes
 * Tests complete user workflows to ensure all fixes work together
 */

import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import StartAssessmentScreen from '../screens/StartAssessmentScreen';
import AssessmentScreen from '../screens/AssessmentScreen';
import AssessmentResultsScreen from '../screens/AssessmentResultsScreen';
import RecordsScreen from '../screens/RecordsScreen';
import StudentDetailScreen from '../screens/StudentDetailScreen';
import TrashScreen from '../screens/TrashScreen';
import { AuthProvider, useAuth } from '../contexts/AuthContext';
import * as assessmentApi from '../api/assessmentApi';
import * as studentApi from '../api/studentApi';
import * as storiesApi from '../api/storiesApi';
import * as trashService from '../api/trashService';
import { exportToCSV } from '../utils/csvExport';

// Mock APIs
jest.mock('../api/assessmentApi');
jest.mock('../api/studentApi');
jest.mock('../api/storiesApi');
jest.mock('../api/trashService');
jest.mock('../utils/csvExport');

const mockAssessmentApi = assessmentApi as jest.Mocked<typeof assessmentApi>;
const mockStudentApi = studentApi as jest.Mocked<typeof studentApi>;
const mockStoriesApi = storiesApi as jest.Mocked<typeof storiesApi>;
const mockTrashService = trashService as jest.Mocked<typeof trashService>;
const mockExportToCSV = exportToCSV as jest.MockedFunction<typeof exportToCSV>;

const Stack = createStackNavigator();

const mockAuthContext = {
  user: { id: 'teacher-1', email: 'teacher@test.com' },
  session: { access_token: 'mock-token' },
  loading: false,
  signIn: jest.fn(),
  signOut: jest.fn(),
  signUp: jest.fn(),
};

// Helper functions to create properly typed mock objects
const createMockStudent = (overrides: Partial<any> = {}) => ({
  id: 'student-1',
  teacher_id: 'teacher-1',
  first_name: 'John',
  last_name: 'Doe',
  grade_level: '1',
  section: 'A',
  age: 7,
  sex: 'Male' as const,
  external_id: 'STU1',
  has_completed_assessment: false,
  created_at: new Date().toISOString(),
  is_deleted: false,
  ...overrides
});

const createMockAssessment = (overrides: Partial<any> = {}) => ({
  id: 'assessment-1',
  student_id: 'student-1',
  story_id: 'story-1',
  language: 'english',
  accuracy: 85.0,
  wpm: 45,
  proficiency_level: 'Instructional' as const,
  word_analysis: {
    total_words: 6,
    correct_words: 5,
    incorrect_words: 1,
    skipped_words: 0,
    self_corrections: 0,
    word_details: [
      { word: 'The', status: 'correct' as const, position: 0 },
      { word: 'cat', status: 'correct' as const, position: 1 },
      { word: 'sat', status: 'mispronunciation' as const, position: 2 },
      { word: 'on', status: 'correct' as const, position: 3 },
      { word: 'the', status: 'correct' as const, position: 4 },
      { word: 'mat', status: 'correct' as const, position: 5 }
    ]
  },
  transcribed_text: 'The cat set on the mat',
  created_at: new Date().toISOString(),
  is_deleted: false,
  ...overrides
});

// Mock the useAuth hook
jest.mock('../contexts/AuthContext', () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useAuth: () => mockAuthContext,
}));

// Create wrapper components to handle navigation props
const AssessmentScreenWrapper = (props: any) => <AssessmentScreen {...props} />;
const AssessmentResultsScreenWrapper = (props: any) => <AssessmentResultsScreen {...props} />;
const StudentDetailScreenWrapper = (props: any) => <StudentDetailScreen {...props} />;

const TestNavigator = ({ initialRouteName = 'StartAssessment', initialParams = {} }) => (
  <NavigationContainer>
    <Stack.Navigator initialRouteName={initialRouteName}>
      <Stack.Screen 
        name="StartAssessment" 
        component={StartAssessmentScreen}
        initialParams={initialParams}
      />
      <Stack.Screen name="Assessment" component={AssessmentScreenWrapper} />
      <Stack.Screen name="AssessmentResults" component={AssessmentResultsScreenWrapper} />
      <Stack.Screen name="Records" component={RecordsScreen} />
      <Stack.Screen name="StudentDetail" component={StudentDetailScreenWrapper} />
      <Stack.Screen name="Trash" component={TrashScreen} />
    </Stack.Navigator>
  </NavigationContainer>
);

describe('Assessment Critical Fixes - Integration Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    
    // Setup default mock responses
    mockStoriesApi.getStoriesByLanguageAndGrade.mockResolvedValue({
      stories: [
        {
          id: 'story-1',
          title: 'Grade 1 Story',
          content: 'The cat sat on the mat.',
          grade_level: '1',
          language: 'english',
          word_count: 6,
          is_active: true,
          created_at: new Date().toISOString()
        }
      ],
      error: null
    });

    mockStudentApi.getStudentsByTeacher.mockResolvedValue({
      students: [
        {
          id: 'student-1',
          first_name: 'John',
          last_name: 'Doe',
          grade_level: 1,
          is_deleted: false,
          created_at: new Date().toISOString(),
          teacher_id: 'teacher-1'
        }
      ],
      error: null
    });
  });

  describe('8.1 Complete Assessment Flow', () => {
    it('should complete Grade 1 selection → story selection → assessment → results display', async () => {
      // Mock assessment creation and results
      const mockAssessment = createMockAssessment({
        accuracy: 85.5,
        wpm: 45
      });

      mockAssessmentApi.createAssessment.mockResolvedValue({ assessment: mockAssessment, error: null });
      mockAssessmentApi.getAssessmentById.mockResolvedValue({ assessment: mockAssessment, error: null });

      const { getByText } = render(<TestNavigator />);

      // Step 1: Grade 1 selection
      await waitFor(() => {
        expect(getByText('Grade 1')).toBeTruthy();
      });
      
      fireEvent.press(getByText('Grade 1'));
      
      // Verify grade-appropriate content loading
      await waitFor(() => {
        expect(mockStoriesApi.getStoriesByLanguageAndGrade).toHaveBeenCalledWith('english', '1');
      });

      // Step 2: Story selection
      await waitFor(() => {
        expect(getByText('Grade 1 Story')).toBeTruthy();
      });
      
      fireEvent.press(getByText('Grade 1 Story'));

      // Step 3: Student selection and assessment start
      await waitFor(() => {
        expect(getByText('John Doe')).toBeTruthy();
      });
      
      fireEvent.press(getByText('John Doe'));
      fireEvent.press(getByText('Start Assessment'));

      // Step 4: Assessment completion (simulate)
      await waitFor(() => {
        expect(mockAssessmentApi.createAssessment).toHaveBeenCalledWith(
          expect.objectContaining({
            student_id: 'student-1',
            story_id: 'story-1',
            grade_level: 1
          })
        );
      });

      // Step 5: Results display verification
      await waitFor(() => {
        expect(getByText('85.5%')).toBeTruthy(); // Accuracy
        expect(getByText('45')).toBeTruthy(); // WPM
        expect(getByText('Instructional')).toBeTruthy(); // Proficiency level
      });
    });

    it('should verify accuracy and WPM calculations show correct values', async () => {
      const mockAssessment = createMockAssessment({
        id: 'assessment-2',
        accuracy: 75.0,
        wpm: 38,
        word_analysis: {
          total_words: 8,
          correct_words: 6,
          incorrect_words: 2,
          skipped_words: 0,
          self_corrections: 0
        },
        transcribed_text: 'Test transcription'
      });

      mockAssessmentApi.getAssessmentById.mockResolvedValue({ assessment: mockAssessment, error: null });

      const { getByText } = render(
        <TestNavigator 
          initialRouteName="AssessmentResults" 
          initialParams={{ assessmentId: 'assessment-2' }}
        />
      );

      await waitFor(() => {
        // Verify non-zero results are displayed
        expect(getByText('75.0%')).toBeTruthy();
        expect(getByText('38')).toBeTruthy();
        
        // Verify calculations are correct: 6/8 * 100 = 75%
        const accuracyElement = getByText('75.0%');
        expect(accuracyElement).toBeTruthy();
      });
    });

    it('should test manual editing with real-time recalculation', async () => {
      const mockAssessment = createMockAssessment({
        id: 'assessment-3',
        accuracy: 50.0,
        wpm: 30,
        word_analysis: {
          total_words: 4,
          correct_words: 2,
          incorrect_words: 2,
          skipped_words: 0,
          self_corrections: 0,
          word_details: [
            { word: 'The', status: 'correct' as const, position: 0 },
            { word: 'cat', status: 'mispronunciation' as const, position: 1 },
            { word: 'sat', status: 'mispronunciation' as const, position: 2 },
            { word: 'down', status: 'correct' as const, position: 3 }
          ]
        },
        transcribed_text: 'The kat set down'
      });

      mockAssessmentApi.getAssessmentById.mockResolvedValue(mockAssessment);
      mockAssessmentApi.updateAssessment.mockResolvedValue({
        assessment: {
          ...mockAssessment,
          accuracy: 75.0, // Updated after manual edit
          word_analysis: {
            ...mockAssessment.word_analysis,
            correct_words: 3,
            incorrect_words: 1,
            word_details: [
              { word: 'The', status: 'correct' as const, position: 0 },
              { word: 'cat', status: 'correct' as const, position: 1 }, // Changed from mispronunciation
              { word: 'sat', status: 'mispronunciation' as const, position: 2 },
              { word: 'down', status: 'correct' as const, position: 3 }
            ]
          }
        },
        error: null
      });

      const { getByText } = render(
        <TestNavigator 
          initialRouteName="AssessmentResults" 
          initialParams={{ assessmentId: 'assessment-3' }}
        />
      );

      // Enter edit mode
      await waitFor(() => {
        expect(getByText('Edit')).toBeTruthy();
      });
      
      fireEvent.press(getByText('Edit'));

      // Click on a word to change its status
      await waitFor(() => {
        expect(getByText('kat')).toBeTruthy();
      });
      
      fireEvent.press(getByText('kat')); // Change from mispronunciation to correct

      // Verify real-time recalculation
      await waitFor(() => {
        expect(getByText('75.0%')).toBeTruthy(); // Updated accuracy
      });

      // Save changes
      fireEvent.press(getByText('Save'));

      await waitFor(() => {
        expect(mockAssessmentApi.updateAssessment).toHaveBeenCalledWith(
          'assessment-3',
          expect.objectContaining({
            accuracy: 75.0,
            word_analysis: expect.objectContaining({
              correct_words: 3,
              incorrect_words: 1
            })
          })
        );
      });
    });

    it('should validate color highlighting works correctly', async () => {
      const mockAssessment = createMockAssessment({
        id: 'assessment-4',
        accuracy: 66.7,
        wpm: 35,
        word_analysis: {
          total_words: 3,
          correct_words: 2,
          incorrect_words: 1,
          skipped_words: 0,
          self_corrections: 0,
          word_details: [
            { word: 'red', status: 'correct' as const, position: 0 },
            { word: 'blue', status: 'unspoken' as const, position: 1 },
            { word: 'green', status: 'mispronunciation' as const, position: 2 }
          ]
        },
        transcribed_text: 'red green'
      });

      mockAssessmentApi.getAssessmentById.mockResolvedValue(mockAssessment);

      const { getByText } = render(
        <TestNavigator 
          initialRouteName="AssessmentResults" 
          initialParams={{ assessmentId: 'assessment-4' }}
        />
      );

      await waitFor(() => {
        // Verify color legend is displayed
        expect(getByText('Correct')).toBeTruthy();
        expect(getByText('Unspoken')).toBeTruthy();
        expect(getByText('Mispronunciation')).toBeTruthy();
        
        // Verify words are displayed
        expect(getByText('red')).toBeTruthy();
        expect(getByText('blue')).toBeTruthy();
        expect(getByText('green')).toBeTruthy();
      });
    });
  });
});
  describe('8.2 Complete Delete/Restore Workflows', () => {
    it('should test student deletion → trash → restore/permanent delete flow', async () => {
      const mockStudent = {
        id: 'student-2',
        teacher_id: 'teacher-1',
        first_name: 'Jane',
        last_name: 'Smith',
        grade_level: '2',
        section: 'A',
        age: 8,
        sex: 'Female' as const,
        external_id: 'STU2',
        has_completed_assessment: false,
        created_at: new Date().toISOString(),
        is_deleted: false
      };

      const mockDeletedStudent = {
        ...mockStudent,
        is_deleted: true,
        deleted_at: new Date().toISOString(),
        deleted_by: 'teacher-1'
      };

      mockStudentApi.getStudentById.mockResolvedValue({ student: mockStudent, error: null });
      mockStudentApi.deleteStudent.mockResolvedValue({ error: null });
      mockStudentApi.getStudentsByTeacher.mockResolvedValue({ students: [mockStudent], error: null });
      mockTrashService.getTrashItems.mockResolvedValue({ 
        items: [{
          id: mockDeletedStudent.id,
          type: 'student' as const,
          name: `${mockDeletedStudent.first_name} ${mockDeletedStudent.last_name}`,
          deleted_at: mockDeletedStudent.deleted_at!,
          deleted_by: mockDeletedStudent.deleted_by!,
          data: mockDeletedStudent
        }], 
        error: null 
      });
      mockStudentApi.restoreStudent.mockResolvedValue({ error: null });
      mockStudentApi.permanentlyDeleteStudent.mockResolvedValue({ error: null });

      // Step 1: Student deletion
      const { getByText, rerender } = render(
        <TestNavigator 
          initialRouteName="StudentDetail" 
          initialParams={{ studentId: 'student-2' }}
        />
      );

      await waitFor(() => {
        expect(getByText('Jane Smith')).toBeTruthy();
      });

      // Delete student
      fireEvent.press(getByText('Delete Student'));
      
      // Confirm deletion
      await waitFor(() => {
        expect(getByText('Confirm Delete')).toBeTruthy();
      });
      
      fireEvent.press(getByText('Confirm'));

      await waitFor(() => {
        expect(mockStudentApi.deleteStudent).toHaveBeenCalledWith('student-2', 'teacher-1');
      });

      // Step 2: Verify student removed from active lists
      mockStudentApi.getStudentsByTeacher.mockResolvedValue({ students: [], error: null }); // No active students

      rerender(
        <TestNavigator 
          initialRouteName="Records" 
          initialParams={{}}
        />
      );

      await waitFor(() => {
        // Student should not appear in active records
        expect(() => getByText('Jane Smith')).toThrow();
      });

      // Step 3: Access trash system
      rerender(
        <TestNavigator 
          initialRouteName="Trash" 
          initialParams={{}}
        />
      );

      await waitFor(() => {
        expect(getByText('Jane Smith')).toBeTruthy(); // Should appear in trash
        expect(getByText('Restore')).toBeTruthy();
        expect(getByText('Delete Permanently')).toBeTruthy();
      });

      // Step 4: Test restore functionality
      fireEvent.press(getByText('Restore'));

      await waitFor(() => {
        expect(mockStudentApi.restoreStudent).toHaveBeenCalledWith('student-2', 'teacher-1');
      });

      // Step 5: Test permanent deletion
      fireEvent.press(getByText('Delete Permanently'));
      
      // Confirm permanent deletion
      await waitFor(() => {
        expect(getByText('Permanently Delete')).toBeTruthy();
      });
      
      fireEvent.press(getByText('Confirm'));

      await waitFor(() => {
        expect(mockStudentApi.permanentlyDeleteStudent).toHaveBeenCalledWith('student-2', 'teacher-1', true);
      });
    });

    it('should test assessment record deletion → trash → restore/permanent delete flow', async () => {
      const mockAssessment = {
        id: 'assessment-5',
        student_id: 'student-1',
        story_id: 'story-1',
        accuracy: 80.0,
        wpm: 40,
        is_deleted: false,
        created_at: new Date().toISOString()
      };

      const mockDeletedAssessment = {
        ...mockAssessment,
        is_deleted: true,
        deleted_at: new Date().toISOString(),
        deleted_by: 'teacher-1'
      };

      mockAssessmentApi.getAssessmentsByTeacher.mockResolvedValue({ assessments: [mockAssessment], error: null });
      mockAssessmentApi.deleteAssessment.mockResolvedValue({ error: null });
      mockTrashService.getTrashItems.mockResolvedValue({ items: [{ ...mockDeletedAssessment, type: 'assessment' }], error: null });
      mockTrashService.restoreAssessment.mockResolvedValue({ error: null });
      mockTrashService.permanentlyDeleteAssessment.mockResolvedValue({ error: null });

      // Step 1: Assessment record deletion
      const { getByText, rerender } = render(
        <TestNavigator 
          initialRouteName="Records" 
          initialParams={{}}
        />
      );

      await waitFor(() => {
        expect(getByText('Delete')).toBeTruthy();
      });

      fireEvent.press(getByText('Delete'));
      
      // Confirm deletion
      await waitFor(() => {
        expect(getByText('Confirm Delete')).toBeTruthy();
      });
      
      fireEvent.press(getByText('Confirm'));

      await waitFor(() => {
        expect(mockAssessmentApi.deleteAssessment).toHaveBeenCalledWith('assessment-5', 'teacher-1');
      });

      // Step 2: Verify record excluded from active displays
      mockAssessmentApi.getAssessmentsByTeacher.mockResolvedValue({ assessments: [], error: null }); // No active assessments

      rerender(
        <TestNavigator 
          initialRouteName="Records" 
          initialParams={{}}
        />
      );

      await waitFor(() => {
        // Assessment should not appear in active records
        expect(getByText('No records found')).toBeTruthy();
      });

      // Step 3: Access trash for assessments
      rerender(
        <TestNavigator 
          initialRouteName="Trash" 
          initialParams={{ tab: 'assessments' }}
        />
      );

      await waitFor(() => {
        expect(getByText('Restore')).toBeTruthy();
        expect(getByText('Delete Permanently')).toBeTruthy();
      });

      // Step 4: Test restore functionality
      fireEvent.press(getByText('Restore'));

      await waitFor(() => {
        expect(mockTrashService.restoreAssessment).toHaveBeenCalledWith('assessment-5');
      });

      // Step 5: Test permanent deletion
      fireEvent.press(getByText('Delete Permanently'));
      
      // Confirm permanent deletion
      await waitFor(() => {
        expect(getByText('Permanently Delete')).toBeTruthy();
      });
      
      fireEvent.press(getByText('Confirm'));

      await waitFor(() => {
        expect(mockTrashService.permanentlyDeleteAssessment).toHaveBeenCalledWith('assessment-5', true);
      });
    });

    it('should verify proper cascade deletion and data integrity', async () => {
      const mockStudent = {
        id: 'student-3',
        first_name: 'Bob',
        last_name: 'Johnson',
        grade_level: 3,
        is_deleted: false
      };

      const mockAssessments = [
        {
          id: 'assessment-6',
          student_id: 'student-3',
          story_id: 'story-1',
          accuracy: 85.0,
          wpm: 50,
          is_deleted: false
        },
        {
          id: 'assessment-7',
          student_id: 'student-3',
          story_id: 'story-2',
          accuracy: 90.0,
          wpm: 55,
          is_deleted: false
        }
      ];

      mockStudentApi.getStudentById.mockResolvedValue({ student: mockStudent, error: null });
      mockAssessmentApi.getAssessmentsByStudent.mockResolvedValue({ assessments: mockAssessments, error: null });
      mockStudentApi.permanentlyDeleteStudent.mockResolvedValue({ error: null });

      const { getByText } = render(
        <TestNavigator 
          initialRouteName="StudentDetail" 
          initialParams={{ studentId: 'student-3' }}
        />
      );

      // Permanent delete student (should cascade to assessments)
      await waitFor(() => {
        expect(getByText('Bob Johnson')).toBeTruthy();
      });

      fireEvent.press(getByText('Delete Student'));
      fireEvent.press(getByText('Delete Permanently'));
      fireEvent.press(getByText('Confirm'));

      await waitFor(() => {
        expect(mockStudentApi.permanentlyDeleteStudent).toHaveBeenCalledWith('student-3', 'teacher-1', true);
        
        // Verify that the deletion process maintains data integrity
        // The API should handle cascade deletion of associated assessments
      });
    });
  });
  describe('8.3 CSV Export with Various Scenarios', () => {
    it('should test export with active records only', async () => {
      const activeAssessments = [
        {
          id: 'assessment-8',
          student_id: 'student-1',
          story_id: 'story-1',
          accuracy: 85.0,
          wpm: 45,
          proficiency_level: 'Instructional',
          is_deleted: false,
          created_at: new Date().toISOString(),
          student: {
            first_name: 'John',
            middle_initial: 'A',
            last_name: 'Doe',
            grade_level: 1,
            gender: 'Male'
          }
        },
        {
          id: 'assessment-9',
          student_id: 'student-2',
          story_id: 'story-1',
          accuracy: 90.0,
          wpm: 50,
          proficiency_level: 'Independent',
          is_deleted: false,
          created_at: new Date().toISOString(),
          student: {
            first_name: 'Jane',
            middle_initial: 'B',
            last_name: 'Smith',
            grade_level: 2,
            gender: 'Female'
          }
        }
      ];

      const deletedAssessments = [
        {
          id: 'assessment-10',
          student_id: 'student-3',
          story_id: 'story-1',
          accuracy: 75.0,
          wpm: 40,
          proficiency_level: 'Frustration',
          is_deleted: true,
          created_at: new Date().toISOString(),
          student: {
            first_name: 'Bob',
            middle_initial: 'C',
            last_name: 'Johnson',
            grade_level: 3,
            gender: 'Male'
          }
        }
      ];

      // Mock API to return both active and deleted records
      mockAssessmentApi.getAssessmentsByTeacher.mockResolvedValue({
        assessments: [...activeAssessments, ...deletedAssessments],
        error: null
      });

      mockExportToCSV.mockResolvedValue({ success: true, message: 'Export completed successfully' });

      const { getByText } = render(
        <TestNavigator 
          initialRouteName="Records" 
          initialParams={{}}
        />
      );

      // Trigger CSV export
      await waitFor(() => {
        expect(getByText('Export CSV')).toBeTruthy();
      });

      fireEvent.press(getByText('Export CSV'));

      await waitFor(() => {
        // Verify export was called with only active records (is_deleted = false)
        expect(mockExportToCSV).toHaveBeenCalledWith(
          expect.arrayContaining([
            expect.objectContaining({ id: 'assessment-8', is_deleted: false }),
            expect.objectContaining({ id: 'assessment-9', is_deleted: false })
          ])
        );

        // Verify deleted records are excluded
        const exportCall = mockExportToCSV.mock.calls[0][0];
        expect(exportCall).not.toContainEqual(
          expect.objectContaining({ id: 'assessment-10', is_deleted: true })
        );
      });
    });

    it('should test export with large datasets', async () => {
      // Generate large dataset (1000+ records)
      const largeDataset = Array.from({ length: 1200 }, (_, index) => ({
        id: `assessment-${index + 100}`,
        student_id: `student-${Math.floor(index / 10) + 1}`,
        story_id: 'story-1',
        accuracy: Math.random() * 100,
        wpm: Math.floor(Math.random() * 100) + 20,
        proficiency_level: ['Independent', 'Instructional', 'Frustration'][Math.floor(Math.random() * 3)],
        is_deleted: false,
        created_at: new Date().toISOString(),
        student: {
          first_name: `Student${index + 1}`,
          middle_initial: String.fromCharCode(65 + (index % 26)),
          last_name: `LastName${index + 1}`,
          grade_level: (index % 6) + 1,
          gender: index % 2 === 0 ? 'Male' : 'Female'
        }
      }));

      mockAssessmentApi.getAssessmentsByTeacher.mockResolvedValue({ assessments: largeDataset, error: null });
      mockExportToCSV.mockResolvedValue({ success: true, message: 'Export completed successfully' });

      const { getByText } = render(
        <TestNavigator 
          initialRouteName="Records" 
          initialParams={{}}
        />
      );

      // Trigger CSV export
      await waitFor(() => {
        expect(getByText('Export CSV')).toBeTruthy();
      });

      fireEvent.press(getByText('Export CSV'));

      await waitFor(() => {
        // Verify export handles large dataset
        expect(mockExportToCSV).toHaveBeenCalledWith(
          expect.arrayContaining([
            expect.objectContaining({ id: 'assessment-100' }),
            expect.objectContaining({ id: 'assessment-1299' })
          ])
        );

        // Verify all 1200 records are included
        const exportCall = mockExportToCSV.mock.calls[0][0];
        expect(exportCall).toHaveLength(1200);
      });
    });

    it('should test export error scenarios (permissions, storage)', async () => {
      const mockAssessments = [
        {
          id: 'assessment-11',
          student_id: 'student-1',
          story_id: 'story-1',
          accuracy: 85.0,
          wpm: 45,
          is_deleted: false,
          created_at: new Date().toISOString(),
          student: {
            first_name: 'John',
            last_name: 'Doe',
            grade_level: 1
          }
        }
      ];

      mockAssessmentApi.getAssessmentsByTeacher.mockResolvedValue({ assessments: mockAssessments, error: null });

      // Test permission error
      mockExportToCSV.mockResolvedValueOnce({ success: false, message: 'Permission denied: Cannot write to storage' });

      const { getByText } = render(
        <TestNavigator 
          initialRouteName="Records" 
          initialParams={{}}
        />
      );

      fireEvent.press(getByText('Export CSV'));

      await waitFor(() => {
        // Verify error message is displayed
        expect(getByText('Export failed: Permission denied')).toBeTruthy();
      });

      // Test storage error
      mockExportToCSV.mockResolvedValueOnce({ success: false, message: 'Insufficient storage space' });

      fireEvent.press(getByText('Export CSV'));

      await waitFor(() => {
        // Verify storage error message is displayed
        expect(getByText('Export failed: Insufficient storage')).toBeTruthy();
      });

      // Test network error
      mockExportToCSV.mockResolvedValueOnce({ success: false, message: 'Network error: Unable to save file' });

      fireEvent.press(getByText('Export CSV'));

      await waitFor(() => {
        // Verify network error message is displayed
        expect(getByText('Export failed: Network error')).toBeTruthy();
      });
    });

    it('should verify CSV format and required columns', async () => {
      const mockAssessments = [
        {
          id: 'assessment-12',
          student_id: 'student-1',
          story_id: 'story-1',
          accuracy: 88.5,
          wpm: 47,
          proficiency_level: 'Instructional',
          is_deleted: false,
          created_at: '2024-01-15T10:30:00Z',
          student: {
            first_name: 'Alice',
            middle_initial: 'M',
            last_name: 'Williams',
            grade_level: 2,
            gender: 'Female'
          },
          story: {
            title: 'The Little Red Hen'
          }
        }
      ];

      mockAssessmentApi.getAssessmentsByTeacher.mockResolvedValue({ assessments: mockAssessments, error: null });
      
      // Mock successful export with expected CSV format
      mockExportToCSV.mockResolvedValue({ 
        success: true, 
        message: 'Export completed successfully'
      });

      const { getByText } = render(
        <TestNavigator 
          initialRouteName="Records" 
          initialParams={{}}
        />
      );

      fireEvent.press(getByText('Export CSV'));

      await waitFor(() => {
        expect(mockExportToCSV).toHaveBeenCalledWith(
          expect.arrayContaining([
            expect.objectContaining({
              student: expect.objectContaining({
                first_name: 'Alice',
                middle_initial: 'M',
                last_name: 'Williams',
                grade_level: 2,
                gender: 'Female'
              }),
              proficiency_level: 'Instructional',
              accuracy: 88.5,
              wpm: 47
            })
          ])
        );

        // Verify success message
        expect(getByText('Export completed successfully')).toBeTruthy();
      });
    });

    it('should verify export preserves source data', async () => {
      const originalAssessments = [
        {
          id: 'assessment-13',
          student_id: 'student-1',
          story_id: 'story-1',
          accuracy: 92.0,
          wpm: 52,
          is_deleted: false,
          created_at: new Date().toISOString()
        }
      ];

      mockAssessmentApi.getAssessmentsByTeacher
        .mockResolvedValueOnce({ assessments: [...originalAssessments], error: null }) // First call for display
        .mockResolvedValueOnce({ assessments: [...originalAssessments], error: null }); // Second call after export

      mockExportToCSV.mockResolvedValue({ success: true, message: 'Export completed successfully' });

      const { getByText, rerender } = render(
        <TestNavigator 
          initialRouteName="Records" 
          initialParams={{}}
        />
      );

      // Perform export
      fireEvent.press(getByText('Export CSV'));

      await waitFor(() => {
        expect(mockExportToCSV).toHaveBeenCalled();
      });

      // Refresh records view to verify data preservation
      rerender(
        <TestNavigator 
          initialRouteName="Records" 
          initialParams={{}}
        />
      );

      await waitFor(() => {
        // Verify original data is still present and unchanged
        expect(mockAssessmentApi.getAssessmentsByTeacher).toHaveBeenCalledTimes(2);
        
        // The assessment should still be visible in the records
        expect(getByText('92.0%')).toBeTruthy();
        expect(getByText('52')).toBeTruthy();
      });
    });
  });
  describe('8.4 Integration Tests for Complete User Workflows', () => {
    it('should test end-to-end assessment creation and editing', async () => {
      // Complete workflow: Create assessment → View results → Edit → Save → Verify persistence
      
      const mockStudent = {
        id: 'student-workflow-1',
        first_name: 'Emma',
        last_name: 'Davis',
        grade_level: 1,
        is_deleted: false
      };

      const mockStory = {
        id: 'story-workflow-1',
        title: 'The Cat and Dog',
        content: 'The cat and dog played together in the yard.',
        grade_level: 1,
        language: 'english'
      };

      const initialAssessment = {
        id: 'assessment-workflow-1',
        student_id: 'student-workflow-1',
        story_id: 'story-workflow-1',
        accuracy: 70.0,
        wpm: 35,
        proficiency_level: 'Instructional',
        word_analysis: {
          total_words: 10,
          correct_words: 7,
          incorrect_words: 3,
          skipped_words: 0,
          self_corrections: 0,
          word_details: [
            { word: 'The', status: 'correct' },
            { word: 'cat', status: 'correct' },
            { word: 'and', status: 'mispronunciation' },
            { word: 'dog', status: 'correct' },
            { word: 'played', status: 'mispronunciation' },
            { word: 'together', status: 'correct' },
            { word: 'in', status: 'correct' },
            { word: 'the', status: 'mispronunciation' },
            { word: 'yard', status: 'correct' }
          ]
        },
        transcribed_text: 'The cat an dog playd together in te yard',
        manually_edited: false,
        created_at: new Date().toISOString(),
        is_deleted: false
      };

      const editedAssessment = {
        ...initialAssessment,
        accuracy: 90.0,
        word_analysis: {
          ...initialAssessment.word_analysis,
          correct_words: 9,
          incorrect_words: 1,
          word_details: [
            { word: 'The', status: 'correct' },
            { word: 'cat', status: 'correct' },
            { word: 'and', status: 'correct' }, // Changed from mispronunciation
            { word: 'dog', status: 'correct' },
            { word: 'played', status: 'correct' }, // Changed from mispronunciation
            { word: 'together', status: 'correct' },
            { word: 'in', status: 'correct' },
            { word: 'the', status: 'mispronunciation' }, // Still mispronunciation
            { word: 'yard', status: 'correct' }
          ]
        },
        transcribed_text: 'The cat and dog played together in te yard',
        manually_edited: true
      };

      // Setup mocks
      mockStudentApi.getStudentsByTeacher.mockResolvedValue({ students: [mockStudent], error: null });
      mockStoriesApi.getStoriesByLanguageAndGrade.mockResolvedValue({ stories: [mockStory], error: null });
      mockAssessmentApi.createAssessment.mockResolvedValue({ assessment: initialAssessment, error: null });
      mockAssessmentApi.getAssessmentById.mockResolvedValue({ assessment: initialAssessment, error: null });
      mockAssessmentApi.updateAssessment.mockResolvedValue({ assessment: editedAssessment, error: null });

      // Step 1: Create assessment
      const { getByText, rerender } = render(<TestNavigator />);

      // Select grade and story
      await waitFor(() => {
        expect(getByText('Grade 1')).toBeTruthy();
      });
      fireEvent.press(getByText('Grade 1'));

      await waitFor(() => {
        expect(getByText('The Cat and Dog')).toBeTruthy();
      });
      fireEvent.press(getByText('The Cat and Dog'));

      // Select student and start assessment
      await waitFor(() => {
        expect(getByText('Emma Davis')).toBeTruthy();
      });
      fireEvent.press(getByText('Emma Davis'));
      fireEvent.press(getByText('Start Assessment'));

      // Step 2: View initial results
      await waitFor(() => {
        expect(getByText('70.0%')).toBeTruthy(); // Initial accuracy
        expect(getByText('35')).toBeTruthy(); // Initial WPM
        expect(getByText('Instructional')).toBeTruthy(); // Proficiency level
      });

      // Step 3: Edit assessment
      fireEvent.press(getByText('Edit'));

      // Change word statuses
      await waitFor(() => {
        expect(getByText('an')).toBeTruthy(); // Mispronounced word
      });
      
      fireEvent.press(getByText('an')); // Change to correct
      fireEvent.press(getByText('playd')); // Change to correct

      // Verify real-time recalculation
      await waitFor(() => {
        expect(getByText('90.0%')).toBeTruthy(); // Updated accuracy
      });

      // Step 4: Save changes
      fireEvent.press(getByText('Save'));

      await waitFor(() => {
        expect(mockAssessmentApi.updateAssessment).toHaveBeenCalledWith(
          'assessment-workflow-1',
          expect.objectContaining({
            accuracy: 90.0,
            manually_edited: true,
            word_analysis: expect.objectContaining({
              correct_words: 9,
              incorrect_words: 1
            })
          })
        );
      });

      // Step 5: Verify persistence by navigating away and back
      mockAssessmentApi.getAssessmentById.mockResolvedValue({ assessment: editedAssessment, error: null });

      rerender(
        <TestNavigator 
          initialRouteName="AssessmentResults" 
          initialParams={{ assessmentId: 'assessment-workflow-1' }}
        />
      );

      await waitFor(() => {
        expect(getByText('90.0%')).toBeTruthy(); // Persisted accuracy
        expect(getByText('Manually Edited')).toBeTruthy(); // Edit indicator
      });
    });

    it('should test complete delete/restore workflows with data integrity', async () => {
      // Complete workflow: Create → Delete → Verify removal → Restore → Verify restoration
      
      const mockStudent = {
        id: 'student-workflow-2',
        first_name: 'Michael',
        last_name: 'Brown',
        grade_level: 2,
        is_deleted: false
      };

      const mockAssessments = [
        {
          id: 'assessment-workflow-2',
          student_id: 'student-workflow-2',
          story_id: 'story-1',
          accuracy: 85.0,
          wpm: 45,
          is_deleted: false
        },
        {
          id: 'assessment-workflow-3',
          student_id: 'student-workflow-2',
          story_id: 'story-2',
          accuracy: 88.0,
          wpm: 48,
          is_deleted: false
        }
      ];

      // Setup initial state
      mockStudentApi.getStudentById.mockResolvedValue({ student: mockStudent, error: null });
      mockStudentApi.getStudentsByTeacher.mockResolvedValue({ students: [mockStudent], error: null });
      mockAssessmentApi.getAssessmentsByStudent.mockResolvedValue({ assessments: mockAssessments, error: null });
      mockAssessmentApi.getAssessmentsByTeacher.mockResolvedValue({ assessments: mockAssessments, error: null });

      // Step 1: Verify initial state
      const { getByText, queryByText, rerender } = render(
        <TestNavigator 
          initialRouteName="Records" 
          initialParams={{}}
        />
      );

      await waitFor(() => {
        expect(getByText('Michael Brown')).toBeTruthy();
        expect(getByText('85.0%')).toBeTruthy();
        expect(getByText('88.0%')).toBeTruthy();
      });

      // Step 2: Delete student (soft delete)
      mockStudentApi.deleteStudent.mockResolvedValue({ error: null });

      rerender(
        <TestNavigator 
          initialRouteName="StudentDetail" 
          initialParams={{ studentId: 'student-workflow-2' }}
        />
      );

      fireEvent.press(getByText('Delete Student'));
      fireEvent.press(getByText('Confirm'));

      await waitFor(() => {
        expect(mockStudentApi.deleteStudent).toHaveBeenCalledWith('student-workflow-2', 'teacher-1');
      });

      // Step 3: Verify removal from active lists
      mockStudentApi.getStudentsByTeacher.mockResolvedValue({ students: [], error: null }); // No active students
      mockAssessmentApi.getAssessmentsByTeacher.mockResolvedValue({ assessments: [], error: null }); // No active assessments

      rerender(
        <TestNavigator 
          initialRouteName="Records" 
          initialParams={{}}
        />
      );

      await waitFor(() => {
        expect(queryByText('Michael Brown')).toBeNull();
        expect(getByText('No records found')).toBeTruthy();
      });

      // Step 4: Verify presence in trash
      mockTrashService.getTrashItems.mockResolvedValue({ 
        items: [{
          ...mockStudent,
          is_deleted: true,
          deleted_at: new Date().toISOString(),
          type: 'student'
        }], 
        error: null 
      });

      rerender(
        <TestNavigator 
          initialRouteName="Trash" 
          initialParams={{}}
        />
      );

      await waitFor(() => {
        expect(getByText('Michael Brown')).toBeTruthy();
        expect(getByText('Restore')).toBeTruthy();
      });

      // Step 5: Restore student
      mockStudentApi.restoreStudent.mockResolvedValue({ error: null });

      fireEvent.press(getByText('Restore'));

      await waitFor(() => {
        expect(mockStudentApi.restoreStudent).toHaveBeenCalledWith('student-workflow-2', 'teacher-1');
      });

      // Step 6: Verify restoration
      mockStudentApi.getStudentsByTeacher.mockResolvedValue({ students: [mockStudent], error: null });
      mockAssessmentApi.getAssessmentsByTeacher.mockResolvedValue({ assessments: mockAssessments, error: null });

      rerender(
        <TestNavigator 
          initialRouteName="Records" 
          initialParams={{}}
        />
      );

      await waitFor(() => {
        expect(getByText('Michael Brown')).toBeTruthy();
        expect(getByText('85.0%')).toBeTruthy();
        expect(getByText('88.0%')).toBeTruthy();
      });
    });

    it('should test export functionality with various data states', async () => {
      // Complete workflow: Mixed data states → Export → Verify filtering → Error handling
      
      const mixedAssessments = [
        // Active assessments
        {
          id: 'assessment-export-1',
          student_id: 'student-1',
          accuracy: 85.0,
          wpm: 45,
          is_deleted: false,
          student: { first_name: 'Active', last_name: 'Student1', grade_level: 1, gender: 'Male' }
        },
        {
          id: 'assessment-export-2',
          student_id: 'student-2',
          accuracy: 90.0,
          wpm: 50,
          is_deleted: false,
          student: { first_name: 'Active', last_name: 'Student2', grade_level: 2, gender: 'Female' }
        },
        // Deleted assessments (should be excluded)
        {
          id: 'assessment-export-3',
          student_id: 'student-3',
          accuracy: 75.0,
          wpm: 40,
          is_deleted: true,
          student: { first_name: 'Deleted', last_name: 'Student3', grade_level: 3, gender: 'Male' }
        },
        // Manually edited assessments
        {
          id: 'assessment-export-4',
          student_id: 'student-4',
          accuracy: 95.0,
          wpm: 55,
          is_deleted: false,
          manually_edited: true,
          student: { first_name: 'Edited', last_name: 'Student4', grade_level: 1, gender: 'Female' }
        }
      ];

      mockAssessmentApi.getAssessmentsByTeacher.mockResolvedValue({ assessments: mixedAssessments, error: null });

      // Step 1: Successful export
      mockExportToCSV.mockResolvedValueOnce({ 
        success: true, 
        message: 'Export completed successfully'
      });

      const { getByText, rerender } = render(
        <TestNavigator 
          initialRouteName="Records" 
          initialParams={{}}
        />
      );

      fireEvent.press(getByText('Export CSV'));

      await waitFor(() => {
        // Verify only active records are exported
        expect(mockExportToCSV).toHaveBeenCalledWith(
          expect.arrayContaining([
            expect.objectContaining({ id: 'assessment-export-1', is_deleted: false }),
            expect.objectContaining({ id: 'assessment-export-2', is_deleted: false }),
            expect.objectContaining({ id: 'assessment-export-4', is_deleted: false })
          ])
        );

        // Verify deleted records are excluded
        const exportedData = mockExportToCSV.mock.calls[0][0];
        expect(exportedData).not.toContainEqual(
          expect.objectContaining({ id: 'assessment-export-3', is_deleted: true })
        );

        expect(getByText('Export completed successfully')).toBeTruthy();
      });

      // Step 2: Test error handling
      mockExportToCSV.mockResolvedValueOnce({ success: false, message: 'Storage full' });

      fireEvent.press(getByText('Export CSV'));

      await waitFor(() => {
        expect(getByText('Export failed: Storage full')).toBeTruthy();
      });

      // Step 3: Verify data preservation after failed export
      rerender(
        <TestNavigator 
          initialRouteName="Records" 
          initialParams={{}}
        />
      );

      await waitFor(() => {
        // All original data should still be present
        expect(getByText('Active Student1')).toBeTruthy();
        expect(getByText('Active Student2')).toBeTruthy();
        expect(getByText('Edited Student4')).toBeTruthy();
        expect(getByText('85.0%')).toBeTruthy();
        expect(getByText('90.0%')).toBeTruthy();
        expect(getByText('95.0%')).toBeTruthy();
      });
    });

    it('should test cross-feature integration and error recovery', async () => {
      // Test complex scenario: Assessment → Edit → Delete → Export → Restore → Re-export
      
      const mockStudent = {
        id: 'student-integration',
        first_name: 'Integration',
        last_name: 'Test',
        grade_level: 2,
        is_deleted: false
      };

      const mockAssessment = {
        id: 'assessment-integration',
        student_id: 'student-integration',
        story_id: 'story-1',
        accuracy: 80.0,
        wpm: 42,
        proficiency_level: 'Instructional',
        is_deleted: false,
        manually_edited: false,
        created_at: new Date().toISOString()
      };

      // Setup mocks
      mockStudentApi.getStudentById.mockResolvedValue({ student: mockStudent, error: null });
      mockAssessmentApi.getAssessmentById.mockResolvedValue({ assessment: mockAssessment, error: null });
      mockAssessmentApi.getAssessmentsByTeacher.mockResolvedValue({ assessments: [mockAssessment], error: null });

      const { getByText, rerender } = render(
        <TestNavigator 
          initialRouteName="AssessmentResults" 
          initialParams={{ assessmentId: 'assessment-integration' }}
        />
      );

      // Step 1: Edit assessment
      await waitFor(() => {
        expect(getByText('80.0%')).toBeTruthy();
      });

      fireEvent.press(getByText('Edit'));
      // Simulate word status changes that increase accuracy
      fireEvent.press(getByText('Save'));

      const editedAssessment = { ...mockAssessment, accuracy: 90.0, manually_edited: true };
      mockAssessmentApi.updateAssessment.mockResolvedValue({ assessment: editedAssessment, error: null });
      mockAssessmentApi.getAssessmentById.mockResolvedValue({ assessment: editedAssessment, error: null });

      await waitFor(() => {
        expect(mockAssessmentApi.updateAssessment).toHaveBeenCalled();
      });

      // Step 2: Delete assessment
      mockAssessmentApi.deleteAssessment.mockResolvedValue({ error: null });

      rerender(
        <TestNavigator 
          initialRouteName="Records" 
          initialParams={{}}
        />
      );

      fireEvent.press(getByText('Delete'));
      fireEvent.press(getByText('Confirm'));

      await waitFor(() => {
        expect(mockAssessmentApi.deleteAssessment).toHaveBeenCalled();
      });

      // Step 3: Attempt export (should exclude deleted assessment)
      mockAssessmentApi.getAssessmentsByTeacher.mockResolvedValue({ assessments: [], error: null }); // No active assessments
      mockExportToCSV.mockResolvedValue({ success: true, message: 'Export completed successfully' });

      fireEvent.press(getByText('Export CSV'));

      await waitFor(() => {
        expect(mockExportToCSV).toHaveBeenCalledWith([]);
        expect(getByText('Export completed successfully')).toBeTruthy();
      });

      // Step 4: Restore assessment
      mockTrashService.restoreAssessment.mockResolvedValue({ error: null });

      rerender(
        <TestNavigator 
          initialRouteName="Trash" 
          initialParams={{ tab: 'assessments' }}
        />
      );

      fireEvent.press(getByText('Restore'));

      await waitFor(() => {
        expect(mockTrashService.restoreAssessment).toHaveBeenCalled();
      });

      // Step 5: Re-export with restored data
      mockAssessmentApi.getAssessmentsByTeacher.mockResolvedValue({ 
        assessments: [{
          ...editedAssessment,
          is_deleted: false
        }], 
        error: null 
      });

      rerender(
        <TestNavigator 
          initialRouteName="Records" 
          initialParams={{}}
        />
      );

      fireEvent.press(getByText('Export CSV'));

      await waitFor(() => {
        expect(mockExportToCSV).toHaveBeenCalledWith([
          expect.objectContaining({
            id: 'assessment-integration',
            accuracy: 90.0,
            manually_edited: true,
            is_deleted: false
          })
        ]);
      });
    });
  });
});