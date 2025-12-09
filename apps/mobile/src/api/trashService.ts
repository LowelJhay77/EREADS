import { supabase } from './supabaseClient';
import { Assessment } from '../types/assessment';
import { Student } from '../types/student';
import { getCurrentUser } from './authApi';

/**
 * Trash Management Service
 * Handles soft delete operations, restoration, and automatic purging
 */

export interface TrashItem {
  id: string;
  type: 'assessment' | 'student';
  name: string;
  deleted_at: string;
  deleted_by: string | null;
  data: Assessment | Student;
}

export interface PurgeResult {
  table_name: string;
  purged_count: number;
}

/**
 * Soft delete an assessment with audit trail
 */
export const softDeleteAssessmentWithAudit = async (
  assessmentId: string
): Promise<{ error: Error | null }> => {
  try {
    const { user } = await getCurrentUser();
    const userId = user?.id || null;

    const { error } = await supabase
      .from('assessments')
      .update({ 
        is_deleted: true, 
        deleted_at: new Date().toISOString(),
        deleted_by: userId
      })
      .eq('id', assessmentId);

    if (error) {
      throw error;
    }

    return { error: null };
  } catch (error) {
    return { error: error as Error };
  }
};

/**
 * Soft delete a student with audit trail
 */
export const softDeleteStudentWithAudit = async (
  studentId: string
): Promise<{ error: Error | null }> => {
  try {
    const { user } = await getCurrentUser();
    const userId = user?.id || null;

    // First soft delete all associated assessments
    const { error: assessmentError } = await supabase
      .from('assessments')
      .update({ 
        is_deleted: true, 
        deleted_at: new Date().toISOString(),
        deleted_by: userId
      })
      .eq('student_id', studentId);

    if (assessmentError) {
      throw assessmentError;
    }

    // Then soft delete the student
    const { error } = await supabase
      .from('students')
      .update({ 
        is_deleted: true, 
        deleted_at: new Date().toISOString(),
        deleted_by: userId
      })
      .eq('id', studentId);

    if (error) {
      throw error;
    }

    return { error: null };
  } catch (error) {
    return { error: error as Error };
  }
};

/**
 * Restore a soft deleted assessment
 */
export const restoreAssessment = async (
  assessmentId: string
): Promise<{ error: Error | null }> => {
  try {
    const { error } = await supabase
      .from('assessments')
      .update({ 
        is_deleted: false, 
        deleted_at: null,
        deleted_by: null
      })
      .eq('id', assessmentId);

    if (error) {
      throw error;
    }

    return { error: null };
  } catch (error) {
    return { error: error as Error };
  }
};

/**
 * Restore a soft deleted student
 */
export const restoreStudent = async (
  studentId: string
): Promise<{ error: Error | null }> => {
  try {
    const { error } = await supabase
      .from('students')
      .update({ 
        is_deleted: false, 
        deleted_at: null,
        deleted_by: null
      })
      .eq('id', studentId);

    if (error) {
      throw error;
    }

    return { error: null };
  } catch (error) {
    return { error: error as Error };
  }
};

/**
 * Permanently delete an assessment (with confirmation)
 */
export const permanentlyDeleteAssessment = async (
  assessmentId: string,
  confirmed: boolean = false
): Promise<{ error: Error | null }> => {
  if (!confirmed) {
    return { error: new Error('Permanent deletion requires explicit confirmation') };
  }

  try {
    const { error } = await supabase
      .from('assessments')
      .delete()
      .eq('id', assessmentId);

    if (error) {
      throw error;
    }

    return { error: null };
  } catch (error) {
    return { error: error as Error };
  }
};

/**
 * Permanently delete a student (with confirmation)
 */
export const permanentlyDeleteStudent = async (
  studentId: string,
  confirmed: boolean = false
): Promise<{ error: Error | null }> => {
  if (!confirmed) {
    return { error: new Error('Permanent deletion requires explicit confirmation') };
  }

  try {
    // First permanently delete all associated assessments
    const { error: assessmentError } = await supabase
      .from('assessments')
      .delete()
      .eq('student_id', studentId);

    if (assessmentError) {
      throw assessmentError;
    }

    // Then permanently delete the student
    const { error } = await supabase
      .from('students')
      .delete()
      .eq('id', studentId);

    if (error) {
      throw error;
    }

    return { error: null };
  } catch (error) {
    return { error: error as Error };
  }
};

/**
 * Get all trash items for a teacher
 */
