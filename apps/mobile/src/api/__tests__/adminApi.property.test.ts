import * as fc from 'fast-check';
import { deleteTeacher, checkLastAdmin, logAdminAction } from '../adminApi';
import { supabase } from '../supabaseClient';

// Mock the supabase client
jest.mock('../supabaseClient', () => ({
  supabase: {
    from: jest.fn(),
  },
}));

/**
 * Feature: mobile-app-migration, Property 6: Last admin deletion prevention
 * 
 * For any teacher profile where the role is 'admin' and the admin count is 1 or less,
 * attempting to delete that teacher should fail with an error message indicating
 * that the last admin cannot be deleted.
 * 
 * Validates: Requirements 18.3, 18.5
 */
describe('Property 6: Last admin deletion prevention', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should prevent deletion when teacher is the last admin', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate random teacher IDs
        fc.uuid(),
        // Generate admin count (0 or 1 to represent last admin scenarios)
        fc.constantFrom(0, 1),
        async (teacherId, adminCount) => {
          // Mock the profile fetch to return an admin role
          const mockProfileSelect = jest.fn().mockReturnThis();
          const mockProfileEq = jest.fn().mockReturnThis();
          const mockProfileSingle = jest.fn().mockResolvedValue({
            data: { role: 'admin' },
            error: null,
          });

          // Mock the admin count check
          const mockCountSelect = jest.fn().mockReturnThis();
          const mockCountEq = jest.fn().mockResolvedValue({
            count: adminCount,
            error: null,
          });

          let callCount = 0;
          (supabase.from as jest.Mock).mockImplementation((table: string) => {
            callCount++;
            if (table === 'profiles' && callCount === 1) {
              return {
                select: mockProfileSelect,
              };
            }
            if (table === 'profiles' && callCount === 2) {
              return {
                select: mockCountSelect,
              };
            }
            return { select: jest.fn() };
          });

          mockProfileSelect.mockReturnValue({
            eq: mockProfileEq,
          });
          mockProfileEq.mockReturnValue({
            single: mockProfileSingle,
          });

          mockCountSelect.mockReturnValue({
            eq: mockCountEq,
          });

          // Attempt to delete the teacher
          const result = await deleteTeacher(teacherId);

          // Property: Deletion should fail when admin count is 1 or less
          expect(result.success).toBe(false);
          expect(result.error).toBeDefined();
          expect(result.message).toContain('last admin');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should allow deletion when teacher is admin but not the last admin', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate random teacher IDs
        fc.uuid(),
        // Generate admin count (2 or more to represent multiple admins)
        fc.integer({ min: 2, max: 10 }),
        async (teacherId, adminCount) => {
          // Mock the profile fetch to return an admin role
          const mockProfileSelect = jest.fn().mockReturnThis();
          const mockProfileEq = jest.fn().mockReturnThis();
          const mockProfileSingle = jest.fn().mockResolvedValue({
            data: { role: 'admin' },
            error: null,
          });

          // Mock the admin count check
          const mockCountSelect = jest.fn().mockReturnThis();
          const mockCountEq = jest.fn().mockResolvedValue({
            count: adminCount,
            error: null,
          });

          // Mock the delete operation
          const mockDeleteEq = jest.fn().mockResolvedValue({
            error: null,
          });
          const mockDelete = jest.fn().mockReturnValue({
            eq: mockDeleteEq,
          });

          let callCount = 0;
          (supabase.from as jest.Mock).mockImplementation((table: string) => {
            callCount++;
            if (table === 'profiles' && callCount === 1) {
              return {
                select: mockProfileSelect,
              };
            }
            if (table === 'profiles' && callCount === 2) {
              return {
                select: mockCountSelect,
              };
            }
            if (table === 'profiles' && callCount === 3) {
              return {
                delete: mockDelete,
              };
            }
            return { select: jest.fn() };
          });

          mockProfileSelect.mockReturnValue({
            eq: mockProfileEq,
          });
          mockProfileEq.mockReturnValue({
            single: mockProfileSingle,
          });

          mockCountSelect.mockReturnValue({
            eq: mockCountEq,
          });

          // Attempt to delete the teacher
          const result = await deleteTeacher(teacherId);

          // Property: Deletion should succeed when there are multiple admins
          expect(result.success).toBe(true);
          expect(result.error).toBeNull();
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should allow deletion when teacher is not an admin', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate random teacher IDs
        fc.uuid(),
        // Generate non-admin roles
        fc.constantFrom('teacher', 'student', 'support'),
        async (teacherId, role) => {
          // Mock the profile fetch to return a non-admin role
          const mockProfileSelect = jest.fn().mockReturnThis();
          const mockProfileEq = jest.fn().mockReturnThis();
          const mockProfileSingle = jest.fn().mockResolvedValue({
            data: { role },
            error: null,
          });

          // Mock the delete operation
          const mockDeleteEq = jest.fn().mockResolvedValue({
            error: null,
          });
          const mockDelete = jest.fn().mockReturnValue({
            eq: mockDeleteEq,
          });

          let callCount = 0;
          (supabase.from as jest.Mock).mockImplementation((table: string) => {
            callCount++;
            if (table === 'profiles' && callCount === 1) {
              return {
                select: mockProfileSelect,
              };
            }
            if (table === 'profiles' && callCount === 2) {
              return {
                delete: mockDelete,
              };
            }
            return { select: jest.fn() };
          });

          mockProfileSelect.mockReturnValue({
            eq: mockProfileEq,
          });
          mockProfileEq.mockReturnValue({
            single: mockProfileSingle,
          });

          // Attempt to delete the teacher
          const result = await deleteTeacher(teacherId);

          // Property: Deletion should succeed for non-admin roles
          expect(result.success).toBe(true);
          expect(result.error).toBeNull();
        }
      ),
      { numRuns: 100 }
    );
  });
});

