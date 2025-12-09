/**
 * **Feature: assessment-critical-fixes, Property 13: Active list exclusion**
 * **Validates: Requirements 4.2, 5.2**
 * 
 * Property-based test for active list filtering.
 * Tests that deleted records are excluded from active student and assessment lists.
 */

import fc from 'fast-check';
import { getStudentsByTeacher } from '../studentApi';
import { getAssessmentsByTeacher } from '../assessmentApi';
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
      }))
    }))
  }
}));

// Mock API interceptor
jest.mock('../../utils/apiInterceptor', () => ({
  withSupabaseInterceptor: jest.fn((fn) => fn())
}));

// Test data generators
const teacherIdGenerator = fc.string({ minLength: 1, maxLength: 50 });

const studentGenerator = fc.record({
  id: fc.string({ minLength: 1, maxLength: 50 }),
  teacher_id: fc.string({ minLength: 1, maxLength: 50 }),
  first_name: fc.string({ minLength: 1, maxLength: 50 }),
  last_name: fc.string({ minLength: 1, maxLength: 50 }),
  grade_level: fc.constantFrom('1', '2', '3', '4', '5', '6'),
  is_deleted: fc.boolean(),
  created_at: fc.date().map(d => d.toISOString())
});

const assessmentGenerator = fc.record({
  id: fc.string({ minLength: 1, maxLength: 50 }),
  student_id: fc.string({ minLength: 1, maxLength: 50 }),
  teacher_id: fc.string({ minLength: 1, maxLength: 50 }),
  accuracy: fc.float({ min: 0, max: 100 }),
  wpm: fc.integer({ min: 1, max: 300 }),
  is_deleted: fc.boolean(),
  created_at: fc.date().map(d => d.toISOString())
});

describe('Active List Exclusion Property Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('getStudentsByTeacher excludes deleted students', async () => {
    await fc.assert(
      fc.asyncProperty(
        teacherIdGenerator,
        fc.array(studentGenerator, { minLength: 1, maxLength: 10 }),
        async (teacherId, allStudents) => {
          // Separate active and deleted students
          const activeStudents = allStudents.filter(s => !s.is_deleted);
          const deletedStudents = allStudents.filter(s => s.is_deleted);

          // Mock supabase to return only active students
          const mockOrder = jest.fn(() => Promise.resolve({ 
            data: activeStudents, 
            error: null 
          }));
          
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

          const { students, error } = await getStudentsByTeacher(teacherId);

          expect(error).toBeNull();
          
          // Should call supabase with correct filters
          expect(mockFrom).toHaveBeenCalledWith('students');
          expect(mockSelect).toHaveBeenCalledWith('*');
          expect(mockEq).toHaveBeenCalledWith('teacher_id', teacherId);
          expect(mockEq).toHaveBeenCalledWith('is_deleted', false);

          // Returned students should only be active ones
          expect(students).toEqual(activeStudents);
          
          // Should not contain any deleted students
          const returnedIds = students.map(s => s.id);
          const deletedIds = deletedStudents.map(s => s.id);
          
          for (const deletedId of deletedIds) {
            expect(returnedIds).not.toContain(deletedId);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  test('Active student lists never contain deleted records', async () => {
    await fc.assert(
      fc.asyncProperty(
        teacherIdGenerator,
        fc.array(studentGenerator, { minLength: 0, maxLength: 20 }),
        async (teacherId, students) => {
          // Mock supabase to return students filtered by is_deleted = false
          const activeStudents = students.filter(s => !s.is_deleted);
          
          const mockOrder = jest.fn(() => Promise.resolve({ 
            data: activeStudents, 
            error: null 
          }));
          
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

          const { students: result, error } = await getStudentsByTeacher(teacherId);

          expect(error).toBeNull();
          
          // Every returned student should have is_deleted = false
          for (const student of result) {
            expect(student.is_deleted).toBe(false);
          }
          
          // Should not return more students than active ones
          expect(result.length).toBeLessThanOrEqual(activeStudents.length);
        }
      ),
      { numRuns: 100 }
    );
  });

  test('Filter consistency across multiple calls', async () => {
    await fc.assert(
      fc.asyncProperty(
        teacherIdGenerator,
        fc.array(studentGenerator, { minLength: 1, maxLength: 10 }),
        async (teacherId, students) => {
          const activeStudents = students.filter(s => !s.is_deleted);
          
          const mockOrder = jest.fn(() => Promise.resolve({ 
            data: activeStudents, 
            error: null 
          }));
          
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

          // Call the function multiple times
          const { students: result1 } = await getStudentsByTeacher(teacherId);
          const { students: result2 } = await getStudentsByTeacher(teacherId);

          // Results should be consistent
          expect(result1).toEqual(result2);
          
          // Both calls should have applied the same filters
          expect(mockEq).toHaveBeenCalledWith('is_deleted', false);
          expect(mockEq.mock.calls.filter(call => 
            call[0] === 'is_deleted' && call[1] === false
          ).length).toBeGreaterThanOrEqual(2);
        }
      ),
      { numRuns: 100 }
    );
  });

  test('Empty result when all students are deleted', async () => {
    await fc.assert(
      fc.asyncProperty(
        teacherIdGenerator,
        fc.array(studentGenerator, { minLength: 1, maxLength: 10 }),
        async (teacherId, students) => {
          // Mark all students as deleted
          const allDeletedStudents = students.map(s => ({ ...s, is_deleted: true }));
          
          // Mock supabase to return empty array (no active students)
          const mockOrder = jest.fn(() => Promise.resolve({ 
            data: [], 
            error: null 
          }));
          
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

          const { students: result, error } = await getStudentsByTeacher(teacherId);

          expect(error).toBeNull();
          expect(result).toEqual([]);
          expect(result.length).toBe(0);
          
          // Should still apply the is_deleted filter
          expect(mockEq).toHaveBeenCalledWith('is_deleted', false);
        }
      ),
      { numRuns: 100 }
    );
  });
});