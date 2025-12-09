import { supabase } from '../api/supabaseClient';
import { User, UserRole } from '../types/auth';

/**
 * Check if a session is valid and not expired
 */
export const isSessionValid = (expiresAt?: number): boolean => {
  if (!expiresAt) {
    return false;
  }
  
  const currentTime = Math.floor(Date.now() / 1000);
  return expiresAt > currentTime;
};

/**
 * Get the user's role from the session
 */
export const getUserRole = async (userId: string): Promise<UserRole | null> => {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', userId)
      .single();

    if (error || !data) {
      return null;
    }

    return data.role as UserRole;
  } catch (error) {
    console.error('Error fetching user role:', error);
    return null;
  }
};

/**
 * Get the full user profile including role
 */
export const getUserProfile = async (userId: string): Promise<User | null> => {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, email, role, name')
      .eq('id', userId)
      .single();

    if (error || !data) {
      return null;
    }

    return data as User;
  } catch (error) {
    console.error('Error fetching user profile:', error);
    return null;
  }
};

/**
 * Clear all session data
 * Note: This directly calls Supabase auth. Consider using AuthContext.signOut() in components.
 */
export const clearSession = async (): Promise<void> => {
  try {
    await supabase.auth.signOut();
  } catch (error) {
    console.error('Error clearing session:', error);
  }
};

/**
 * Refresh the current session
 * Note: This directly calls Supabase auth. Consider using AuthContext.refreshSession() in components.
 */
export const refreshSession = async (): Promise<boolean> => {
  try {
    const { data, error } = await supabase.auth.refreshSession();
    
    if (error || !data.session) {
      return false;
    }
    
    return true;
  } catch (error) {
    console.error('Error refreshing session:', error);
    return false;
  }
};

/**
 * Check if the current session is expired
 * Note: This directly calls Supabase auth. Consider using AuthContext.session in components.
 */
export const isSessionExpired = async (): Promise<boolean> => {
  try {
    const { data, error } = await supabase.auth.getSession();
    
    if (error || !data.session) {
      return true;
    }
    
    // Check if session has an expiration time
    if (data.session.expires_at) {
      const expiresAt = data.session.expires_at;
      const currentTime = Math.floor(Date.now() / 1000);
      return expiresAt <= currentTime;
    }
    
    return false;
  } catch (error) {
    console.error('Error checking session expiration:', error);
    return true;
  }
};

/**
 * Check if the current user has a specific role
 */
export const hasRole = (user: User | null, role: UserRole): boolean => {
  return user?.role === role;
};

/**
 * Check if the current user is an admin
 */
export const isAdmin = (user: User | null): boolean => {
  return hasRole(user, 'admin');
};

/**
 * Check if the current user is a teacher
 */
export const isTeacher = (user: User | null): boolean => {
  return hasRole(user, 'teacher');
};

/**
 * Format authentication error messages for display
 */
export const formatAuthError = (error: Error | null): string => {
  if (!error) {
    return 'An unknown error occurred';
  }

  const errorMessage = error.message.toLowerCase();

  if (errorMessage.includes('invalid login credentials')) {
    return 'Invalid email or password';
  }

  if (errorMessage.includes('email not confirmed')) {
    return 'Please confirm your email address';
  }

  if (errorMessage.includes('network')) {
    return 'Network error. Please check your connection';
  }

  if (errorMessage.includes('timeout')) {
    return 'Request timed out. Please try again';
  }

  return error.message;
};
