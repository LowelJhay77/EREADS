import { supabase } from './supabaseClient';
import { Assessment, Story, WordAnalysis } from '../types/assessment';
import { logActivity, ASSESSMENT_COMPLETED } from '../utils/loggingHelpers';
import { getCurrentUser } from './authApi';
import { calculateProficiencyLevel } from '../constants/scoringThresholds';
import { markStudentAsCompleted, revokeCompletedStatus } from './studentApi';
import { withSupabaseInterceptor } from '../utils/apiInterceptor';
import { analyzeError, checkNetworkConnectivity } from '../utils/networkHelpers';
import { validateAudioFile } from '../utils/audioValidation';
import { isNetworkError } from '@/utils';

/**
 * Fetch all assessments for a specific student
 */
export const getAssessmentsByStudent = async (
  studentId: string
): Promise<{ assessments: Assessment[]; error: Error | null }> => {
  try {
    const result = await withSupabaseInterceptor(async () => {
      return await supabase
        .from('assessments')
        .select('*, students(*), stories(*)')
        .eq('student_id', studentId)
        .eq('is_deleted', false)
        .order('created_at', { ascending: false });
    });

    const { data, error } = result;

    if (error) {
      throw error;
    }

    return { assessments: data as any[], error: null };
  } catch (error) {
    return { assessments: [], error: error as Error };
  }
};

/**
 * Fetch all assessments for teacher's students
 */
export const getAssessmentsByTeacher = async (
  teacherId: string
): Promise<{ assessments: any[]; error: Error | null }> => {
  try {
    // First get all student IDs for this teacher
    const { data: students, error: studentsError } = await supabase
      .from('students')
      .select('id')
      .eq('teacher_id', teacherId)
      .eq('is_deleted', false);

    if (studentsError) {
      throw studentsError;
    }

    const studentIds = students.map(s => s.id);

    if (studentIds.length === 0) {
      return { assessments: [], error: null };
    }

    // Fetch assessments with student and story details
    const { data, error } = await supabase
      .from('assessments')
      .select('*, students(*), stories(*)')
      .in('student_id', studentIds)
      .eq('is_deleted', false)
      .order('created_at', { ascending: false });

    if (error) {
      throw error;
    }

    return { assessments: data as any[], error: null };
  } catch (error) {
    return { assessments: [], error: error as Error };
  }
};

/**
 * Soft delete an assessment
 */
