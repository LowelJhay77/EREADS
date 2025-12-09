/**
 * **Feature: assessment-critical-fixes, Property 14: Trash system completeness**
 * **Validates: Requirements 4.3, 5.3**
 * 
 * Property-based test for trash system completeness.
 * Tests that trash system displays all deleted records with restore and permanent delete options.
 */

import fc from 'fast-check';
import { getTrashItems, restoreStudent, restoreAssessment, permanentlyDeleteStudent, permanentlyDeleteAssessment } from '../trashService';
import { supabase } from '../supabaseClient';

// Mock supabase client
jest.mock('../supabaseClient', () => ({
  supabase: {
    from: jest.fn(() => ({
      select: jest.fn(() => ({
        eq: jest.fn(() => ({
          order: jest.fn(() => Promise.resolve({ 
            data: [], 
            error: null 
          }))
        }))
      })),
      update: jest.fn(() => ({
        eq: jest.fn(() => Promise.resolve({ data: null, error: null }))
      })),
      delete: jest.fn(() => ({
        eq: jest.fn(() => Promise.resolve({ data: null, error: null }))
      }))
    }))
  }
}));

// Mock getCurrentUser
jest.mock('../authApi', () => ({
  getCurrentUser: jest.fn(() => Promise.resolve({
    user: { id: 'test-user-id' },
    error: null
  }))
}));

// Test data generators
const teacherIdGenerator = fc.string({ minLength: 1, maxLength: 50 });

const deletedStudentGenerator = fc.record({
  id: fc.string({ minLength: 1, maxLength: 50 }),
  teacher_id: fc.string({ minLength: 1, maxLength: 50 }),
  first_name: fc.string({ minLength: 1, maxLength: 50 }),
  last_name: fc.string({ minLength: 1, maxLength: 50 }),
  grade_level: fc.constantFrom('1', '2', '3', '4', '5', '6'),
  is_deleted: fc.constant(true),
  deleted_at: fc.date({ min: new Date('2020-01-01'), max: new Date() }).map(d => d.toISOString()),
  deleted_by: fc.string({ minLength: 1, maxLength: 50 }),
  created_at: fc.date({ min: new Date('2020-01-01'), max: new Date() }).map(d => d.toISOString())
});

const deletedAssessmentGenerator = fc.record({
  id: fc.string({ minLength: 1, maxLength: 50 }),
  student_id: fc.string({ minLength: 1, maxLength: 50 }),
  accuracy: fc.float({ min: 0, max: 100 }),
  wpm: fc.integer({ min: 1, max: 300 }),
  is_deleted: fc.constant(true),
  deleted_at: fc.date({ min: new Date('2020-01-01'), max: new Date() }).map(d => d.toISOString()),
  deleted_by: fc.string({ minLength: 1, maxLength: 50 }),
  created_at: fc.date({ min: new Date('2020-01-01'), max: new Date() }).map(d => d.toISOString()),
  students: fc.record({
    first_name: fc.string({ minLength: 1, maxLength: 50 }),
    last_name: fc.string({ minLength: 1, maxLength: 50 }),
    teacher_id: fc.string({ minLength: 1, maxLength: 50 })
  }),
  stories: fc.record({
    title: fc.string({ minLength: 1, maxLength: 100 })
  })
});

