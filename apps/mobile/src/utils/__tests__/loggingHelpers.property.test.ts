import * as fc from 'fast-check';
import { logActivity, USER_LOGIN, USER_LOGOUT, STUDENT_CREATED, STUDENT_UPDATED, STUDENT_DELETED, ASSESSMENT_COMPLETED, STORY_CREATED, STORY_UPDATED, STORY_DELETED } from '../loggingHelpers';
import { supabase } from '../../api/supabaseClient';

// Mock the supabase client
jest.mock('../../api/supabaseClient', () => ({
  supabase: {
    from: jest.fn(),
  },
}));

/**
 * Feature: mobile-app-migration, Property 12: Comprehensive activity logging
 * 
 * For any system activity (login, logout, student operations, assessments, story operations),
 * when logActivity is called, a log entry should be inserted into the system_logs table
 * with all required fields: actor_id, event_type, description, metadata, and created_at.
 * 
 * Validates: Requirements 21.1, 21.2, 21.3, 21.4, 21.5, 21.6, 21.7, 21.8, 21.9, 21.10
 */
describe('Property 12: Comprehensive activity logging', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should log all activity types with required fields', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate random event types covering all activity categories
        fc.constantFrom(
          USER_LOGIN,
          USER_LOGOUT,
          STUDENT_CREATED,
          STUDENT_UPDATED,
          STUDENT_DELETED,
          ASSESSMENT_COMPLETED,
          STORY_CREATED,
          STORY_UPDATED,
          STORY_DELETED
        ),
        // Generate random actor IDs
        fc.uuid(),
        // Generate random descriptions
        fc.string({ minLength: 5, maxLength: 200 }),
        // Generate random metadata objects
        fc.record({
          action: fc.string(),
          target_id: fc.uuid(),
          timestamp: fc.string(),
        }),
        async (eventType, actorId, description, metadata) => {
          // Mock the insert operation
          const mockInsert = jest.fn().mockResolvedValue({
            error: null,
          });

          (supabase.from as jest.Mock).mockReturnValue({
            insert: mockInsert,
          });

          // Call logActivity
          await logActivity(eventType, actorId, description, metadata);

          // Property: Insert should be called with all required fields
          expect(supabase.from).toHaveBeenCalledWith('system_logs');
          expect(mockInsert).toHaveBeenCalledTimes(1);
          
          const insertedData = mockInsert.mock.calls[0][0];
          
          // Verify all required fields are present
          expect(insertedData).toHaveProperty('event_type', eventType);
          expect(insertedData).toHaveProperty('actor_id', actorId);
          expect(insertedData).toHaveProperty('description', description);
          expect(insertedData).toHaveProperty('metadata', metadata);
          expect(insertedData).toHaveProperty('created_at');
          
          // Verify created_at is a valid ISO string
          expect(() => new Date(insertedData.created_at)).not.toThrow();
          expect(new Date(insertedData.created_at).toISOString()).toBe(insertedData.created_at);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should log user authentication events with appropriate metadata', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(USER_LOGIN, USER_LOGOUT),
        fc.uuid(),
        fc.emailAddress(),
        fc.constantFrom('admin', 'teacher', 'student', 'support'),
        async (eventType, userId, email, role) => {
          const description = eventType === USER_LOGIN 
            ? `User logged in: ${email}`
            : `User logged out: ${email}`;
          
          const metadata = eventType === USER_LOGIN
            ? { email, role, device_info: 'mobile' }
            : { email, session_duration: 3600 };

          // Mock the insert operation
          const mockInsert = jest.fn().mockResolvedValue({
            error: null,
          });

          (supabase.from as jest.Mock).mockReturnValue({
            insert: mockInsert,
          });

          // Call logActivity
          await logActivity(eventType, userId, description, metadata);

          // Property: Authentication events should include email in metadata
          const insertedData = mockInsert.mock.calls[0][0];
          expect(insertedData.event_type).toBe(eventType);
          expect(insertedData.actor_id).toBe(userId);
          expect(insertedData.metadata).toHaveProperty('email', email);
          
          if (eventType === USER_LOGIN) {
            expect(insertedData.metadata).toHaveProperty('role');
          } else {
            expect(insertedData.metadata).toHaveProperty('session_duration');
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should log student operations with student details', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(STUDENT_CREATED, STUDENT_UPDATED, STUDENT_DELETED),
        fc.uuid(), // teacherId
        fc.string({ minLength: 3, maxLength: 50 }), // studentName
        fc.uuid(), // studentId
        fc.integer({ min: 1, max: 6 }).map(String), // yearLevel
        async (eventType, teacherId, studentName, studentId, yearLevel) => {
          const description = `${eventType.replace('_', ' ')}: ${studentName}`;
          
          const metadata: any = {
            student_name: studentName,
            student_id: studentId,
          };

          if (eventType === STUDENT_CREATED) {
            metadata.year_level = yearLevel;
          } else if (eventType === STUDENT_UPDATED) {
            metadata.changed_fields = ['name', 'year_level'];
          }

          // Mock the insert operation
          const mockInsert = jest.fn().mockResolvedValue({
            error: null,
          });

          (supabase.from as jest.Mock).mockReturnValue({
            insert: mockInsert,
          });

          // Call logActivity
          await logActivity(eventType, teacherId, description, metadata);

          // Property: Student operations should include student_name and student_id
          const insertedData = mockInsert.mock.calls[0][0];
          expect(insertedData.event_type).toBe(eventType);
          expect(insertedData.actor_id).toBe(teacherId);
          expect(insertedData.metadata).toHaveProperty('student_name', studentName);
          expect(insertedData.metadata).toHaveProperty('student_id', studentId);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should log assessment completion with performance metrics', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(), // teacherId
        fc.string({ minLength: 3, maxLength: 50 }), // studentName
        fc.string({ minLength: 5, maxLength: 100 }), // storyTitle
        fc.float({ min: 0, max: 100 }), // accuracy
        fc.integer({ min: 10, max: 200 }), // wpm
        fc.integer({ min: 30, max: 600 }), // duration
        async (teacherId, studentName, storyTitle, accuracy, wpm, duration) => {
          const description = `Assessment completed for ${studentName}`;
          const metadata = {
            student_name: studentName,
            story_title: storyTitle,
            accuracy: accuracy,
            wpm: wpm,
            duration: duration,
          };

          // Mock the insert operation
          const mockInsert = jest.fn().mockResolvedValue({
            error: null,
          });

          (supabase.from as jest.Mock).mockReturnValue({
            insert: mockInsert,
          });

          // Call logActivity
          await logActivity(ASSESSMENT_COMPLETED, teacherId, description, metadata);

          // Property: Assessment logs should include student_name, story_title, and accuracy
          const insertedData = mockInsert.mock.calls[0][0];
          expect(insertedData.event_type).toBe(ASSESSMENT_COMPLETED);
          expect(insertedData.actor_id).toBe(teacherId);
          expect(insertedData.metadata).toHaveProperty('student_name', studentName);
          expect(insertedData.metadata).toHaveProperty('story_title', storyTitle);
          expect(insertedData.metadata).toHaveProperty('accuracy', accuracy);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should log story operations with story details', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(STORY_CREATED, STORY_UPDATED, STORY_DELETED),
        fc.uuid(), // teacherId
        fc.string({ minLength: 5, maxLength: 100 }), // storyTitle
        fc.integer({ min: 1, max: 6 }).map(String), // gradeLevel
        fc.boolean(), // isGlobal
        async (eventType, teacherId, storyTitle, gradeLevel, isGlobal) => {
          const description = `${eventType.replace('_', ' ')}: ${storyTitle}`;
          
          const metadata: any = {
            story_title: storyTitle,
            grade_level: gradeLevel,
          };

          if (eventType === STORY_CREATED) {
            metadata.is_global = isGlobal;
          } else if (eventType === STORY_UPDATED) {
            metadata.changed_fields = ['content', 'language', 'grade_level'];
          }

          // Mock the insert operation
          const mockInsert = jest.fn().mockResolvedValue({
            error: null,
          });

          (supabase.from as jest.Mock).mockReturnValue({
            insert: mockInsert,
          });

          // Call logActivity
          await logActivity(eventType, teacherId, description, metadata);

          // Property: Story operations should include story_title and grade_level
          const insertedData = mockInsert.mock.calls[0][0];
          expect(insertedData.event_type).toBe(eventType);
          expect(insertedData.actor_id).toBe(teacherId);
          expect(insertedData.metadata).toHaveProperty('story_title', storyTitle);
          expect(insertedData.metadata).toHaveProperty('grade_level', gradeLevel);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle logging failures gracefully without throwing', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(USER_LOGIN, STUDENT_CREATED, ASSESSMENT_COMPLETED, STORY_CREATED),
        fc.uuid(),
        fc.string({ minLength: 5, maxLength: 100 }),
        fc.record({ info: fc.string() }),
        async (eventType, actorId, description, metadata) => {
          // Mock the insert operation to fail
          const mockInsert = jest.fn().mockResolvedValue({
            error: new Error('Database connection failed'),
          });

          (supabase.from as jest.Mock).mockReturnValue({
            insert: mockInsert,
          });

          // Property: logActivity should not throw even when insert fails
          await expect(
            logActivity(eventType, actorId, description, metadata)
          ).resolves.not.toThrow();
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should maintain consistent timestamp format across all log entries', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(
          USER_LOGIN,
          USER_LOGOUT,
          STUDENT_CREATED,
          ASSESSMENT_COMPLETED,
          STORY_CREATED
        ),
        fc.uuid(),
        fc.string({ minLength: 5, maxLength: 100 }),
        fc.record({ data: fc.string() }),
        async (eventType, actorId, description, metadata) => {
          // Mock the insert operation
          const mockInsert = jest.fn().mockResolvedValue({
            error: null,
          });

          (supabase.from as jest.Mock).mockReturnValue({
            insert: mockInsert,
          });

          // Call logActivity
          await logActivity(eventType, actorId, description, metadata);

          // Property: created_at should be a valid ISO 8601 timestamp
          const insertedData = mockInsert.mock.calls[0][0];
          const timestamp = insertedData.created_at;
          
          // Verify it's a valid date
          const date = new Date(timestamp);
          expect(date.toString()).not.toBe('Invalid Date');
          
          // Verify it's in ISO format
          expect(timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
          
          // Verify it can be parsed back to the same value
          expect(date.toISOString()).toBe(timestamp);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should preserve metadata structure without modification', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(STUDENT_CREATED, ASSESSMENT_COMPLETED, STORY_CREATED),
        fc.uuid(),
        fc.string({ minLength: 5, maxLength: 100 }),
        // Generate complex nested metadata
        fc.record({
          simple_field: fc.string(),
          numeric_field: fc.integer(),
          boolean_field: fc.boolean(),
          nested_object: fc.record({
            inner_field: fc.string(),
            inner_number: fc.integer(),
          }),
          array_field: fc.array(fc.string(), { maxLength: 5 }),
        }),
        async (eventType, actorId, description, metadata) => {
          // Mock the insert operation
          const mockInsert = jest.fn().mockResolvedValue({
            error: null,
          });

          (supabase.from as jest.Mock).mockReturnValue({
            insert: mockInsert,
          });

          // Call logActivity
          await logActivity(eventType, actorId, description, metadata);

          // Property: Metadata should be stored exactly as provided
          const insertedData = mockInsert.mock.calls[0][0];
          expect(insertedData.metadata).toEqual(metadata);
          
          // Verify nested structures are preserved
          if (metadata.nested_object) {
            expect(insertedData.metadata.nested_object).toEqual(metadata.nested_object);
          }
          if (metadata.array_field) {
            expect(insertedData.metadata.array_field).toEqual(metadata.array_field);
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});
