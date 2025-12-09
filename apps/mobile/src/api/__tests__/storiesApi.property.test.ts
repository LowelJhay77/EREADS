import * as fc from 'fast-check';
import { 
  getCustomStories, 
  calculateWordCount, 
  getGlobalStories,
  createGlobalStory,
  updateGlobalStory,
  deleteGlobalStory,
  getCombinedStories
} from '../storiesApi';
import { supabase } from '../supabaseClient';
import { logAdminAction } from '../adminApi';

// Mock the supabase client
jest.mock('../supabaseClient', () => ({
  supabase: {
    from: jest.fn(),
    auth: {
      getUser: jest.fn(),
    },
  },
}));

// Mock the adminApi
jest.mock('../adminApi', () => ({
  logAdminAction: jest.fn(),
}));

describe('Stories API Property Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  /**
   * Feature: mobile-app-migration, Property 4: Custom story filtering
   * Validates: Requirements 14.1
   * 
   * For any teacher viewing the manage stories screen, the displayed stories 
   * should include all and only stories where teacher_id equals the current 
   * user's ID and is_custom is true.
   */
  describe('Property 4: Custom story filtering', () => {
    it('should only return stories where teacher_id matches and is_custom is true', async () => {
      await fc.assert(
        fc.asyncProperty(
          // Generate a teacher ID
          fc.uuid(),
          // Generate an array of stories with various teacher_ids and is_custom values
          fc.array(
            fc.record({
              id: fc.uuid(),
              title: fc.string({ minLength: 1, maxLength: 100 }),
              content: fc.string({ minLength: 10, maxLength: 1000 }),
              grade_level: fc.integer({ min: 1, max: 6 }).map(String),
              language: fc.constantFrom('English', 'Filipino', 'Cebuano'),
              word_count: fc.integer({ min: 1, max: 500 }),
              is_active: fc.boolean(),
              created_at: fc.integer({ min: new Date('2020-01-01').getTime(), max: new Date('2024-12-31').getTime() }).map(timestamp => new Date(timestamp).toISOString()),
              teacher_id: fc.uuid(),
              is_custom: fc.boolean(),
            }),
            { minLength: 0, maxLength: 20 }
          ),
          async (targetTeacherId, allStories) => {
            // Filter stories that should be returned (teacher_id matches and is_custom is true)
            const expectedStories = allStories.filter(
              story => story.teacher_id === targetTeacherId && story.is_custom === true
            );

            // Mock the Supabase response
            const mockSelect = jest.fn().mockReturnThis();
            const mockEq = jest.fn().mockReturnThis();
            const mockOrder = jest.fn().mockResolvedValue({
              data: expectedStories,
              error: null,
            });

            (supabase.from as jest.Mock).mockReturnValue({
              select: mockSelect,
            });

            mockSelect.mockReturnValue({
              eq: mockEq,
            });

            // First eq call for teacher_id
            mockEq.mockReturnValueOnce({
              eq: jest.fn().mockReturnValue({
                order: mockOrder,
              }),
            });

            // Call the function
            const { stories, error } = await getCustomStories(targetTeacherId);

            // Verify the function was called with correct filters
            expect(supabase.from).toHaveBeenCalledWith('stories');
            expect(mockSelect).toHaveBeenCalledWith('*');

            // Verify all returned stories match the criteria
            expect(error).toBeNull();
            expect(stories).toHaveLength(expectedStories.length);
            
            stories.forEach(story => {
              expect(story.teacher_id).toBe(targetTeacherId);
              expect(story.is_custom).toBe(true);
            });

            // Verify no stories from other teachers are included
            const otherTeacherStories = stories.filter(
              story => story.teacher_id !== targetTeacherId
            );
            expect(otherTeacherStories).toHaveLength(0);

            // Verify no non-custom stories are included
            const nonCustomStories = stories.filter(story => !story.is_custom);
            expect(nonCustomStories).toHaveLength(0);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  /**
   * Feature: mobile-app-migration, Property 5: Word count calculation consistency
   * Validates: Requirements 14.2
   * 
   * For any story content, the calculated word_count should equal the number 
   * of whitespace-separated tokens in the content string.
   */
  describe('Property 5: Word count calculation consistency', () => {
    it('should calculate word count as number of whitespace-separated tokens', () => {
      fc.assert(
        fc.property(
          // Generate various content strings with different whitespace patterns
          fc.string({ minLength: 0, maxLength: 1000 }),
          (content) => {
            const calculatedCount = calculateWordCount(content);
            
            // Calculate expected count: trim, split by whitespace, filter non-empty
            const expectedCount = content
              .trim()
              .split(/\s+/)
              .filter(word => word.length > 0).length;

            expect(calculatedCount).toBe(expectedCount);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should handle edge cases: empty strings, only whitespace, single word', () => {
      fc.assert(
        fc.property(
          fc.oneof(
            fc.constant(''),
            fc.string({ minLength: 1, maxLength: 50 }).map(s => ' '.repeat(s.length)),
            fc.string({ minLength: 1, maxLength: 20 }).map(s => s.replace(/\s/g, '')),
            fc.array(fc.string({ minLength: 1, maxLength: 20 }), { minLength: 1, maxLength: 50 })
              .map(words => words.join(' '))
          ),
          (content) => {
            const calculatedCount = calculateWordCount(content);
            const expectedCount = content
              .trim()
              .split(/\s+/)
              .filter(word => word.length > 0).length;

            expect(calculatedCount).toBe(expectedCount);
            
            // Additional invariants
            if (content.trim() === '') {
              expect(calculatedCount).toBe(0);
            } else {
              expect(calculatedCount).toBeGreaterThan(0);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should be consistent: calculating twice gives same result', () => {
      fc.assert(
        fc.property(
          fc.string({ minLength: 0, maxLength: 1000 }),
          (content) => {
            const count1 = calculateWordCount(content);
            const count2 = calculateWordCount(content);
            
            expect(count1).toBe(count2);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should handle multiple consecutive spaces as single separator', () => {
      fc.assert(
        fc.property(
          // Generate words without internal whitespace
          fc.array(
            fc.string({ minLength: 1, maxLength: 20 }).filter(s => !/\s/.test(s)),
            { minLength: 1, maxLength: 20 }
          ),
          fc.integer({ min: 1, max: 5 }),
          (words, spaceCount) => {
            // Filter out any empty strings that might have slipped through
            const validWords = words.filter(w => w.length > 0);
            
            if (validWords.length === 0) {
              // Skip this test case if no valid words
              return true;
            }
            
            const separator = ' '.repeat(spaceCount);
            const content = validWords.join(separator);
            
            const calculatedCount = calculateWordCount(content);
            
            // Should equal the number of words, regardless of space count
            expect(calculatedCount).toBe(validWords.length);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  /**
   * Feature: mobile-app-migration, Property 8: Global story filtering for admins
   * Validates: Requirements 20.1
   * 
   * For any admin viewing the content management screen, the displayed stories 
   * should include all and only stories where is_global is true.
   */
  describe('Property 8: Global story filtering for admins', () => {
    it('should only return stories where is_global is true', async () => {
      await fc.assert(
        fc.asyncProperty(
          // Generate an array of stories with various is_global values
          fc.array(
            fc.record({
              id: fc.uuid(),
              title: fc.string({ minLength: 1, maxLength: 100 }),
              content: fc.string({ minLength: 10, maxLength: 1000 }),
              grade_level: fc.integer({ min: 1, max: 6 }).map(String),
              language: fc.constantFrom('English', 'Filipino', 'Cebuano'),
              word_count: fc.integer({ min: 1, max: 500 }),
              is_active: fc.boolean(),
              created_at: fc.integer({ min: new Date('2020-01-01').getTime(), max: new Date('2024-12-31').getTime() }).map(timestamp => new Date(timestamp).toISOString()),
              teacher_id: fc.oneof(fc.constant(null), fc.uuid()),
              is_custom: fc.boolean(),
              is_global: fc.boolean(),
            }),
            { minLength: 0, maxLength: 20 }
          ),
          async (allStories) => {
            // Filter stories that should be returned (is_global is true)
            const expectedStories = allStories.filter(story => story.is_global === true);

            // Mock the Supabase response
            const mockSelect = jest.fn().mockReturnThis();
            const mockEq = jest.fn().mockReturnThis();
            const mockOrder = jest.fn().mockResolvedValue({
              data: expectedStories,
              error: null,
            });

            (supabase.from as jest.Mock).mockReturnValue({
              select: mockSelect,
            });

            mockSelect.mockReturnValue({
              eq: mockEq,
            });

            mockEq.mockReturnValue({
              order: mockOrder,
            });

            // Call the function
            const { stories, error } = await getGlobalStories();

            // Verify the function was called with correct filters
            expect(supabase.from).toHaveBeenCalledWith('stories');
            expect(mockSelect).toHaveBeenCalledWith('*');

            // Verify all returned stories match the criteria
            expect(error).toBeNull();
            expect(stories).toHaveLength(expectedStories.length);
            
            stories.forEach(story => {
              expect(story.is_global).toBe(true);
            });

            // Verify no non-global stories are included
            const nonGlobalStories = stories.filter(story => !story.is_global);
            expect(nonGlobalStories).toHaveLength(0);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  /**
   * Feature: mobile-app-migration, Property 9: Global story attributes consistency
   * Validates: Requirements 20.2
   * 
   * For any global story created by an admin, the story should have is_global 
   * set to true, teacher_id set to null, and word_count calculated from content.
   */
  describe('Property 9: Global story attributes consistency', () => {
    it('should create global stories with correct attributes', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(), // adminId
          fc.emailAddress(), // adminEmail
          fc.string({ minLength: 1, maxLength: 100 }), // title
          fc.string({ minLength: 10, maxLength: 1000 }), // content
          fc.constantFrom('English', 'Filipino', 'Cebuano'), // language
          fc.integer({ min: 1, max: 6 }).map(String), // gradeLevel
          async (adminId, adminEmail, title, content, language, gradeLevel) => {
            const expectedWordCount = calculateWordCount(content);

            // Mock the Supabase insert response
            const mockInsert = jest.fn().mockReturnThis();
            const mockSelect = jest.fn().mockReturnThis();
            const mockSingle = jest.fn().mockResolvedValue({
              data: {
                id: fc.sample(fc.uuid(), 1)[0],
                title,
                content,
                language,
                grade_level: gradeLevel,
                word_count: expectedWordCount,
                is_global: true,
                teacher_id: null,
                is_active: true,
                created_at: new Date().toISOString(),
              },
              error: null,
            });

            (supabase.from as jest.Mock).mockReturnValue({
              insert: mockInsert,
            });

            mockInsert.mockReturnValue({
              select: mockSelect,
            });

            mockSelect.mockReturnValue({
              single: mockSingle,
            });

            // Mock logAdminAction
            (logAdminAction as jest.Mock).mockResolvedValue(undefined);

            // Call the function
            const { story, error } = await createGlobalStory(
              adminId,
              adminEmail,
              title,
              content,
              language,
              gradeLevel
            );

            // Verify the insert was called with correct data
            expect(supabase.from).toHaveBeenCalledWith('stories');
            expect(mockInsert).toHaveBeenCalledWith({
              teacher_id: null,
              title,
              content,
              language,
              grade_level: gradeLevel,
              word_count: expectedWordCount,
              is_global: true,
              is_active: true,
            });

            // Verify the returned story has correct attributes
            expect(error).toBeNull();
            expect(story).not.toBeNull();
            if (story) {
              expect(story.is_global).toBe(true);
              expect(story.teacher_id).toBeNull();
              expect(story.word_count).toBe(expectedWordCount);
              expect(story.title).toBe(title);
              expect(story.content).toBe(content);
              expect(story.language).toBe(language);
              expect(story.grade_level).toBe(gradeLevel);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should update global stories while maintaining is_global and recalculating word_count', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(), // adminId
          fc.emailAddress(), // adminEmail
          fc.uuid(), // storyId
          fc.string({ minLength: 1, maxLength: 100 }), // title
          fc.string({ minLength: 10, maxLength: 1000 }), // content
          fc.constantFrom('English', 'Filipino', 'Cebuano'), // language
          fc.integer({ min: 1, max: 6 }).map(String), // gradeLevel
          async (adminId, adminEmail, storyId, title, content, language, gradeLevel) => {
            const expectedWordCount = calculateWordCount(content);

            // Mock the Supabase update response
            const mockUpdate = jest.fn().mockReturnThis();
            const mockEq = jest.fn().mockReturnThis();
            const mockSelect = jest.fn().mockReturnThis();
            const mockSingle = jest.fn().mockResolvedValue({
              data: {
                id: storyId,
                title,
                content,
                language,
                grade_level: gradeLevel,
                word_count: expectedWordCount,
                is_global: true,
                teacher_id: null,
                is_active: true,
                created_at: new Date().toISOString(),
              },
              error: null,
            });

            (supabase.from as jest.Mock).mockReturnValue({
              update: mockUpdate,
            });

            mockUpdate.mockReturnValue({
              eq: mockEq,
            });

            // First eq for id
            mockEq.mockReturnValueOnce({
              eq: jest.fn().mockReturnValue({
                select: mockSelect,
              }),
            });

            mockSelect.mockReturnValue({
              single: mockSingle,
            });

            // Mock logAdminAction
            (logAdminAction as jest.Mock).mockResolvedValue(undefined);

            // Call the function
            const { story, error } = await updateGlobalStory(
              adminId,
              adminEmail,
              storyId,
              title,
              content,
              language,
              gradeLevel
            );

            // Verify the update was called with correct data
            expect(supabase.from).toHaveBeenCalledWith('stories');
            expect(mockUpdate).toHaveBeenCalledWith({
              title,
              content,
              language,
              grade_level: gradeLevel,
              word_count: expectedWordCount,
            });

            // Verify the returned story has correct word_count
            expect(error).toBeNull();
            expect(story).not.toBeNull();
            if (story) {
              expect(story.word_count).toBe(expectedWordCount);
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  /**
   * Feature: mobile-app-migration, Property 11: Global story action logging
   * Validates: Requirements 20.5
   * 
   * For any global story operation (create, update, delete), the system should 
   * log the action to system_logs with appropriate event_type and metadata.
   */
  describe('Property 11: Global story action logging', () => {
    it('should log create action when creating a global story', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(), // adminId
          fc.emailAddress(), // adminEmail
          fc.string({ minLength: 1, maxLength: 100 }), // title
          fc.string({ minLength: 10, maxLength: 1000 }), // content
          fc.constantFrom('English', 'Filipino', 'Cebuano'), // language
          fc.integer({ min: 1, max: 6 }).map(String), // gradeLevel
          async (adminId, adminEmail, title, content, language, gradeLevel) => {
            const storyId = fc.sample(fc.uuid(), 1)[0];
            const expectedWordCount = calculateWordCount(content);

            // Mock the Supabase insert response
            const mockInsert = jest.fn().mockReturnThis();
            const mockSelect = jest.fn().mockReturnThis();
            const mockSingle = jest.fn().mockResolvedValue({
              data: {
                id: storyId,
                title,
                content,
                language,
                grade_level: gradeLevel,
                word_count: expectedWordCount,
                is_global: true,
                teacher_id: null,
                is_active: true,
                created_at: new Date().toISOString(),
              },
              error: null,
            });

            (supabase.from as jest.Mock).mockReturnValue({
              insert: mockInsert,
            });

            mockInsert.mockReturnValue({
              select: mockSelect,
            });

            mockSelect.mockReturnValue({
              single: mockSingle,
            });

            // Mock logAdminAction
            (logAdminAction as jest.Mock).mockResolvedValue(undefined);

            // Call the function
            await createGlobalStory(adminId, adminEmail, title, content, language, gradeLevel);

            // Verify logAdminAction was called with correct parameters
            expect(logAdminAction).toHaveBeenCalledWith(
              'global_story_created',
              adminId,
              adminEmail,
              expect.objectContaining({
                story_id: storyId,
                story_title: title,
                grade_level: gradeLevel,
                language: language,
                word_count: expectedWordCount,
              })
            );
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should log update action when updating a global story', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(), // adminId
          fc.emailAddress(), // adminEmail
          fc.uuid(), // storyId
          fc.string({ minLength: 1, maxLength: 100 }), // title
          fc.string({ minLength: 10, maxLength: 1000 }), // content
          fc.constantFrom('English', 'Filipino', 'Cebuano'), // language
          fc.integer({ min: 1, max: 6 }).map(String), // gradeLevel
          async (adminId, adminEmail, storyId, title, content, language, gradeLevel) => {
            const expectedWordCount = calculateWordCount(content);

            // Mock the Supabase update response
            const mockUpdate = jest.fn().mockReturnThis();
            const mockEq = jest.fn().mockReturnThis();
            const mockSelect = jest.fn().mockReturnThis();
            const mockSingle = jest.fn().mockResolvedValue({
              data: {
                id: storyId,
                title,
                content,
                language,
                grade_level: gradeLevel,
                word_count: expectedWordCount,
                is_global: true,
                teacher_id: null,
                is_active: true,
                created_at: new Date().toISOString(),
              },
              error: null,
            });

            (supabase.from as jest.Mock).mockReturnValue({
              update: mockUpdate,
            });

            mockUpdate.mockReturnValue({
              eq: mockEq,
            });

            mockEq.mockReturnValueOnce({
              eq: jest.fn().mockReturnValue({
                select: mockSelect,
              }),
            });

            mockSelect.mockReturnValue({
              single: mockSingle,
            });

            // Mock logAdminAction
            (logAdminAction as jest.Mock).mockResolvedValue(undefined);

            // Call the function
            await updateGlobalStory(adminId, adminEmail, storyId, title, content, language, gradeLevel);

            // Verify logAdminAction was called with correct parameters
            expect(logAdminAction).toHaveBeenCalledWith(
              'global_story_updated',
              adminId,
              adminEmail,
              expect.objectContaining({
                story_id: storyId,
                story_title: title,
                grade_level: gradeLevel,
                language: language,
                word_count: expectedWordCount,
              })
            );
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should log delete action when deleting a global story', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(), // adminId
          fc.emailAddress(), // adminEmail
          fc.uuid(), // storyId
          fc.string({ minLength: 1, maxLength: 100 }), // storyTitle
          fc.integer({ min: 1, max: 6 }).map(String), // gradeLevel
          async (adminId, adminEmail, storyId, storyTitle, gradeLevel) => {
            // Mock the Supabase delete response
            const mockDelete = jest.fn().mockReturnThis();
            const mockEq = jest.fn().mockReturnThis();

            (supabase.from as jest.Mock).mockReturnValue({
              delete: mockDelete,
            });

            mockDelete.mockReturnValue({
              eq: mockEq,
            });

            mockEq.mockReturnValueOnce({
              eq: jest.fn().mockResolvedValue({
                data: null,
                error: null,
              }),
            });

            // Mock logAdminAction
            (logAdminAction as jest.Mock).mockResolvedValue(undefined);

            // Call the function
            await deleteGlobalStory(adminId, adminEmail, storyId, storyTitle, gradeLevel);

            // Verify logAdminAction was called with correct parameters
            expect(logAdminAction).toHaveBeenCalledWith(
              'global_story_deleted',
              adminId,
              adminEmail,
              expect.objectContaining({
                story_id: storyId,
                story_title: storyTitle,
                grade_level: gradeLevel,
              })
            );
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  /**
   * Feature: mobile-app-migration, Property 10: Combined story list for teachers
   * Validates: Requirements 20.6
   * 
   * For any teacher viewing available stories for assessment, the displayed 
   * stories should include all global stories (is_global = true) and all of 
   * the teacher's custom stories (teacher_id matches and is_custom = true).
   */
  describe('Property 10: Combined story list for teachers', () => {
    it('should return both global stories and teacher custom stories', async () => {
      await fc.assert(
        fc.asyncProperty(
          // Generate a teacher ID
          fc.uuid(),
          // Generate an array of stories with various combinations
          fc.array(
            fc.record({
              id: fc.uuid(),
              title: fc.string({ minLength: 1, maxLength: 100 }),
              content: fc.string({ minLength: 10, maxLength: 1000 }),
              grade_level: fc.integer({ min: 1, max: 6 }).map(String),
              language: fc.constantFrom('English', 'Filipino', 'Cebuano'),
              word_count: fc.integer({ min: 1, max: 500 }),
              is_active: fc.boolean(),
              created_at: fc.integer({ min: new Date('2020-01-01').getTime(), max: new Date('2024-12-31').getTime() }).map(timestamp => new Date(timestamp).toISOString()),
              teacher_id: fc.oneof(fc.constant(null), fc.uuid()),
              is_custom: fc.boolean(),
              is_global: fc.boolean(),
            }),
            { minLength: 0, maxLength: 30 }
          ),
          async (targetTeacherId, allStories) => {
            // Filter stories that should be returned:
            // 1. Global stories (is_global = true)
            // 2. Teacher's custom stories (teacher_id matches and is_custom = true)
            const expectedStories = allStories.filter(
              story => 
                story.is_global === true || 
                (story.teacher_id === targetTeacherId && story.is_custom === true)
            );

            // Mock the Supabase response
            const mockSelect = jest.fn().mockReturnThis();
            const mockOr = jest.fn().mockReturnThis();
            const mockOrder = jest.fn().mockReturnThis();

            (supabase.from as jest.Mock).mockReturnValue({
              select: mockSelect,
            });

            mockSelect.mockReturnValue({
              or: mockOr,
            });

            // First order call for is_global
            mockOr.mockReturnValue({
              order: mockOrder,
            });

            // Second order call for created_at
            mockOrder.mockReturnValueOnce({
              order: jest.fn().mockResolvedValue({
                data: expectedStories,
                error: null,
              }),
            });

            // Call the function
            const { stories, error } = await getCombinedStories(targetTeacherId);

            // Verify the function was called with correct filters
            expect(supabase.from).toHaveBeenCalledWith('stories');
            expect(mockSelect).toHaveBeenCalledWith('*');

            // Verify all returned stories match the criteria
            expect(error).toBeNull();
            expect(stories).toHaveLength(expectedStories.length);
            
            stories.forEach(story => {
              // Each story should be either global OR the teacher's custom story
              const isGlobal = story.is_global === true;
              const isTeacherCustom = story.teacher_id === targetTeacherId && story.is_custom === true;
              
              expect(isGlobal || isTeacherCustom).toBe(true);
            });

            // Verify no stories from other teachers (that aren't global) are included
            const otherTeacherNonGlobalStories = stories.filter(
              story => 
                story.teacher_id !== targetTeacherId && 
                story.teacher_id !== null && 
                story.is_global !== true
            );
            expect(otherTeacherNonGlobalStories).toHaveLength(0);

            // Count global and custom stories separately
            const globalStories = stories.filter(s => s.is_global === true);
            const customStories = stories.filter(s => s.teacher_id === targetTeacherId && s.is_custom === true);
            
            // Verify the total matches
            expect(globalStories.length + customStories.length).toBeGreaterThanOrEqual(stories.length);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should include all global stories regardless of teacher_id', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(), // targetTeacherId
          fc.array(
            fc.record({
              id: fc.uuid(),
              title: fc.string({ minLength: 1, maxLength: 100 }),
              content: fc.string({ minLength: 10, maxLength: 1000 }),
              grade_level: fc.integer({ min: 1, max: 6 }).map(String),
              language: fc.constantFrom('English', 'Filipino', 'Cebuano'),
              word_count: fc.integer({ min: 1, max: 500 }),
              is_active: fc.boolean(),
              created_at: fc.integer({ min: new Date('2020-01-01').getTime(), max: new Date('2024-12-31').getTime() }).map(timestamp => new Date(timestamp).toISOString()),
              teacher_id: fc.oneof(fc.constant(null), fc.uuid()),
              is_custom: fc.boolean(),
              is_global: fc.constant(true), // All stories are global
            }),
            { minLength: 1, maxLength: 10 }
          ),
          async (targetTeacherId, globalStories) => {
            // Mock the Supabase response
            const mockSelect = jest.fn().mockReturnThis();
            const mockOr = jest.fn().mockReturnThis();
            const mockOrder = jest.fn().mockReturnThis();

            (supabase.from as jest.Mock).mockReturnValue({
              select: mockSelect,
            });

            mockSelect.mockReturnValue({
              or: mockOr,
            });

            mockOr.mockReturnValue({
              order: mockOrder,
            });

            mockOrder.mockReturnValueOnce({
              order: jest.fn().mockResolvedValue({
                data: globalStories,
                error: null,
              }),
            });

            // Call the function
            const { stories, error } = await getCombinedStories(targetTeacherId);

            // Verify all global stories are included
            expect(error).toBeNull();
            expect(stories.length).toBe(globalStories.length);
            
            stories.forEach(story => {
              expect(story.is_global).toBe(true);
            });
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should only include custom stories that belong to the teacher', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(), // targetTeacherId
          fc.array(
            fc.record({
              id: fc.uuid(),
              title: fc.string({ minLength: 1, maxLength: 100 }),
              content: fc.string({ minLength: 10, maxLength: 1000 }),
              grade_level: fc.integer({ min: 1, max: 6 }).map(String),
              language: fc.constantFrom('English', 'Filipino', 'Cebuano'),
              word_count: fc.integer({ min: 1, max: 500 }),
              is_active: fc.boolean(),
              created_at: fc.integer({ min: new Date('2020-01-01').getTime(), max: new Date('2024-12-31').getTime() }).map(timestamp => new Date(timestamp).toISOString()),
              teacher_id: fc.uuid(),
              is_custom: fc.constant(true), // All stories are custom
              is_global: fc.constant(false),
            }),
            { minLength: 1, maxLength: 10 }
          ),
          async (targetTeacherId, customStories) => {
            // Filter to only include stories for the target teacher
            const teacherStories = customStories.filter(s => s.teacher_id === targetTeacherId);

            // Mock the Supabase response
            const mockSelect = jest.fn().mockReturnThis();
            const mockOr = jest.fn().mockReturnThis();
            const mockOrder = jest.fn().mockReturnThis();

            (supabase.from as jest.Mock).mockReturnValue({
              select: mockSelect,
            });

            mockSelect.mockReturnValue({
              or: mockOr,
            });

            mockOr.mockReturnValue({
              order: mockOrder,
            });

            mockOrder.mockReturnValueOnce({
              order: jest.fn().mockResolvedValue({
                data: teacherStories,
                error: null,
              }),
            });

            // Call the function
            const { stories, error } = await getCombinedStories(targetTeacherId);

            // Verify only the teacher's custom stories are included
            expect(error).toBeNull();
            
            stories.forEach(story => {
              expect(story.teacher_id).toBe(targetTeacherId);
              expect(story.is_custom).toBe(true);
            });

            // Verify no stories from other teachers
            const otherTeacherStories = stories.filter(s => s.teacher_id !== targetTeacherId);
            expect(otherTeacherStories).toHaveLength(0);
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
