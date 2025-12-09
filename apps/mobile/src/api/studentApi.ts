import { supabase } from './supabaseClient';
import { Student, StudentFormData } from '../types/student';
import { logActivity, STUDENT_CREATED, STUDENT_UPDATED, STUDENT_DELETED } from '../utils/loggingHelpers';
import { withSupabaseInterceptor } from '../utils/apiInterceptor';

/**
 * Format student full name with middle initial and suffix
 * @param student - Student object containing name fields
 * @returns Formatted name string: "First [MI.] Last[, Suffix]"
 */
export const formatStudentName = (student: Student): string => {
  let name = student.first_name;
  
  // Add middle initial with period if present
  if (student.middle_initial) {
    name += ` ${student.middle_initial}.`;
  }
  
  name += ` ${student.last_name}`;
  
  // Add suffix with comma separator if present and not null
  if (student.suffix) {
    name += `, ${student.suffix}`;
  }
  
  return name;
};

/**
 * Generate next external_id (STU1, STU2, etc.)
 */
const generateExternalId = async (teacherId: string): Promise<string> => {
  try {
    const { data, error } = await supabase
      .from('students')
      .select('external_id')
      .eq('teacher_id', teacherId)
      .order('created_at', { ascending: false })
      .limit(1);

    if (error) throw error;

    if (!data || data.length === 0) {
      return 'STU1';
    }

    // Extract number from last external_id (e.g., "STU5" -> 5)
    const lastId = data[0].external_id;
    const match = lastId.match(/STU(\d+)/);
    const lastNumber = match ? parseInt(match[1], 10) : 0;
    
    return `STU${lastNumber + 1}`;
  } catch (error) {
    // Fallback to timestamp-based ID if query fails
    return `STU${Date.now()}`;
  }
};

/**
 * Pagination options for student queries
 */
export interface PaginationOptions {
  page?: number;      // Page number (0-indexed)
  pageSize?: number;  // Number of items per page
}

/**
 * Paginated response for student queries
 */
export interface PaginatedStudentsResponse {
  students: Student[];
  totalCount: number;
  hasMore: boolean;
  error: Error | null;
}

/**
 * Fetch all students for a specific teacher (excluding deleted)
 * @param teacherId - The teacher's user ID
 * @param options - Optional pagination parameters
 */
export const getStudentsByTeacher = async (
  teacherId: string,
  options?: PaginationOptions
): Promise<{ students: Student[]; error: Error | null }> => {
  try {
    let query = supabase
      .from('students')
      .select('*')
      .eq('teacher_id', teacherId)
      .eq('is_deleted', false)
      .order('first_name', { ascending: true });

    // Apply pagination if options provided
    if (options?.page !== undefined && options?.pageSize !== undefined) {
      const from = options.page * options.pageSize;
      const to = from + options.pageSize - 1;
      query = query.range(from, to);
    }

    const result = await withSupabaseInterceptor(async () => query);

    const { data, error } = result;

    if (error) {
      throw error;
    }

    return { students: data as Student[], error: null };
  } catch (error) {
    return { students: [], error: error as Error };
  }
};

/**
 * Fetch students with pagination and total count
 * @param teacherId - The teacher's user ID
 * @param options - Pagination parameters
 */
export const getStudentsByTeacherPaginated = async (
  teacherId: string,
  options: PaginationOptions = { page: 0, pageSize: 20 }
): Promise<PaginatedStudentsResponse> => {
  try {
    const page = options.page ?? 0;
    const pageSize = options.pageSize ?? 20;
    const from = page * pageSize;
    const to = from + pageSize - 1;

    // Get total count and paginated data in parallel
    const [countResult, dataResult] = await Promise.all([
      supabase
        .from('students')
        .select('*', { count: 'exact', head: true })
        .eq('teacher_id', teacherId)
        .eq('is_deleted', false),
      withSupabaseInterceptor(async () =>
        supabase
          .from('students')
          .select('*')
          .eq('teacher_id', teacherId)
          .eq('is_deleted', false)
          .order('first_name', { ascending: true })
          .range(from, to)
      ),
    ]);

    if (countResult.error) throw countResult.error;
    if (dataResult.error) throw dataResult.error;

    const totalCount = countResult.count ?? 0;
    const students = dataResult.data as Student[];
    const hasMore = (from + students.length) < totalCount;

    return {
      students,
      totalCount,
      hasMore,
      error: null,
    };
  } catch (error) {
    return {
      students: [],
      totalCount: 0,
      hasMore: false,
      error: error as Error,
    };
  }
};

/**
 * Fetch a single student by ID
 */
