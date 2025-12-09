import { supabase } from './supabaseClient';
import { logAdminAction } from './adminApi';
import { logActivity, STORY_CREATED, STORY_UPDATED, STORY_DELETED } from '../utils/loggingHelpers';

export interface Story {
  id: string;
  title: string;
  content: string;
  grade_level: string;
  language: string;
  word_count: number;
  is_active: boolean;
  created_at: string;
  teacher_id?: string | null;
  is_custom?: boolean;
  is_global?: boolean;
}

/**
 * Fetch stories by language and grade level
 */
export const getStoriesByLanguageAndGrade = async (
  language: string,
  gradeLevel: string
): Promise<{ stories: Story[]; error: Error | null }> => {
  try {
    const { data, error } = await supabase
      .from('stories')
      .select('*')
      .eq('language', language)
      .eq('grade_level', gradeLevel)
      .eq('is_active', true)
      .order('title', { ascending: true });

    if (error) {
      throw error;
    }

    return { stories: data as Story[], error: null };
  } catch (error) {
    return { stories: [], error: error as Error };
  }
};

/**
 * Fetch all active stories
 */
export const getAllStories = async (): Promise<{ stories: Story[]; error: Error | null }> => {
  try {
    const { data, error } = await supabase
      .from('stories')
      .select('*')
      .eq('is_active', true)
      .order('grade_level', { ascending: true })
      .order('title', { ascending: true });

    if (error) {
      throw error;
    }

    return { stories: data as Story[], error: null };
  } catch (error) {
    return { stories: [], error: error as Error };
  }
};

/**
 * Get a single story by ID
 */
export const getStoryById = async (storyId: string): Promise<{ story: Story | null; error: Error | null }> => {
  try {
    const { data, error } = await supabase
      .from('stories')
      .select('*')
      .eq('id', storyId)
      .eq('is_active', true)
      .single();

    if (error) {
      throw error;
    }

    return { story: data as Story, error: null };
  } catch (error) {
    return { story: null, error: error as Error };
  }
};

/**
 * Get available languages
 */
export const getAvailableLanguages = async (): Promise<{ languages: string[]; error: Error | null }> => {
  try {
    const { data, error } = await supabase
      .from('stories')
      .select('language')
      .eq('is_active', true);

    if (error) {
      throw error;
    }

    const languages = [...new Set(data.map(item => item.language))].sort();
    return { languages, error: null };
  } catch (error) {
    return { languages: [], error: error as Error };
  }
};

/**
 * Get available grade levels
 */
export const getAvailableGradeLevels = async (): Promise<{ gradeLevels: string[]; error: Error | null }> => {
  try {
    const { data, error } = await supabase
      .from('stories')
      .select('grade_level')
      .eq('is_active', true);

    if (error) {
      throw error;
    }

    const gradeLevels = [...new Set(data.map(item => item.grade_level))].sort();
    return { gradeLevels, error: null };
  } catch (error) {
    return { gradeLevels: [], error: error as Error };
  }
};

/**
 * Get custom stories for a specific teacher
 */
export const getCustomStories = async (teacherId: string): Promise<{ stories: Story[]; error: Error | null }> => {
  try {
    const { data, error } = await supabase
      .from('stories')
      .select('*')
      .eq('teacher_id', teacherId)
      .eq('is_custom', true)
      .order('created_at', { ascending: false });

    if (error) {
      throw error;
    }

    return { stories: data as Story[], error: null };
  } catch (error) {
    return { stories: [], error: error as Error };
  }
};

/**
 * Calculate word count from content
 */
export const calculateWordCount = (content: string): number => {
  return content.trim().split(/\s+/).filter(word => word.length > 0).length;
};

/**
 * Create a new custom story
 * Logs the action to system_logs
 * 
 * **Validates: Requirements 21.7**
 */
export const createCustomStory = async (
  teacherId: string,
  title: string,
  content: string,
  language: string,
  gradeLevel: string
): Promise<{ story: Story | null; error: Error | null }> => {
  try {
    const wordCount = calculateWordCount(content);

    const { data, error } = await supabase
      .from('stories')
      .insert({
        teacher_id: teacherId,
        title,
        content,
        language,
        grade_level: gradeLevel,
        word_count: wordCount,
        is_custom: true,
        is_active: true,
      })
      .select()
      .single();

    if (error) {
      throw error;
    }

    // Log the story creation
    await logActivity(
      STORY_CREATED,
      teacherId,
      `Created custom story: ${title}`,
      {
        story_title: title,
        grade_level: gradeLevel,
        is_global: false,
      }
    );

    return { story: data as Story, error: null };
  } catch (error) {
    return { story: null, error: error as Error };
  }
};

/**
 * Update an existing custom story
 * Logs the action to system_logs
 * 
 * **Validates: Requirements 21.8**
 */