describe('Trash System Completeness Property Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('getTrashItems returns all deleted records for teacher', async () => {
    await fc.assert(
      fc.asyncProperty(
        teacherIdGenerator,
        fc.array(deletedStudentGenerator, { minLength: 0, maxLength: 5 }),
        fc.array(deletedAssessmentGenerator, { minLength: 0, maxLength: 5 }),
        async (teacherId, deletedStudents, deletedAssessments) => {
          // Filter assessments to match teacher
          const teacherAssessments = deletedAssessments.map(a => ({
            ...a,
            students: { ...a.students, teacher_id: teacherId }
          }));

          // Mock supabase responses
          let callCount = 0;
          const mockOrder = jest.fn(() => {
            callCount++;
            if (callCount === 1) {
              // First call for assessments
              return Promise.resolve({ data: teacherAssessments, error: null });
            } else {
              // Second call for students
              return Promise.resolve({ data: deletedStudents, error: null });
            }
          });
          
          const mockEq = jest.fn(() => ({
            eq: mockEq,
            order: mockOrder
          }));
          
          const mockSelect = jest.fn(() => ({
            eq: mockEq
          }));
          
          const mockFrom = jest.fn(() => ({
            select: mockSelect
          }));
          
          (supabase.from as jest.Mock).mockImplementation(mockFrom);

          const { items, error } = await getTrashItems(teacherId);

          expect(error).toBeNull();
          
          // Should return items for both students and assessments
          const studentItems = items.filter(item => item.type === 'student');
          const assessmentItems = items.filter(item => item.type === 'assessment');
          
          expect(studentItems.length).toBe(deletedStudents.length);
          expect(assessmentItems.length).toBe(teacherAssessments.length);
          
          // Total items should match sum of deleted records
          expect(items.length).toBe(deletedStudents.length + teacherAssessments.length);
          
          // Each item should have required properties
          for (const item of items) {
            expect(item).toHaveProperty('id');
            expect(item).toHaveProperty('type');
            expect(item).toHaveProperty('name');
            expect(item).toHaveProperty('deleted_at');
            expect(item).toHaveProperty('deleted_by');
            expect(item).toHaveProperty('data');
            expect(['student', 'assessment']).toContain(item.type);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  test('Restore operations work for both students and assessments', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 1, maxLength: 50 }),
        fc.boolean(), // true for student, false for assessment
        async (recordId, isStudent) => {
          const mockUpdate = jest.fn(() => ({
            eq: jest.fn(() => Promise.resolve({ data: null, error: null }))
          }));
          
          const mockFrom = jest.fn(() => ({
            update: mockUpdate
          }));
          
          (supabase.from as jest.Mock).mockImplementation(mockFrom);

          let error: Error | null = null;
          
          if (isStudent) {
            const result = await restoreStudent(recordId);
            error = result.error;
          } else {
            const result = await restoreAssessment(recordId);
            error = result.error;
          }

          expect(error).toBeNull();
          
          // Should call update with restore fields
          expect(mockUpdate).toHaveBeenCalledWith({
            is_deleted: false,
            deleted_at: null,
            deleted_by: null
          });
          
          // Should call correct table
          const expectedTable = isStudent ? 'students' : 'assessments';
          expect(mockFrom).toHaveBeenCalledWith(expectedTable);
        }
      ),
      { numRuns: 100 }
    );
  });

  test('Permanent delete operations work for both students and assessments', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 1, maxLength: 50 }),
        fc.boolean(), // true for student, false for assessment
        async (recordId, isStudent) => {
          const mockDelete = jest.fn(() => ({
            eq: jest.fn(() => Promise.resolve({ data: null, error: null }))
          }));
          
          const mockFrom = jest.fn(() => ({
            delete: mockDelete
          }));
          
          (supabase.from as jest.Mock).mockImplementation(mockFrom);

          let error: Error | null = null;
          
          if (isStudent) {
            const result = await permanentlyDeleteStudent(recordId, true);
            error = result.error;
          } else {
            const result = await permanentlyDeleteAssessment(recordId, true);
            error = result.error;
          }

          expect(error).toBeNull();
          
          // Should call delete method
          expect(mockDelete).toHaveBeenCalled();
          
          // Should call correct table(s)
          if (isStudent) {
            // Student deletion should delete from both assessments and students tables
            expect(mockFrom).toHaveBeenCalledWith('assessments');
            expect(mockFrom).toHaveBeenCalledWith('students');
          } else {
            // Assessment deletion should only delete from assessments table
            expect(mockFrom).toHaveBeenCalledWith('assessments');
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  test('Trash items are sorted by deletion date (most recent first)', async () => {
    await fc.assert(
      fc.asyncProperty(
        teacherIdGenerator,
        fc.array(deletedStudentGenerator, { minLength: 2, maxLength: 10 }),
        async (teacherId, deletedStudents) => {
          // Create students with different deletion dates
          const studentsWithDates = deletedStudents.map((student, index) => {
            const date = new Date();
            date.setDate(date.getDate() - index); // Each student deleted on different day
            return {
              ...student,
              deleted_at: date.toISOString()
            };
          });

          const mockOrder = jest.fn(() => Promise.resolve({ 
            data: [], // No assessments
            error: null 
          }));
          
          let callCount = 0;
          const mockOrderStudents = jest.fn(() => {
            callCount++;
            if (callCount === 2) {
              // Second call for students
              return Promise.resolve({ data: studentsWithDates, error: null });
            }
            return Promise.resolve({ data: [], error: null });
          });
          
          const mockEq = jest.fn(() => ({
            eq: mockEq,
            order: callCount === 1 ? mockOrder : mockOrderStudents
          }));
          
          const mockSelect = jest.fn(() => ({
            eq: mockEq
          }));
          
          const mockFrom = jest.fn(() => ({
            select: mockSelect
          }));
          
          (supabase.from as jest.Mock).mockImplementation(mockFrom);

          const { items, error } = await getTrashItems(teacherId);

          expect(error).toBeNull();
          
          if (items.length > 1) {
            // Verify items are sorted by deletion date (most recent first)
            for (let i = 0; i < items.length - 1; i++) {
              const currentDate = new Date(items[i].deleted_at);
              const nextDate = new Date(items[i + 1].deleted_at);
              expect(currentDate.getTime()).toBeGreaterThanOrEqual(nextDate.getTime());
            }
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  test('Permanent delete requires explicit confirmation', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 1, maxLength: 50 }),
        fc.boolean(), // true for student, false for assessment
        async (recordId, isStudent) => {
          let error: Error | null = null;
          
          if (isStudent) {
            // Test without confirmation (should fail)
            const result = await permanentlyDeleteStudent(recordId, false);
            error = result.error;
          } else {
            // Test without confirmation (should fail)
            const result = await permanentlyDeleteAssessment(recordId, false);
            error = result.error;
          }

          // Should return error when confirmation is false
          expect(error).not.toBeNull();
          expect(error?.message).toContain('confirmation');
        }
      ),
      { numRuns: 100 }
    );
  });
});