export const getStudentById = async (studentId: string): Promise<{ student: Student | null; error: Error | null }> => {
  try {
    const { data, error } = await supabase
      .from('students')
      .select('*')
      .eq('id', studentId)
      .single();

    if (error) {
      throw error;
    }

    return { student: data as Student, error: null };
  } catch (error) {
    return { student: null, error: error as Error };
  }
};

/**
 * Create a new student
 */
export const createStudent = async (
  studentData: StudentFormData,
  teacherId: string
): Promise<{ student: Student | null; error: Error | null }> => {
  try {
    // Generate external_id
    const external_id = await generateExternalId(teacherId);

    // Generate student_id (same as external_id for consistency)
    const student_id = external_id;

    // Handle "None" suffix by storing null
    // Note: suffix can be undefined, null, or a valid Suffix value
    const suffixValue = studentData.suffix === undefined ? null : studentData.suffix;

    const result = await withSupabaseInterceptor(async () => {
      return await supabase
        .from('students')
        .insert({
          teacher_id: teacherId,
          first_name: studentData.first_name,
          middle_initial: studentData.middle_initial || null,
          last_name: studentData.last_name,
          suffix: suffixValue,
          grade_level: studentData.grade_level,
          section: studentData.section,
          age: studentData.age,
          sex: studentData.sex,
          external_id: external_id,
          student_id: student_id,
          is_deleted: false,
          has_completed_assessment: false,
        })
        .select()
        .single();
    });

    const { data, error } = result;

    if (error) {
      throw error;
    }

    // Log student creation
    const studentName = formatStudentName(data as Student);
    await logActivity(
      STUDENT_CREATED,
      teacherId,
      `Created student: ${studentName}`,
      {
        student_name: studentName,
        student_id: data.id,
        year_level: studentData.grade_level,
      }
    );

    return { student: data as Student, error: null };
  } catch (error) {
    return { student: null, error: error as Error };
  }
};

/**
 * Update an existing student
 */
export const updateStudent = async (
  studentId: string,
  studentData: Partial<StudentFormData>,
  teacherId: string
): Promise<{ student: Student | null; error: Error | null }> => {
  try {
    const updateData: any = {};
    const changedFields: string[] = [];

    if (studentData.first_name !== undefined) {
      updateData.first_name = studentData.first_name;
      changedFields.push('first_name');
    }
    if (studentData.middle_initial !== undefined) {
      updateData.middle_initial = studentData.middle_initial || null;
      changedFields.push('middle_initial');
    }
    if (studentData.last_name !== undefined) {
      updateData.last_name = studentData.last_name;
      changedFields.push('last_name');
    }
    if (studentData.suffix !== undefined) {
      // Handle suffix: can be null or a valid Suffix value
      // The form already converts "None" to null before calling this function
      updateData.suffix = studentData.suffix;
      changedFields.push('suffix');
    }
    if (studentData.grade_level !== undefined) {
      updateData.grade_level = studentData.grade_level;
      changedFields.push('grade_level');
    }
    if (studentData.section !== undefined) {
      updateData.section = studentData.section;
      changedFields.push('section');
    }
    if (studentData.age !== undefined) {
      updateData.age = studentData.age;
      changedFields.push('age');
    }
    if (studentData.sex !== undefined) {
      updateData.sex = studentData.sex;
      changedFields.push('sex');
    }

    const { data, error } = await supabase
      .from('students')
      .update(updateData)
      .eq('id', studentId)
      .eq('is_deleted', false) // Only update non-deleted students
      .select()
      .single();

    if (error) {
      throw error;
    }

    // Log student update
    const studentName = formatStudentName(data as Student);
    await logActivity(
      STUDENT_UPDATED,
      teacherId,
      `Updated student: ${studentName}`,
      {
        student_name: studentName,
        changed_fields: changedFields,
      }
    );

    return { student: data as Student, error: null };
  } catch (error) {
    return { student: null, error: error as Error };
  }
};

/**
 * Delete a student (soft delete by setting is_deleted = true)
 * Also marks all associated assessment records as deleted (cascading deletion)
 */
export const deleteStudent = async (studentId: string, teacherId: string): Promise<{ error: Error | null }> => {
  try {
    // First, fetch the student to get their name for logging
    const { data: student, error: fetchError } = await supabase
      .from('students')
      .select('first_name, last_name')
      .eq('id', studentId)
      .single();

    if (fetchError) {
      throw fetchError;
    }

    const deletionTime = new Date().toISOString();

    // Mark all associated assessments as deleted (cascading deletion)
    const { error: assessmentError } = await supabase
      .from('assessments')
      .update({ 
        is_deleted: true,
        deleted_at: deletionTime,
        deleted_by: teacherId
      })
      .eq('student_id', studentId);

    if (assessmentError) {
      throw assessmentError;
    }

    // Mark the student as deleted
    const { error } = await supabase
      .from('students')
      .update({ 
        is_deleted: true,
        deleted_at: deletionTime,
        deleted_by: teacherId
      })
      .eq('id', studentId);

    if (error) {
      throw error;
    }

    // Log student deletion
    const studentName = `${student.first_name} ${student.last_name}`;
    await logActivity(
      STUDENT_DELETED,
      teacherId,
      `Deleted student: ${studentName}`,
      {
        student_name: studentName,
        student_id: studentId,
      }
    );

    return { error: null };
  } catch (error) {
    return { error: error as Error };
  }
};