export const softDeleteAssessment = async (assessmentId: string): Promise<{ error: Error | null }> => {
  try {
    const { getCurrentUser } = await import('./authApi');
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
 * Restore a soft-deleted assessment
 */
export const restoreAssessment = async (assessmentId: string): Promise<{ error: Error | null }> => {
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
 * Permanently delete an assessment
 */
export const permanentlyDeleteAssessment = async (assessmentId: string): Promise<{ error: Error | null }> => {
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
 * Fetch deleted assessments (trash)
 */
export const getDeletedAssessments = async (
  teacherId: string
): Promise<{ assessments: any[]; error: Error | null }> => {
  try {
    // First get all student IDs for this teacher
    const { data: students, error: studentsError } = await supabase
      .from('students')
      .select('id')
      .eq('teacher_id', teacherId)
      .eq('is_deleted', false);

    if (studentsError) {
      throw studentsError;
    }

    const studentIds = students.map(s => s.id);

    if (studentIds.length === 0) {
      return { assessments: [], error: null };
    }

    // Fetch deleted assessments
    const { data, error } = await supabase
      .from('assessments')
      .select('*, students(*), stories(*)')
      .in('student_id', studentIds)
      .eq('is_deleted', true)
      .order('created_at', { ascending: false });

    if (error) {
      throw error;
    }

    return { assessments: data as any[], error: null };
  } catch (error) {
    return { assessments: [], error: error as Error };
  }
};

/**
 * Fetch a single assessment by ID
 */
export const getAssessmentById = async (
  assessmentId: string
): Promise<{ assessment: Assessment | null; error: Error | null }> => {
  try {
    const { data, error } = await supabase
      .from('assessments')
      .select('*')
      .eq('id', assessmentId)
      .single();

    if (error) {
      throw error;
    }

    return { assessment: data as Assessment, error: null };
  } catch (error) {
    return { assessment: null, error: error as Error };
  }
};

/**
 * Fetch a single assessment by ID with student and story details
 */
export const getAssessmentWithDetails = async (
  assessmentId: string
): Promise<{ assessment: any | null; error: Error | null }> => {
  try {
    const { data, error } = await supabase
      .from('assessments')
      .select('*, students(*), stories(*)')
      .eq('id', assessmentId)
      .single();

    if (error) {
      throw error;
    }

    return { assessment: data, error: null };
  } catch (error) {
    return { assessment: null, error: error as Error };
  }
};

/**
 * Create a new assessment
 * 
 * **Validates: Requirements 21.6**
 */
export const createAssessment = async (assessmentData: {
  student_id: string;
  story_id: string;
  language: string;
  accuracy: number;
  words_per_minute: number;
  word_analysis: WordAnalysis;
  transcribed_text?: string;  // Transcribed text from AssemblyAI for debugging
  comprehension_accuracy?: number | null;  // Phil-IRI Comprehension Score
  comprehension_level?: string | null;  // Phil-IRI Oral Reading Level (Comprehension)
  // Legacy fields for compatibility (can be removed later)
  student_name?: string;
  story_title?: string;
  story_content?: string;
  grade_level?: string;
  duration?: number;
  user_id?: string;
}): Promise<{ assessment: Assessment | null; error: Error | null }> => {
  try {
    // Get student's grade level to calculate proficiency level using grade-specific benchmarks
    let proficiencyLevel = undefined;
    let gradeLevel = assessmentData.grade_level;
    
    if (!gradeLevel) {
      // Fetch student's grade level from database if not provided
      const { data: student, error: studentError } = await supabase
        .from('students')
        .select('grade_level')
        .eq('id', assessmentData.student_id)
        .single();
      
      if (!studentError && student) {
        gradeLevel = student.grade_level;
      }
    }
    
    if (gradeLevel) {
      // Use grade-specific Philippine DepEd standards for proficiency calculation
      proficiencyLevel = calculateProficiencyLevel(
        assessmentData.accuracy,
        gradeLevel
      );
      
      console.log(`Calculated proficiency for Grade ${gradeLevel}: ${proficiencyLevel} (${assessmentData.accuracy}% accuracy)`);
    } else {
      console.warn('Could not determine grade level for proficiency calculation');
    }

    // Map to new schema
    const insertData = {
      student_id: assessmentData.student_id,
      story_id: assessmentData.story_id,
      language: assessmentData.language,
      accuracy: assessmentData.accuracy,
      wpm: assessmentData.words_per_minute,
      proficiency_level: proficiencyLevel,
      word_analysis: assessmentData.word_analysis,
      transcribed_text: assessmentData.transcribed_text,  // Store transcribed text for debugging
      comprehension_accuracy: assessmentData.comprehension_accuracy,  // Phil-IRI Comprehension Score
      comprehension_level: assessmentData.comprehension_level,  // Phil-IRI Oral Reading Level (Comprehension)
    };

    const { data, error } = await supabase
      .from('assessments')
      .insert(insertData)
      .select()
      .single();

    if (error) {
      throw error;
    }

    // Log the assessment completion
    const { user } = await getCurrentUser();
    if (user) {
      await logActivity(
        ASSESSMENT_COMPLETED,
        user.id,
        `Assessment completed for student ${assessmentData.student_name || assessmentData.student_id}`,
        {
          student_name: assessmentData.student_name,
          story_title: assessmentData.story_title,
          accuracy: assessmentData.accuracy,
          wpm: assessmentData.words_per_minute,
          proficiency_level: proficiencyLevel,
          duration: assessmentData.duration,
        }
      );
    }

    // Mark student as completed (Done status)
    // If this fails, we still return the assessment successfully
    // The status can be manually corrected later if needed
    await markStudentAsCompleted(assessmentData.student_id);

    return { assessment: data as Assessment, error: null };
  } catch (error) {
    return { assessment: null, error: error as Error };
  }
};

/**
 * Update an existing assessment
 * 
 * **Validates: Requirements 13.4, 13.5, 14.2, 14.3, 14.4**
 */
export const updateAssessment = async (
  assessmentId: string,
  assessmentData: Partial<{
    accuracy: number;
    words_per_minute: number;
    duration: number;
    proficiency_level: string;
    word_analysis: WordAnalysis;
    manually_edited: boolean;
    comprehension_accuracy: number | null;
    comprehension_level: string | null;
  }>
): Promise<{ assessment: Assessment | null; error: Error | null }> => {
  try {
    // If word_analysis is being updated, set manually_edited flag
    const updateData = { ...assessmentData };
    if (assessmentData.word_analysis) {
      updateData.manually_edited = true;
    }

    const { data, error } = await supabase
      .from('assessments')
      .update(updateData)
      .eq('id', assessmentId)
      .select()
      .single();

    if (error) {
      throw error;
    }

    return { assessment: data as Assessment, error: null };
  } catch (error) {
    return { assessment: null, error: error as Error };
  }
};

/**
 * Delete an assessment
 */
export const deleteAssessment = async (assessmentId: string): Promise<{ error: Error | null }> => {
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
 * Delete assessment and revoke student's completed status if needed
 * 
 * This function implements the "one-and-done" business logic:
 * - If the student has no remaining assessments after deletion, revoke Done status
 * - If the student has other assessments, maintain Done status
 * 
 * **Validates: Requirements 18.1, 18.2, 18.3, 18.4, 18.5**
 */
export const deleteAssessmentWithStatusCheck = async (
  assessmentId: string,
  studentId: string
): Promise<{ error: Error | null }> => {
  try {
    // Delete the assessment (soft delete)
    const { error: deleteError } = await supabase
      .from('assessments')
      .update({ is_deleted: true })
      .eq('id', assessmentId);
    
    if (deleteError) throw deleteError;
    
    // Check if student has any remaining non-deleted assessments
    const { data: remainingAssessments, error: checkError } = await supabase
      .from('assessments')
      .select('id')
      .eq('student_id', studentId)
      .eq('is_deleted', false);
    
    if (checkError) throw checkError;
    
    // If no assessments remain, revoke completed status
    // This allows the student to take a new assessment
    if (!remainingAssessments || remainingAssessments.length === 0) {
      await revokeCompletedStatus(studentId);
    }
    // If other assessments exist, maintain Done status (do nothing)
    
    return { error: null };
  } catch (error) {
    return { error: error as Error };
  }
};

/**
 * Fetch all available stories
 */
export const getStories = async (): Promise<{ stories: Story[]; error: Error | null }> => {
  try {
    const { data, error } = await supabase
      .from('stories')
      .select('*')
      .order('grade_level', { ascending: true });

    if (error) {
      throw error;
    }

    return { stories: data as Story[], error: null };
  } catch (error) {
    return { stories: [], error: error as Error };
  }
};

/**
 * Fetch stories by grade level
 * Only returns active stories (is_active = true)
 * Includes both global stories and teacher's custom stories
 */
export const getStoriesByGradeLevel = async (
  gradeLevel: string,
  teacherId?: string
): Promise<{ stories: Story[]; error: Error | null }> => {
  try {
    let query = supabase
      .from('stories')
      .select('*')
      .eq('grade_level', gradeLevel)
      .eq('is_active', true);

    // If teacherId is provided, include both global stories and teacher's custom stories
    if (teacherId) {
      query = query.or(`is_global.eq.true,and(teacher_id.eq.${teacherId},is_custom.eq.true)`);
    } else {
      // If no teacherId, only return global stories
      query = query.eq('is_global', true);
    }

    const { data, error } = await query.order('is_global', { ascending: false })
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
 * Fetch a single story by ID
 */
export const getStoryById = async (storyId: string): Promise<{ story: Story | null; error: Error | null }> => {
  try {
    const { data, error } = await supabase
      .from('stories')
      .select('*')
      .eq('id', storyId)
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
 * Analyze audio recording using Azure Pronunciation Assessment
 * 
 * This function sends audio to the Edge Function which calls Azure directly.
 * It handles Azure-specific errors and network connectivity issues.
 * 
 * **Validates: Requirements 1.2, 3.4, 3.5, 5.5, 6.5, 9.1, 9.2, 9.3, 9.4, 9.5, 11.5**
 */
export const analyzeAudioWithAzure = async (
  audioUri: string,
  expectedText: string,
  storyId: string,
  assessmentId: string,
  duration?: number
): Promise<{
  transcription: string;
  wordAnalysis: WordAnalysis;
  accuracy: number;
  pronunciationScore: number;
  fluencyScore: number;
  completenessScore: number;
  wpm: number;
  duration: number;
  error: Error | null;
  validationWarnings?: string[];
}> => {
  try {
    // Validate audio file before upload
    console.log('[Audio Validation] Validating audio file:', { audioUri, duration });
    const validationResult = await validateAudioFile(audioUri, duration);
    
    if (!validationResult.isValid) {
      // Audio validation failed - return errors
      const errorMessage = validationResult.errors.join(' ');
      throw new Error(errorMessage);
    }
    
    // Log warnings if any (e.g., low quality, large file)
    if (validationResult.warnings.length > 0) {
      console.warn('[Audio Validation] Warnings:', validationResult.warnings);
    }
    
    // Check network connectivity before attempting upload
    const isConnected = await checkNetworkConnectivity();
    if (!isConnected) {
      throw new Error('No internet connection. Please check your network and try again.');
    }

    // Prepare form data for Edge Function
    const formData = new FormData();
    
    // Add audio file
    const audioFile = {
      uri: audioUri,
      type: 'audio/m4a',
      name: 'recording.m4a',
    };
    formData.append('audioFile', audioFile as any);
    
    // Add reference text for Azure pronunciation assessment
    formData.append('expectedText', expectedText);
    formData.append('storyId', storyId);
    formData.append('assessmentId', assessmentId);

    console.log('[Azure Analysis] Sending audio to Edge Function:', {
      audioUri,
      expectedTextLength: expectedText.length,
      storyId,
      assessmentId,
    });

    // Call Edge Function with timeout
    const { data, error: invokeError } = await supabase.functions.invoke('analyze-speech', {
      body: formData,
    });

    if (invokeError) {
      // Handle Azure-specific errors
      const errorMessage = invokeError.message.toLowerCase();
      
      if (errorMessage.includes('invalid key') || errorMessage.includes('unauthorized')) {
        throw new Error('Azure API authentication failed. Please check your Azure Speech Service credentials.');
      } else if (errorMessage.includes('region mismatch')) {
        throw new Error('Azure region mismatch. Please verify your Azure Speech Service region configuration.');
      } else if (errorMessage.includes('quota exceeded')) {
        throw new Error('Azure Speech Service quota exceeded. Please check your Azure Portal usage limits.');
      } else if (errorMessage.includes('timeout')) {
        throw new Error('Azure analysis timed out. Please try again with a shorter recording.');
      } else if (errorMessage.includes('audio format')) {
        throw new Error('Unsupported audio format. Please ensure the recording is in WAV or M4A format.');
      } else {
        throw invokeError;
      }
    }

    if (!data) {
      throw new Error('No response from Azure analysis service.');
    }

    console.log('[Azure Analysis] Received response:', {
      transcription: data.transcription?.substring(0, 50) + '...',
      accuracy: data.accuracy,
      pronunciationScore: data.pronunciationScore,
      wordCount: data.wordAnalysis?.length || 0,
    });

    // Validate response structure
    if (!data.wordAnalysis || !Array.isArray(data.wordAnalysis)) {
      throw new Error('Invalid response format from Azure analysis service.');
    }

    // Build word analysis from Azure response
    const wordAnalysis: WordAnalysis = {
      total_words: data.wordAnalysis.length,
      correct_words: data.wordAnalysis.filter((w: any) => w.status === 'correct').length,
      incorrect_words: data.wordAnalysis.filter((w: any) => w.status === 'mispronunciation').length,
      skipped_words: data.wordAnalysis.filter((w: any) => w.status === 'omission' || w.status === 'unspoken').length,
      self_corrections: 0,
      word_details: data.wordAnalysis,
    };

    return {
      transcription: data.transcription || '',
      wordAnalysis,
      accuracy: data.accuracy || 0,
      pronunciationScore: data.pronunciationScore || 0,
      fluencyScore: data.fluencyScore || 0,
      completenessScore: data.completenessScore || 0,
      wpm: data.wpm || 0,
      duration: data.duration || 0,
      error: null,
      validationWarnings: validationResult.warnings.length > 0 ? validationResult.warnings : undefined,
    };
  } catch (error) {
    const err = error as Error;
    const { userMessage, isNetworkError } = analyzeError(err);
    console.error('[Azure Analysis] Error:', {
      message: err.message,
      isNetworkError,
      userMessage,
    });

    // Log error for debugging
    await logActivity(
      'AZURE_ANALYSIS_ERROR',
      (await getCurrentUser()).user?.id || 'unknown',
      'Azure pronunciation assessment failed',
      {
        error: err.message,
        audioUri,
        storyId,
        assessmentId,
        isNetworkError,
      }
    );

    return {
      transcription: '',
      wordAnalysis: {
        total_words: 0,
        correct_words: 0,
        incorrect_words: 0,
        skipped_words: 0,
        self_corrections: 0,
        word_details: [],
      },
      accuracy: 0,
      pronunciationScore: 0,
      fluencyScore: 0,
      completenessScore: 0,
      wpm: 0,
      duration: 0,
      error: new Error(userMessage),
    };
  }
};
