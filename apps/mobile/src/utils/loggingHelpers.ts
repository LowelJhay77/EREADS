import { supabase } from '../api/supabaseClient';

// Event type constants for system logging
export const USER_LOGIN = 'user_login';
export const USER_LOGOUT = 'user_logout';
export const STUDENT_CREATED = 'student_created';
export const STUDENT_UPDATED = 'student_updated';
export const STUDENT_DELETED = 'student_deleted';
export const ASSESSMENT_COMPLETED = 'assessment_completed';
export const STORY_CREATED = 'story_created';
export const STORY_UPDATED = 'story_updated';
export const STORY_DELETED = 'story_deleted';
export const TEACHER_DELETED = 'teacher_deleted';
export const CONTENT_CREATED = 'content_created';
export const SETTINGS_MODIFIED = 'settings_modified';

/**
 * Log an activity to the system_logs table
 * 
 * @param eventType - The type of event being logged (use exported constants)
 * @param actorId - The ID of the user performing the action
 * @param description - A human-readable description of the action
 * @param metadata - Additional data about the event (stored as JSON)
 * 
 * This function handles logging failures gracefully without throwing errors.
 * If logging fails, the error is logged to the console for debugging.
 * 
 * **Validates: Requirements 21.10**
 */
export async function logActivity(
  eventType: string,
  actorId: string,
  description: string,
  metadata: any = {}
): Promise<void> {
  try {
    const { error } = await supabase
      .from('system_logs')
      .insert({
        actor_id: actorId,
        event_type: eventType,
        description: description,
        metadata: metadata,
        created_at: new Date().toISOString(),
      });

    if (error) {
      console.error('Failed to log activity:', error);
      console.error('Event details:', { eventType, actorId, description, metadata });
    }
  } catch (error) {
    console.error('Exception logging activity:', error);
    console.error('Event details:', { eventType, actorId, description, metadata });
  }
}