/**
 * Get student count by grade level
 */
export const getStudentCountByGrade = async (
  teacherId: string,
  gradeLevel?: string
): Promise<{ count: number; error: Error | null }> => {
  try {
    let query = supabase
      .from('students')
      .select('*', { count: 'exact', head: true })
      .eq('teacher_id', teacherId)
      .eq('is_deleted', false);

    if (gradeLevel) {
      query = query.eq('grade_level', gradeLevel);
    }

    const { count, error } = await query;

    if (error) {
      throw error;
    }

    return { count: count || 0, error: null };
  } catch (error) {
    return { count: 0, error: error as Error };
  }
};

/**
 * Get student count by section
 */
export const getStudentCountBySection = async (
  teacherId: string,
  section?: string
): Promise<{ count: number; error: Error | null }> => {
  try {
    let query = supabase
      .from('students')
      .select('*', { count: 'exact', head: true })
      .eq('teacher_id', teacherId)
      .eq('is_deleted', false);

    if (section) {
      query = query.eq('section', section);
    }

    const { count, error } = await query;

    if (error) {
      throw error;
    }

    return { count: count || 0, error: null };
  } catch (error) {
    return { count: 0, error: error as Error };
  }
};

/**
 * Mark student as having completed an assessment
 * Sets has_completed_assessment flag to true
 * 
 * **Validates: Requirements 16.1, 16.5**
 */
export const markStudentAsCompleted = async (
  studentId: string
): Promise<{ error: Error | null }> => {
  try {
    const { error } = await supabase
      .from('students')
      .update({ has_completed_assessment: true })
      .eq('id', studentId);
    
    if (error) throw error;
    return { error: null };
  } catch (error) {
    return { error: error as Error };
  }
};

/**
 * Remove completed status from student
 * Sets has_completed_assessment flag to false
 * 
 * **Validates: Requirements 18.1, 18.2, 18.3**
 */
export const revokeCompletedStatus = async (
  studentId: string
): Promise<{ error: Error | null }> => {
  try {
    const { error } = await supabase
      .from('students')
      .update({ has_completed_assessment: false })
      .eq('id', studentId);
    
    if (error) throw error;
    return { error: null };
  } catch (error) {
    return { error: error as Error };
  }
};

/**
 * Restore a soft deleted student
 */
export const restoreStudent = async (
  studentId: string,
  teacherId: string
): Promise<{ error: Error | null }> => {
  try {
    // Restore the student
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

    // Log student restoration
    await logActivity(
      'STUDENT_RESTORED',
      teacherId,
      `Restored student from trash`,
      {
        student_id: studentId,
      }
    );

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
  teacherId: string,
  confirmed: boolean = false
): Promise<{ error: Error | null }> => {
  if (!confirmed) {
    return { error: new Error('Permanent deletion requires explicit confirmation') };
  }

  try {
    // First, fetch the student to get their name for logging
    const { data: student, error: fetchError } = await supabase
      .from('students')
      .select('first_name, last_name')
      .eq('id', studentId)
      .single();

    if (fetchError) {
      throw fetchError;
    }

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

    // Log permanent deletion
    const studentName = `${student.first_name} ${student.last_name}`;
    await logActivity(
      'STUDENT_PERMANENTLY_DELETED',
      teacherId,
      `Permanently deleted student: ${studentName}`,
      {
        student_name: studentName,
        student_id: studentId,
      }
    );

    return { error: null };
  } catch (error) {
    return { error: error as Error };
  }
};

/**
 * Check if student can take assessment
 * Returns false if student has already completed an assessment (has_completed_assessment = true)
 * 
 * **Validates: Requirements 17.1, 17.2, 17.3, 17.4**
 */
export const canStudentTakeAssessment = async (
  studentId: string
): Promise<{ canTake: boolean; error: Error | null }> => {
  try {
    const { data, error } = await supabase
      .from('students')
      .select('has_completed_assessment')
      .eq('id', studentId)
      .single();
    
    if (error) throw error;
    
    return { 
      canTake: !data.has_completed_assessment, 
      error: null 
    };
  } catch (error) {
    return { canTake: false, error: error as Error };
  }
};
