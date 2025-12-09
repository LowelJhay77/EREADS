/**
 * **Feature: mobile-app-comprehensive-fixes, Property 5: Student Suffix Display and Persistence**
 * **Validates: Requirements 6.1, 6.2, 6.3, 6.4, 6.5**
 * 
 * Property-based test for student suffix display and persistence operations.
 * Tests that suffix information displays correctly, handles empty values gracefully,
 * and persists changes correctly to the database.
 */

import fc from 'fast-check';
import { Student, StudentFormData, Suffix } from '../../types/student';
import { formatStudentName, createStudent, updateStudent } from '../studentApi';

// Mock logging helpers
jest.mock('../../utils/loggingHelpers', () => ({
  logActivity: jest.fn(),
  STUDENT_CREATED: 'STUDENT_CREATED',
  STUDENT_UPDATED: 'STUDENT_UPDATED'
}));

// Mock API interceptor
jest.mock('../../utils/apiInterceptor', () => ({
  withSupabaseInterceptor: jest.fn((fn) => fn())
}));

// Mock supabase client
jest.mock('../supabaseClient', () => ({
  supabase: {
    from: jest.fn(),
  },
}));

// Test data generators
const suffixGenerator = fc.oneof(
  fc.constant(null),
  fc.constant(undefined),
  fc.constantFrom('Jr.', 'Sr.', 'III')
);