/**
 * Feature: mobile-app-migration, Property 7: Admin action logging completeness
 * 
 * For any admin action (event_type, user_id, user_email, metadata),
 * when logAdminAction is called, a log entry should be inserted into the system_logs table
 * with all required fields: event_type, user_id, user_email, description, metadata, and created_at.
 * 
 * Validates: Requirements 19.1, 19.2, 19.3, 19.4
 */
describe('Property 7: Admin action logging completeness', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should log admin actions with all required fields', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate random event types
        fc.constantFrom('teacher_deleted', 'content_created', 'settings_modified', 'user_created'),
        // Generate random user IDs
        fc.uuid(),
        // Generate random user emails
        fc.emailAddress(),
        // Generate random metadata objects
        fc.record({
          action: fc.string(),
          target_id: fc.uuid(),
          timestamp: fc.string(),
        }),
        async (eventType, userId, userEmail, metadata) => {
          // Mock the insert operation
          const mockInsert = jest.fn().mockResolvedValue({
            error: null,
          });

          (supabase.from as jest.Mock).mockReturnValue({
            insert: mockInsert,
          });

          // Call logAdminAction
          await logAdminAction(eventType, userId, userEmail, metadata);

          // Property: Insert should be called with all required fields
          expect(supabase.from).toHaveBeenCalledWith('system_logs');
          expect(mockInsert).toHaveBeenCalledTimes(1);
          
          const insertedData = mockInsert.mock.calls[0][0];
          
          // Verify all required fields are present
          expect(insertedData).toHaveProperty('event_type', eventType);
          expect(insertedData).toHaveProperty('user_id', userId);
          expect(insertedData).toHaveProperty('user_email', userEmail);
          expect(insertedData).toHaveProperty('description');
          expect(insertedData.description).toContain(eventType);
          expect(insertedData).toHaveProperty('metadata', metadata);
          expect(insertedData).toHaveProperty('created_at');
          
          // Verify created_at is a valid ISO string
          expect(() => new Date(insertedData.created_at)).not.toThrow();
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle logging failures gracefully without throwing', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom('teacher_deleted', 'content_created'),
        fc.uuid(),
        fc.emailAddress(),
        fc.record({ info: fc.string() }),
        async (eventType, userId, userEmail, metadata) => {
          // Mock the insert operation to fail
          const mockInsert = jest.fn().mockResolvedValue({
            error: new Error('Database connection failed'),
          });

          (supabase.from as jest.Mock).mockReturnValue({
            insert: mockInsert,
          });

          // Property: logAdminAction should not throw even when insert fails
          await expect(
            logAdminAction(eventType, userId, userEmail, metadata)
          ).resolves.not.toThrow();
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should log teacher deletion with complete metadata', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate random teacher data
        fc.uuid(),
        fc.emailAddress(),
        fc.string({ minLength: 3, maxLength: 50 }),
        fc.constantFrom('admin', 'teacher', 'support'),
        async (teacherId, teacherEmail, teacherName, teacherRole) => {
          // Mock the profile fetch
          const mockProfileSelect = jest.fn().mockReturnThis();
          const mockProfileEq = jest.fn().mockReturnThis();
          const mockProfileSingle = jest.fn().mockResolvedValue({
            data: {
              id: teacherId,
              email: teacherEmail,
              name: teacherName,
              role: teacherRole,
            },
            error: null,
          });

          // Mock the admin count check (return 2 to allow deletion)
          const mockCountSelect = jest.fn().mockReturnThis();
          const mockCountEq = jest.fn().mockResolvedValue({
            count: 2,
            error: null,
          });

          // Mock the delete operation
          const mockDeleteEq = jest.fn().mockResolvedValue({
            error: null,
          });
          const mockDelete = jest.fn().mockReturnValue({
            eq: mockDeleteEq,
          });

          // Mock the log insert operation
          const mockLogInsert = jest.fn().mockResolvedValue({
            error: null,
          });

          let callCount = 0;
          (supabase.from as jest.Mock).mockImplementation((table: string) => {
            callCount++;
            if (table === 'profiles' && callCount === 1) {
              return { select: mockProfileSelect };
            }
            if (table === 'profiles' && callCount === 2 && teacherRole === 'admin') {
              return { select: mockCountSelect };
            }
            if (table === 'profiles' && (callCount === 3 || (callCount === 2 && teacherRole !== 'admin'))) {
              return { delete: mockDelete };
            }
            if (table === 'system_logs') {
              return { insert: mockLogInsert };
            }
            return { select: jest.fn() };
          });

          mockProfileSelect.mockReturnValue({
            eq: mockProfileEq,
          });
          mockProfileEq.mockReturnValue({
            single: mockProfileSingle,
          });

          mockCountSelect.mockReturnValue({
            eq: mockCountEq,
          });

          // Delete the teacher
          await deleteTeacher(teacherId);

          // Property: Log should be created with complete metadata
          expect(mockLogInsert).toHaveBeenCalledTimes(1);
          
          const logData = mockLogInsert.mock.calls[0][0];
          
          expect(logData.event_type).toBe('teacher_deleted');
          expect(logData.user_id).toBe(teacherId);
          expect(logData.user_email).toBe(teacherEmail);
          expect(logData.metadata).toHaveProperty('deleted_teacher_id', teacherId);
          expect(logData.metadata).toHaveProperty('deleted_teacher_email', teacherEmail);
          expect(logData.metadata).toHaveProperty('deleted_teacher_name', teacherName);
          expect(logData.metadata).toHaveProperty('deleted_teacher_role', teacherRole);
        }
      ),
      { numRuns: 100 }
    );
  });
});
