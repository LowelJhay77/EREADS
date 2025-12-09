/**
 * **Feature: assessment-critical-fixes, Property 12: Soft delete behavior**
 * **Validates: Requirements 4.1, 5.1**
 * 
 * Property-based test for soft delete operations.
 * Tests that deletion operations mark records as deleted rather than removing them from database.
 */

import fc from 'fast-check';
import { softDeleteStudentWithAudit, softDeleteAssessmentWithAudit } from '../trashService';
import { supabase } from '../supabaseClient';

// Mock supabase client
jest.mock('../supabaseClient', () => ({
  supabase: {
    from: jest.fn(() => ({
      update: jest.fn(() => ({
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
const studentIdGenerator = fc.string({ minLength: 1, maxLength: 50 });
const assessmentIdGenerator = fc.string({ minLength: 1, maxLength: 50 });

describe('Soft Delete Behavior Property Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('Student soft delete marks record as deleted without removal', async () => {
    await fc.assert(
      fc.asyncProperty(
        studentIdGenerator,
        async (studentId) => {
          const mockUpdate = jest.fn(() => ({
            eq: jest.fn(() => Promise.resolve({ data: null, error: null }))
          }));
          
          const mockFrom = jest.fn(() => ({
            update: mockUpdate
          }));
          
          (supabase.from as jest.Mock).mockImplementation(mockFrom);

          const { error } = await softDeleteStudentWithAudit(studentId);

          // Should not return error for valid operation
          expect(error).toBeNull();

          // Should call update on both assessments and students tables
          expect(mockFrom).toHaveBeenCalledWith('assessments');
          expect(mockFrom).toHaveBeenCalledWith('students');

          // Should call update with soft delete fields
          expect(mockUpdate).toHaveBeenCalledWith(
            expect.objectContaining({
              is_deleted: true,
              deleted_at: expect.any(String),
              deleted_by: 'test-user-id'
            })
          );
        }
      ),
      { numRuns: 100 }
    );
  });

  test('Assessment soft delete marks record as deleted without removal', async () => {
    await fc.assert(
      fc.asyncProperty(
        assessmentIdGenerator,
        async (assessmentId) => {
          const mockUpdate = jest.fn(() => ({
            eq: jest.fn(() => Promise.resolve({ data: null, error: null }))
          }));
          
          const mockFrom = jest.fn(() => ({
            update: mockUpdate
          }));
          
          (supabase.from as jest.Mock).mockImplementation(mockFrom);

          const { error } = await softDeleteAssessmentWithAudit(assessmentId);

          // Should not return error for valid operation
          expect(error).toBeNull();

          // Should call update on assessments table
          expect(mockFrom).toHaveBeenCalledWith('assessments');

          // Should call update with soft delete fields
          expect(mockUpdate).toHaveBeenCalledWith(
            expect.objectContaining({
              is_deleted: true,
              deleted_at: expect.any(String),
              deleted_by: 'test-user-id'
            })
          );
        }
      ),
      { numRuns: 100 }
    );
  });

  test('Soft delete operations preserve audit trail', async () => {
    await fc.assert(
      fc.asyncProperty(
        studentIdGenerator,
        async (studentId) => {
          const mockUpdate = jest.fn(() => ({
            eq: jest.fn(() => Promise.resolve({ data: null, error: null }))
          }));
          
          const mockFrom = jest.fn(() => ({
            update: mockUpdate
          }));
          
          (supabase.from as jest.Mock).mockImplementation(mockFrom);

          const beforeTime = new Date().toISOString();
          const { error } = await softDeleteStudentWithAudit(studentId);
          const afterTime = new Date().toISOString();

          expect(error).toBeNull();

          // Verify audit trail fields are set
          const updateCall = mockUpdate.mock.calls[0][0];
          expect(updateCall).toHaveProperty('is_deleted', true);
          expect(updateCall).toHaveProperty('deleted_at');
          expect(updateCall).toHaveProperty('deleted_by', 'test-user-id');

          // Verify deleted_at timestamp is reasonable
          const deletedAt = new Date(updateCall.deleted_at);
          const beforeDate = new Date(beforeTime);
          const afterDate = new Date(afterTime);
          expect(deletedAt.getTime()).toBeGreaterThanOrEqual(beforeDate.getTime());
          expect(deletedAt.getTime()).toBeLessThanOrEqual(afterDate.getTime());
        }
      ),
      { numRuns: 100 }
    );
  });

  test('Soft delete never calls database delete operations', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.oneof(studentIdGenerator, assessmentIdGenerator),
        fc.boolean(), // true for student, false for assessment
        async (recordId, isStudent) => {
          const mockDelete = jest.fn();
          const mockUpdate = jest.fn(() => ({
            eq: jest.fn(() => Promise.resolve({ data: null, error: null }))
          }));
          
          const mockFrom = jest.fn(() => ({
            update: mockUpdate,
            delete: mockDelete
          }));
          
          (supabase.from as jest.Mock).mockImplementation(mockFrom);

          if (isStudent) {
            await softDeleteStudentWithAudit(recordId);
          } else {
            await softDeleteAssessmentWithAudit(recordId);
          }

          // Should never call delete method
          expect(mockDelete).not.toHaveBeenCalled();
          
          // Should only call update method
          expect(mockUpdate).toHaveBeenCalled();
        }
      ),
      { numRuns: 100 }
    );
  });
});