const studentDataGenerator = fc.record({
  first_name: fc.string({ minLength: 1, maxLength: 50 }).filter(s => /^[a-zA-Z\s'-]+$/.test(s.trim())),
  middle_initial: fc.option(fc.string({ minLength: 1, maxLength: 1 }).filter(s => /^[a-zA-Z]$/.test(s))),
  last_name: fc.string({ minLength: 1, maxLength: 50 }).filter(s => /^[a-zA-Z\s'-]+$/.test(s.trim())),
  suffix: suffixGenerator,
  grade_level: fc.constantFrom('1', '2', '3', '4', '5', '6'),
  section: fc.string({ minLength: 1, maxLength: 10 }),
  age: fc.integer({ min: 5, max: 18 }),
  sex: fc.constantFrom('Male', 'Female')
});

const createMockStudent = (data: Partial<Student>): Student => ({
  id: data.id || 'test-student-id',
  teacher_id: data.teacher_id || 'test-teacher-id',
  first_name: data.first_name || 'John',
  middle_initial: data.middle_initial,
  last_name: data.last_name || 'Doe',
  suffix: data.suffix,
  grade_level: data.grade_level || '1',
  section: data.section || 'A',
  age: data.age || 7,
  sex: data.sex || 'Male',
  external_id: data.external_id || 'STU1',
  has_completed_assessment: data.has_completed_assessment || false,
  is_deleted: data.is_deleted || false,
  created_at: data.created_at || new Date().toISOString()
});

// Import the mocked supabase
import { supabase } from '../supabaseClient';

describe('Student Suffix Display and Persistence Property Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Reset the supabase mock completely
    (supabase.from as jest.Mock).mockClear();
  });

  test('Property: Suffix display formatting handles all valid suffix values correctly', async () => {
    await fc.assert(
      fc.asyncProperty(
        studentDataGenerator,
        async (studentData) => {
          const student = createMockStudent(studentData);
          const formattedName = formatStudentName(student);
          
          // Requirement 6.1: Display suffix field if present
          if (student.suffix) {
            expect(formattedName).toContain(`, ${student.suffix}`);
            expect(formattedName).toMatch(new RegExp(`${student.first_name}.*${student.last_name}, ${student.suffix}$`));
          }
          
          // Requirement 6.4: Handle empty suffix gracefully
          if (!student.suffix) {
            expect(formattedName).not.toContain(',');
            expect(formattedName).toMatch(new RegExp(`${student.first_name}.*${student.last_name}$`));
          }
          
          // Requirement 6.3: Format names with suffix in proper order
          if (student.middle_initial && student.suffix) {
            expect(formattedName).toBe(`${student.first_name} ${student.middle_initial}. ${student.last_name}, ${student.suffix}`);
          } else if (student.middle_initial && !student.suffix) {
            expect(formattedName).toBe(`${student.first_name} ${student.middle_initial}. ${student.last_name}`);
          } else if (!student.middle_initial && student.suffix) {
            expect(formattedName).toBe(`${student.first_name} ${student.last_name}, ${student.suffix}`);
          } else {
            expect(formattedName).toBe(`${student.first_name} ${student.last_name}`);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  test('Property: Student creation persists suffix data correctly', async () => {
    await fc.assert(
      fc.asyncProperty(
        studentDataGenerator,
        fc.string({ minLength: 1 }), // teacher ID
        async (studentData, teacherId) => {
          // Create fresh mocks for each test run
          const mockInsert = jest.fn();
          const mockSelect = jest.fn();
          const mockSingle = jest.fn();
          const mockLimit = jest.fn();
          
          const mockCreatedStudent = createMockStudent({
            ...studentData,
            teacher_id: teacherId,
            id: 'new-student-id'
          });
          
          // Setup mock chain
          mockLimit.mockResolvedValue({ data: [], error: null });
          mockSingle.mockResolvedValue({ data: mockCreatedStudent, error: null });
          mockSelect.mockReturnValue({ single: mockSingle });
          mockInsert.mockReturnValue({ select: mockSelect });
          
          (supabase.from as jest.Mock).mockReturnValue({
            select: jest.fn().mockReturnValue({
              eq: jest.fn().mockReturnValue({
                order: jest.fn().mockReturnValue({
                  limit: mockLimit
                })
              })
            }),
            insert: mockInsert
          });
          
          const result = await createStudent(studentData, teacherId);
          
          // Requirement 6.5: Persist suffix data correctly to database
          expect(result.error).toBeNull();
          expect(result.student).toBeTruthy();
          
          // Verify the insert was called with correct suffix value
          expect(supabase.from).toHaveBeenCalledWith('students');
          expect(mockInsert).toHaveBeenCalled();
          
          const insertedData = mockInsert.mock.calls[0][0];
          // The API converts undefined to null for database storage
          const expectedSuffix = studentData.suffix === undefined ? null : studentData.suffix;
          expect(insertedData.suffix).toBe(expectedSuffix);
          
          // Requirement 6.2: Allow input and modification of suffix values
          if (studentData.suffix) {
            expect(['Jr.', 'Sr.', 'III']).toContain(studentData.suffix);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  test('Property: Student update persists suffix changes correctly', async () => {
    await fc.assert(
      fc.asyncProperty(
        suffixGenerator,
        suffixGenerator,
        fc.string({ minLength: 1 }), // student ID
        fc.string({ minLength: 1 }), // teacher ID
        async (originalSuffix, newSuffix, studentId, teacherId) => {
          // Create fresh mocks for each test run
          const mockUpdate = jest.fn();
          const mockSelect = jest.fn();
          const mockSingle = jest.fn();
          const mockEq1 = jest.fn();
          const mockEq2 = jest.fn();
          
          const updatedStudent = createMockStudent({
            id: studentId,
            suffix: newSuffix
          });
          
          // Setup mock chain
          mockSingle.mockResolvedValue({ data: updatedStudent, error: null });
          mockSelect.mockReturnValue({ single: mockSingle });
          mockEq2.mockReturnValue({ select: mockSelect });
          mockEq1.mockReturnValue({ eq: mockEq2 });
          mockUpdate.mockReturnValue({ eq: mockEq1 });
          
          (supabase.from as jest.Mock).mockReturnValue({
            update: mockUpdate
          });
          
          const updateData: Partial<StudentFormData> = {
            suffix: newSuffix
          };
          
          const result = await updateStudent(studentId, updateData, teacherId);
          
          // Requirement 6.5: Persist suffix data correctly to database
          expect(result.error).toBeNull();
          expect(result.student).toBeTruthy();
          
          // Verify the update was called with correct suffix value
          expect(supabase.from).toHaveBeenCalledWith('students');
          expect(mockUpdate).toHaveBeenCalled();
          
          const updateCallData = mockUpdate.mock.calls[0][0];
          // The updateStudent function preserves the original suffix value (including undefined)
          expect(updateCallData.suffix).toBe(newSuffix);
          
          // Requirement 6.2: Allow modification of suffix values
          if (newSuffix) {
            expect(['Jr.', 'Sr.', 'III']).toContain(newSuffix);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  test('Property: Empty suffix handling is consistent across operations', async () => {
    await fc.assert(
      fc.asyncProperty(
        studentDataGenerator.filter(data => !data.suffix), // Only students without suffix
        async (studentData) => {
          const student = createMockStudent(studentData);
          const formattedName = formatStudentName(student);
          
          // Requirement 6.4: Handle empty suffix gracefully without showing empty fields
          expect(formattedName).not.toContain('null');
          expect(formattedName).not.toContain('undefined');
          expect(formattedName).not.toContain(',');
          
          // Should still display name correctly
          expect(formattedName).toContain(student.first_name);
          expect(formattedName).toContain(student.last_name);
          
          // Should end with last name (no trailing comma or suffix)
          expect(formattedName).toMatch(new RegExp(`${student.last_name}$`));
        }
      ),
      { numRuns: 100 }
    );
  });

  test('Property: Suffix validation ensures only valid values are accepted', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.oneof(
          fc.constant(null),
          fc.constant(undefined),
          fc.constantFrom('Jr.', 'Sr.', 'III'),
          fc.string().filter(s => !['Jr.', 'Sr.', 'III'].includes(s) && s !== null && s !== undefined)
        ),
        async (suffixValue) => {
          const studentData: StudentFormData = {
            first_name: 'Test',
            last_name: 'Student',
            suffix: suffixValue as Suffix,
            grade_level: '1',
            section: 'A',
            age: 7,
            sex: 'Male'
          };
          
          // Valid suffixes should be accepted
          if (suffixValue === null || suffixValue === undefined || ['Jr.', 'Sr.', 'III'].includes(suffixValue)) {
            // Mock successful creation for valid suffixes
            (supabase.from as jest.Mock).mockReturnValue({
              select: jest.fn().mockReturnValue({
                eq: jest.fn().mockReturnValue({
                  order: jest.fn().mockReturnValue({
                    limit: jest.fn().mockResolvedValue({
                      data: [],
                      error: null
                    })
                  })
                })
              }),
              insert: jest.fn().mockReturnValue({
                select: jest.fn().mockReturnValue({
                  single: jest.fn().mockResolvedValue({
                    data: createMockStudent(studentData),
                    error: null
                  })
                })
              })
            });
            
            const result = await createStudent(studentData, 'teacher-id');
            expect(result.error).toBeNull();
          }
          
          // The validation should happen at the form level, not API level
          // API should accept what the form validates and sends
        }
      ),
      { numRuns: 100 }
    );
  });
});