export const updateCustomStory = async (
  storyId: string,
  teacherId: string,
  title: string,
  content: string,
  language: string,
  gradeLevel: string,
  originalTitle?: string
): Promise<{ story: Story | null; error: Error | null }> => {
  try {
    const wordCount = calculateWordCount(content);

    const { data, error } = await supabase
      .from('stories')
      .update({
        title,
        content,
        language,
        grade_level: gradeLevel,
        word_count: wordCount,
      })
      .eq('id', storyId)
      .select()
      .single();

    if (error) {
      throw error;
    }

    // Determine changed fields for metadata
    const changedFields: string[] = [];
    if (originalTitle && originalTitle !== title) changedFields.push('title');
    // Note: We always update content, language, grade_level, and word_count
    // but we don't track individual changes for simplicity
    
    // Log the story update
    await logActivity(
      STORY_UPDATED,
      teacherId,
      `Updated custom story: ${title}`,
      {
        story_title: title,
        changed_fields: changedFields.length > 0 ? changedFields : ['content', 'language', 'grade_level'],
      }
    );

    return { story: data as Story, error: null };
  } catch (error) {
    return { story: null, error: error as Error };
  }
};

/**
 * Delete a custom story
 * Logs the action to system_logs
 * 
 * **Validates: Requirements 21.9**
 */
export const deleteCustomStory = async (
  storyId: string,
  teacherId: string,
  storyTitle: string,
  gradeLevel: string
): Promise<{ error: Error | null }> => {
  try {
    const { error } = await supabase
      .from('stories')
      .delete()
      .eq('id', storyId);

    if (error) {
      throw error;
    }

    // Log the story deletion
    await logActivity(
      STORY_DELETED,
      teacherId,
      `Deleted custom story: ${storyTitle}`,
      {
        story_title: storyTitle,
        grade_level: gradeLevel,
      }
    );

    return { error: null };
  } catch (error) {
    return { error: error as Error };
  }
};

/**
 * Get global stories (is_global = true)
 */
export const getGlobalStories = async (): Promise<{ stories: Story[]; error: Error | null }> => {
  try {
    const { data, error } = await supabase
      .from('stories')
      .select('*')
      .eq('is_global', true)
      .order('created_at', { ascending: false });

    if (error) {
      throw error;
    }

    return { stories: data as Story[], error: null };
  } catch (error) {
    return { stories: [], error: error as Error };
  }
};

/**
 * Create a new global story
 * Logs the action to system_logs
 */
export const createGlobalStory = async (
  adminId: string,
  adminEmail: string,
  title: string,
  content: string,
  language: string,
  gradeLevel: string
): Promise<{ story: Story | null; error: Error | null }> => {
  try {
    const wordCount = calculateWordCount(content);

    const { data, error } = await supabase
      .from('stories')
      .insert({
        teacher_id: null,
        title,
        content,
        language,
        grade_level: gradeLevel,
        word_count: wordCount,
        is_global: true,
        is_active: true,
      })
      .select()
      .single();

    if (error) {
      throw error;
    }

    // Log the admin action
    await logAdminAction(
      'global_story_created',
      adminId,
      adminEmail,
      {
        story_id: data.id,
        story_title: title,
        grade_level: gradeLevel,
        language: language,
        word_count: wordCount,
      }
    );

    return { story: data as Story, error: null };
  } catch (error) {
    return { story: null, error: error as Error };
  }
};

/**
 * Update an existing global story
 * Logs the action to system_logs
 */
export const updateGlobalStory = async (
  adminId: string,
  adminEmail: string,
  storyId: string,
  title: string,
  content: string,
  language: string,
  gradeLevel: string
): Promise<{ story: Story | null; error: Error | null }> => {
  try {
    const wordCount = calculateWordCount(content);

    const { data, error } = await supabase
      .from('stories')
      .update({
        title,
        content,
        language,
        grade_level: gradeLevel,
        word_count: wordCount,
      })
      .eq('id', storyId)
      .eq('is_global', true)
      .select()
      .single();

    if (error) {
      throw error;
    }

    // Log the admin action
    await logAdminAction(
      'global_story_updated',
      adminId,
      adminEmail,
      {
        story_id: storyId,
        story_title: title,
        grade_level: gradeLevel,
        language: language,
        word_count: wordCount,
      }
    );

    return { story: data as Story, error: null };
  } catch (error) {
    return { story: null, error: error as Error };
  }
};

/**
 * Delete a global story
 * Logs the action to system_logs
 */
export const deleteGlobalStory = async (
  adminId: string,
  adminEmail: string,
  storyId: string,
  storyTitle: string,
  gradeLevel: string
): Promise<{ error: Error | null }> => {
  try {
    const { error } = await supabase
      .from('stories')
      .delete()
      .eq('id', storyId)
      .eq('is_global', true);

    if (error) {
      throw error;
    }

    // Log the admin action
    await logAdminAction(
      'global_story_deleted',
      adminId,
      adminEmail,
      {
        story_id: storyId,
        story_title: storyTitle,
        grade_level: gradeLevel,
      }
    );

    return { error: null };
  } catch (error) {
    return { error: error as Error };
  }
};

/**
 * Get combined stories for assessment selection
 * Fetches both global stories (is_global = true) and teacher's custom stories
 */
export const getCombinedStories = async (teacherId: string): Promise<{ stories: Story[]; error: Error | null }> => {
  try {
    const { data, error } = await supabase
      .from('stories')
      .select('*')
      .or(`is_global.eq.true,and(teacher_id.eq.${teacherId},is_custom.eq.true)`)
      .order('is_global', { ascending: false })
      .order('created_at', { ascending: false });

    if (error) {
      throw error;
    }

    return { stories: data as Story[], error: null };
  } catch (error) {
    return { stories: [], error: error as Error };
  }
};
