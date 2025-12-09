import { supabase } from './supabaseClient';

export interface Teacher {
  id: string;
  email: string;
  name: string;
  created_at: string;
  is_active: boolean;
}

export interface SystemLog {
  id: string;
  event_type: string;
  description: string;
  user_id: string | null;
  user_email: string | null;
  created_at: string;
  metadata: any;
}

export interface Story {
  id: string;
  title: string;
  content: string;
  grade_level: string;
  language_category: string;
  word_count: number;
  created_at: string;
}

/**
 * Fetch all teachers from the database
 */
export async function fetchTeachers(): Promise<{ teachers: Teacher[] | null; error: Error | null }> {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, email, name, created_at, is_active')
      .eq('role', 'teacher')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching teachers:', error);
      return { teachers: null, error };
    }

    return { teachers: data as Teacher[], error: null };
  } catch (error) {
    console.error('Exception fetching teachers:', error);
    return { teachers: null, error: error as Error };
  }
}

/**
 * Fetch system logs from the database
 */
export async function fetchSystemLogs(limit: number = 50): Promise<{ logs: SystemLog[] | null; error: Error | null }> {
  try {
    const { data, error } = await supabase
      .from('system_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) {
      console.error('Error fetching system logs:', error);
      return { logs: null, error };
    }

    return { logs: data as SystemLog[], error: null };
  } catch (error) {
    console.error('Exception fetching system logs:', error);
    return { logs: null, error: error as Error };
  }
}

/**
 * Fetch all stories from the database
 */
export async function fetchStories(): Promise<{ stories: Story[] | null; error: Error | null }> {
  try {
    const { data, error } = await supabase
      .from('stories')
      .select('*')
      .order('grade_level', { ascending: true });

    if (error) {
      console.error('Error fetching stories:', error);
      return { stories: null, error };
    }

    return { stories: data as Story[], error: null };
  } catch (error) {
    console.error('Exception fetching stories:', error);
    return { stories: null, error: error as Error };
  }
}

export interface DashboardStatistics {
  totalTeachers: number;
  totalStories: number;
  totalAssessments: number;
  todayAssessments: number;
}

/**
 * Fetch dashboard statistics including total teachers, stories, assessments, and today's assessments
 */
export async function fetchDashboardStatistics(): Promise<{ 
  statistics: DashboardStatistics | null; 
  error: Error | null 
}> {
  try {
    // Get today's date range (start and end of day)
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayStart = today.toISOString();
    
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const todayEnd = tomorrow.toISOString();

    // Fetch all statistics in parallel
    const [teachersResult, storiesResult, assessmentsResult, todayAssessmentsResult] = await Promise.all([
      // Total teachers
      supabase
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .eq('role', 'teacher'),
      
      // Total stories
      supabase
        .from('stories')
        .select('id', { count: 'exact', head: true }),
      
      // Total assessments
      supabase
        .from('assessments')
        .select('id', { count: 'exact', head: true }),
      
      // Today's assessments
      supabase
        .from('assessments')
        .select('id', { count: 'exact', head: true })
        .gte('created_at', todayStart)
        .lt('created_at', todayEnd),
    ]);

    // Check for errors
    if (teachersResult.error) {
      console.error('Error fetching teacher count:', teachersResult.error);
      return { statistics: null, error: teachersResult.error };
    }
    if (storiesResult.error) {
      console.error('Error fetching stories count:', storiesResult.error);
      return { statistics: null, error: storiesResult.error };
    }
    if (assessmentsResult.error) {
      console.error('Error fetching assessments count:', assessmentsResult.error);
      return { statistics: null, error: assessmentsResult.error };
    }
    if (todayAssessmentsResult.error) {
      console.error('Error fetching today assessments count:', todayAssessmentsResult.error);
      return { statistics: null, error: todayAssessmentsResult.error };
    }

    const statistics: DashboardStatistics = {
      totalTeachers: teachersResult.count || 0,
      totalStories: storiesResult.count || 0,
      totalAssessments: assessmentsResult.count || 0,
      todayAssessments: todayAssessmentsResult.count || 0,
    };

    return { statistics, error: null };
  } catch (error) {
    console.error('Exception fetching dashboard statistics:', error);
    return { statistics: null, error: error as Error };
  }
}

/**
 * Check if at least one other admin exists in the system
 * Returns true if there is at least one admin, false otherwise
 */
export async function checkLastAdmin(): Promise<{ isLastAdmin: boolean; error: Error | null }> {
  try {
    const { count, error } = await supabase
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .eq('role', 'admin');

    if (error) {
      console.error('Error checking admin count:', error);
      return { isLastAdmin: false, error };
    }

    // If count is 1 or less, this is the last admin
    const isLastAdmin = (count || 0) <= 1;
    return { isLastAdmin, error: null };
  } catch (error) {
    console.error('Exception checking admin count:', error);
    return { isLastAdmin: false, error: error as Error };
  }
}

/**
 * Log an admin action to the system_logs table
 * Handles logging failures gracefully without blocking operations
 */
export async function logAdminAction(
  eventType: string,
  userId: string,
  userEmail: string,
  metadata: any
): Promise<void> {
  try {
    const { error } = await supabase
      .from('system_logs')
      .insert({
        event_type: eventType,
        user_id: userId,
        user_email: userEmail,
        description: `Admin action: ${eventType}`,
        metadata: metadata,
        created_at: new Date().toISOString(),
      });

    if (error) {
      console.error('Failed to log admin action:', error);
    }
  } catch (error) {
    console.error('Exception logging admin action:', error);
  }
}

/**
 * Delete a teacher from the profiles table
 * Checks if the teacher is the last admin before deletion
 */
export async function deleteTeacher(teacherId: string): Promise<{ success: boolean; error: Error | null; message?: string }> {
  try {
    // First, get the teacher's full profile to check if they're an admin and for logging
    const { data: profile, error: fetchError } = await supabase
      .from('profiles')
      .select('id, email, name, role')
      .eq('id', teacherId)
      .single();

    if (fetchError) {
      console.error('Error fetching teacher profile:', fetchError);
      return { success: false, error: fetchError };
    }

    // If the teacher is an admin, check if they're the last admin
    if (profile?.role === 'admin') {
      const { isLastAdmin, error: checkError } = await checkLastAdmin();
      
      if (checkError) {
        return { success: false, error: checkError };
      }

      if (isLastAdmin) {
        return { 
          success: false, 
          error: new Error('Cannot delete the last admin'), 
          message: 'Cannot delete the last admin. At least one admin must remain in the system.' 
        };
      }
    }

    // Proceed with deletion
    const { error: deleteError } = await supabase
      .from('profiles')
      .delete()
      .eq('id', teacherId);

    if (deleteError) {
      console.error('Error deleting teacher:', deleteError);
      return { success: false, error: deleteError };
    }

    // Log the deletion action (don't block on logging failure)
    await logAdminAction(
      'teacher_deleted',
      profile.id,
      profile.email,
      {
        deleted_teacher_id: profile.id,
        deleted_teacher_email: profile.email,
        deleted_teacher_name: profile.name,
        deleted_teacher_role: profile.role,
      }
    );

    return { success: true, error: null };
  } catch (error) {
    console.error('Exception deleting teacher:', error);
    return { success: false, error: error as Error };
  }
}
