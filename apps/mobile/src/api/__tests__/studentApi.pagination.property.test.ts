/**
 * Property-based test for student API pagination
 * Feature: expo-go-stability-fixes, Property 8: Pagination limits query size
 * Validates: Requirements 3.1
 */

import * as fc from 'fast-check';
import { getStudentsByTeacherPaginated } from '../studentApi';
import { supabase } from '../supabaseClient';

// Mock supabase
jest.mock('../supabaseClient', () => ({
  supabase: {
    from: jest.fn(),
  },
}));

// Mock the API interceptor to just execute the function
jest.mock('../../utils/apiInterceptor', () => ({
  withSupabaseInterceptor: jest.fn(async (fn) => await fn()),
}));

describe('studentApi - Property 8: Pagination limits query size', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  /**
   * Property 8: Pagination limits query size
   * For any database query for students, the result set should be limited by pagination parameters
   */
  it('should limit query result size to pageSize parameter', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate a page size between 5 and 50
        fc.integer({ min: 5, max: 50 }),
        // Generate a page number between 0 and 3
        fc.integer({ min: 0, max: 3 }),
        // Generate a total count of students
        fc.integer({ min: 0, max: 100 }),
        async (pageSize, page, totalCount) => {
          const teacherId = 'test-teacher-id';
          const from = page * pageSize;
          const to = from + pageSize - 1;

          // Generate mock students up to pageSize (or less if near the end)
          const expectedStudentCount = Math.min(pageSize, Math.max(0, totalCount - from));
          const mockStudents = Array.from({ length: expectedStudentCount }, (_, i) => ({
            id: `student-${from + i}`,
            teacher_id: teacherId,
            first_name: `First${from + i}`,
            last_name: `Last${from + i}`,
            grade_level: 'Grade 1',
            section: 'A',
            age: 7,
            sex: 'M' as const,
            external_id: `STU${from + i}`,
            student_id: `STU${from + i}`,
            is_deleted: false,
            has_completed_assessment: false,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          }));

          // Create a simple mock chain that returns the expected data
          const mockRange = jest.fn().mockResolvedValue({
            data: mockStudents,
            error: null,
          });

          // Setup the mock to return different chains for count vs data queries
          let callCount = 0;
          (supabase.from as jest.Mock).mockImplementation(() => {
            callCount++;
            if (callCount % 2 === 1) {
              // Odd calls are for count
              return {
                select: jest.fn().mockReturnValue({
                  eq: jest.fn().mockReturnValue({
                    eq: jest.fn().mockResolvedValue({
                      count: totalCount,
                      error: null,
                    }),
                  }),
                }),
              };
            } else {
              // Even calls are for data
              return {
                select: jest.fn().mockReturnValue({
                  eq: jest.fn().mockReturnValue({
                    eq: jest.fn().mockReturnValue({
                      order: jest.fn().mockReturnValue({
                        range: mockRange,
                      }),
                    }),
                  }),
                }),
              };
            }
          });

          // Execute the function
          const result = await getStudentsByTeacherPaginated(teacherId, { page, pageSize });

          // Property: The returned students array should not exceed pageSize
          expect(result.students.length).toBeLessThanOrEqual(pageSize);

          // Property: The range parameters should match the pagination calculation
          expect(mockRange).toHaveBeenCalledWith(from, to);

          // Property: The result should indicate if there are more pages
          const hasMore = (from + result.students.length) < totalCount;
          expect(result.hasMore).toBe(hasMore);

          // Property: The total count should be returned correctly
          expect(result.totalCount).toBe(totalCount);

          // Property: If we're past the end, we should get an empty array
          if (from >= totalCount) {
            expect(result.students.length).toBe(0);
          }
        }
      ),
      { numRuns: 10 }
    );
  });

  it('should never return more students than exist in total', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate a page size
        fc.integer({ min: 10, max: 30 }),
        // Generate a page number
        fc.integer({ min: 0, max: 5 }),
        // Generate a total count (can be less than page * pageSize)
        fc.integer({ min: 0, max: 80 }),
        async (pageSize, page, totalCount) => {
          const teacherId = 'test-teacher-id';
          const from = page * pageSize;

          // Calculate how many students should actually be returned
          const expectedCount = Math.max(0, Math.min(pageSize, totalCount - from));
          const mockStudents = Array.from({ length: expectedCount }, (_, i) => ({
            id: `student-${from + i}`,
            teacher_id: teacherId,
            first_name: `First${from + i}`,
            last_name: `Last${from + i}`,
            grade_level: 'Grade 1',
            section: 'A',
            age: 7,
            sex: 'M' as const,
            external_id: `STU${from + i}`,
            student_id: `STU${from + i}`,
            is_deleted: false,
            has_completed_assessment: false,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          }));

          // Create mock chain
          const mockRange = jest.fn().mockResolvedValue({
            data: mockStudents,
            error: null,
          });

          // Setup the mock
          let callCount = 0;
          (supabase.from as jest.Mock).mockImplementation(() => {
            callCount++;
            if (callCount % 2 === 1) {
              return {
                select: jest.fn().mockReturnValue({
                  eq: jest.fn().mockReturnValue({
                    eq: jest.fn().mockResolvedValue({
                      count: totalCount,
                      error: null,
                    }),
                  }),
                }),
              };
            } else {
              return {
                select: jest.fn().mockReturnValue({
                  eq: jest.fn().mockReturnValue({
                    eq: jest.fn().mockReturnValue({
                      order: jest.fn().mockReturnValue({
                        range: mockRange,
                      }),
                    }),
                  }),
                }),
              };
            }
          });

          // Execute the function
          const result = await getStudentsByTeacherPaginated(teacherId, { page, pageSize });

          // Property: Result should never exceed the remaining students
          const remainingStudents = Math.max(0, totalCount - from);
          expect(result.students.length).toBeLessThanOrEqual(remainingStudents);

          // Property: Result should never exceed pageSize
          expect(result.students.length).toBeLessThanOrEqual(pageSize);

          // Property: If requesting beyond available data, should return empty array
          if (from >= totalCount) {
            expect(result.students.length).toBe(0);
            expect(result.hasMore).toBe(false);
          }
        }
      ),
      { numRuns: 10 }
    );
  });
});