export const getTrashItems = async (
  teacherId: string
): Promise<{ items: TrashItem[]; error: Error | null }> => {
  try {
    const items: TrashItem[] = [];

    // Get deleted assessments
    const { data: deletedAssessments, error: assessmentError } = await supabase
      .from('assessments')
      .select('*, students(*), stories(*)')
      .eq('is_deleted', true)
      .eq('students.teacher_id', teacherId)
      .order('deleted_at', { ascending: false });

    if (assessmentError) {
      throw assessmentError;
    }

    // Add assessments to trash items
    if (deletedAssessments) {
      for (const assessment of deletedAssessments) {
        items.push({
          id: assessment.id,
          type: 'assessment',
          name: `Assessment: ${assessment.students?.first_name} ${assessment.students?.last_name} - ${assessment.stories?.title}`,
          deleted_at: assessment.deleted_at || assessment.created_at,
          deleted_by: assessment.deleted_by,
          data: assessment
        });
      }
    }

    // Get deleted students
    const { data: deletedStudents, error: studentError } = await supabase
      .from('students')
      .select('*')
      .eq('teacher_id', teacherId)
      .eq('is_deleted', true)
      .order('deleted_at', { ascending: false });

    if (studentError) {
      throw studentError;
    }

    // Add students to trash items
    if (deletedStudents) {
      for (const student of deletedStudents) {
        items.push({
          id: student.id,
          type: 'student',
          name: `Student: ${student.first_name} ${student.last_name}`,
          deleted_at: student.deleted_at || student.created_at,
          deleted_by: student.deleted_by,
          data: student
        });
      }
    }

    // Sort by deletion date (most recent first)
    items.sort((a, b) => new Date(b.deleted_at).getTime() - new Date(a.deleted_at).getTime());

    return { items, error: null };
  } catch (error) {
    return { items: [], error: error as Error };
  }
};

/**
 * Purge old deleted items automatically
 */
export const purgeOldDeletedItems = async (
  retentionDays: number = 30
): Promise<{ results: PurgeResult[]; error: Error | null }> => {
  try {
    const { data, error } = await supabase.rpc('purge_old_deleted_items', {
      retention_days: retentionDays
    });

    if (error) {
      throw error;
    }

    return { results: data || [], error: null };
  } catch (error) {
    return { results: [], error: error as Error };
  }
};

/**
 * Get trash statistics for a teacher
 */
export const getTrashStatistics = async (
  teacherId: string
): Promise<{ 
  totalItems: number; 
  assessmentCount: number; 
  studentCount: number; 
  oldestItem: string | null;
  error: Error | null;
}> => {
  try {
    // Count deleted assessments
    const { count: assessmentCount, error: assessmentError } = await supabase
      .from('assessments')
      .select('*', { count: 'exact', head: true })
      .eq('is_deleted', true)
      .eq('students.teacher_id', teacherId);

    if (assessmentError) {
      throw assessmentError;
    }

    // Count deleted students
    const { count: studentCount, error: studentError } = await supabase
      .from('students')
      .select('*', { count: 'exact', head: true })
      .eq('teacher_id', teacherId)
      .eq('is_deleted', true);

    if (studentError) {
      throw studentError;
    }

    // Get oldest deleted item
    const { data: oldestAssessment } = await supabase
      .from('assessments')
      .select('deleted_at')
      .eq('is_deleted', true)
      .eq('students.teacher_id', teacherId)
      .order('deleted_at', { ascending: true })
      .limit(1);

    const { data: oldestStudent } = await supabase
      .from('students')
      .select('deleted_at')
      .eq('teacher_id', teacherId)
      .eq('is_deleted', true)
      .order('deleted_at', { ascending: true })
      .limit(1);

    let oldestItem: string | null = null;
    if (oldestAssessment?.[0]?.deleted_at && oldestStudent?.[0]?.deleted_at) {
      oldestItem = oldestAssessment[0].deleted_at < oldestStudent[0].deleted_at 
        ? oldestAssessment[0].deleted_at 
        : oldestStudent[0].deleted_at;
    } else if (oldestAssessment?.[0]?.deleted_at) {
      oldestItem = oldestAssessment[0].deleted_at;
    } else if (oldestStudent?.[0]?.deleted_at) {
      oldestItem = oldestStudent[0].deleted_at;
    }

    return {
      totalItems: (assessmentCount || 0) + (studentCount || 0),
      assessmentCount: assessmentCount || 0,
      studentCount: studentCount || 0,
      oldestItem,
      error: null
    };
  } catch (error) {
    return {
      totalItems: 0,
      assessmentCount: 0,
      studentCount: 0,
      oldestItem: null,
      error: error as Error
    };
  }
};