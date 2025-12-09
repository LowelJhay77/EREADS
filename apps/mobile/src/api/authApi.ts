import { supabase } from './supabaseClient';
import { User } from '../types/auth';
import { logActivity, USER_LOGIN, USER_LOGOUT } from '../utils/loggingHelpers';
import { calculatePasswordStrength } from '../utils/validation';
import * as Device from 'expo-device';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Sign in with email and password
 * Logs user_login event on successful authentication
 * **Validates: Requirements 21.1**
 */
export const login = async (email: string, password: string) => {
  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      throw error;
    }

    // If login successful, get user profile and log the event
    if (data.user) {
      // Store login timestamp for session duration calculation
      await AsyncStorage.setItem('session_start_time', new Date().toISOString());
      
      // Get user profile to retrieve role
      const { profile } = await getUserProfile(data.user.id);
      
      if (profile) {
        // Gather device information
        const deviceInfo = {
          brand: Device.brand,
          modelName: Device.modelName,
          osName: Device.osName,
          osVersion: Device.osVersion,
          deviceType: Device.deviceType,
        };

        // Log the login event
        await logActivity(
          USER_LOGIN,
          data.user.id,
          `User ${email} logged in`,
          {
            email: email,
            role: profile.role,
            device_info: deviceInfo,
          }
        );
      }
    }

    return { data, error: null };
  } catch (error) {
    return { data: null, error: error as Error };
  }
};

/**
 * Sign up with email and password
 * **Validates: Requirements 2.2, 2.3, 2.4, 3.3, 4.2, 9.1, 9.2, 9.3**
 */
export const signUp = async (
  email: string,
  password: string,
  firstName: string,
  lastName: string,
  middleInitial: string,
  passcode: string,
  schoolName?: string
) => {
  try {
    // Create auth user with metadata
    // The handle_new_user() trigger will automatically create the profile
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: 'eread://dashboard', // Configure redirect URL for email confirmation
        data: {
          first_name: firstName,
          last_name: lastName,
          middle_initial: middleInitial || null,
          passcode: passcode,
          role: 'teacher',
          school_name: schoolName || 'Pasonanca Elementary School',
          // Keep full_name for backward compatibility
          full_name: middleInitial 
            ? `${firstName} ${middleInitial}. ${lastName}`
            : `${firstName} ${lastName}`,
          name: middleInitial 
            ? `${firstName} ${middleInitial}. ${lastName}`
            : `${firstName} ${lastName}`,
        },
      },
    });

    if (error) {
      throw error;
    }

    if (!data.user) {
      throw new Error('User creation failed');
    }

    return { data, error: null };
  } catch (error) {
    return { data: null, error: error as Error };
  }
};

/**
 * Sign out the current user
 * Logs user_logout event with session duration
 * **Validates: Requirements 21.2**
 */
export const logout = async () => {
  try {
    // Get current user info before logging out
    const { data: { user } } = await supabase.auth.getUser();
    let userEmail = '';
    let sessionDuration = 0;

    if (user) {
      // Get user profile for email
      const { profile } = await getUserProfile(user.id);
      userEmail = profile?.email || '';

      // Calculate session duration
      const sessionStartTime = await AsyncStorage.getItem('session_start_time');
      if (sessionStartTime) {
        const startTime = new Date(sessionStartTime).getTime();
        const endTime = new Date().getTime();
        sessionDuration = Math.floor((endTime - startTime) / 1000); // Duration in seconds
      }

      // Log the logout event before actually logging out
      await logActivity(
        USER_LOGOUT,
        user.id,
        `User ${userEmail} logged out`,
        {
          email: userEmail,
          session_duration: sessionDuration,
        }
      );
    }

    // Clear session start time
    await AsyncStorage.removeItem('session_start_time');

    const { error } = await supabase.auth.signOut();

    if (error) {
      throw error;
    }

    return { error: null };
  } catch (error) {
    return { error: error as Error };
  }
};

/**
 * Get the current session
 */
export const getSession = async () => {
  try {
    const { data, error } = await supabase.auth.getSession();

    if (error) {
      throw error;
    }

    return { data, error: null };
  } catch (error) {
    return { data: null, error: error as Error };
  }
};

/**
 * Get the current user
 */
export const getCurrentUser = async () => {
  try {
    const { data: { user }, error } = await supabase.auth.getUser();

    if (error) {
      throw error;
    }

    return { user, error: null };
  } catch (error) {
    return { user: null, error: error as Error };
  }
};

/**
 * Get user profile with role from the profiles table
 * **Validates: Requirements 9.5**
 */
export const getUserProfile = async (userId: string): Promise<{ profile: User | null; error: Error | null }> => {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, email, role, first_name, last_name, middle_initial, passcode, full_name, school_name, profile_picture_url')
      .eq('id', userId)
      .single();

    if (error) {
      throw error;
    }

    // Construct name from structured fields, fallback to full_name for backward compatibility
    let name: string;
    if (data.first_name && data.last_name) {
      name = data.middle_initial 
        ? `${data.first_name} ${data.middle_initial}. ${data.last_name}`
        : `${data.first_name} ${data.last_name}`;
    } else if (data.full_name) {
      name = data.full_name;
    } else {
      name = data.email?.split('@')[0] || 'User';
    }

    const profile = {
      ...data,
      name,
    } as User;

    return { profile, error: null };
  } catch (error) {
    return { profile: null, error: error as Error };
  }
};

/**
 * Check if user session is valid and get user with role
 */
export const checkSession = async (): Promise<{ user: User | null; error: Error | null }> => {
  try {
    // Get current session
    const { data: sessionData, error: sessionError } = await getSession();

    if (sessionError || !sessionData.session) {
      return { user: null, error: sessionError };
    }

    // Get user profile with role
    const { profile, error: profileError } = await getUserProfile(sessionData.session.user.id);

    if (profileError || !profile) {
      return { user: null, error: profileError };
    }

    return { user: profile, error: null };
  } catch (error) {
    return { user: null, error: error as Error };
  }
};

/**
 * Verify email confirmation token
 * This is called when user clicks the confirmation link in their email
 * **Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5**
 */
export const verifyEmailConfirmation = async (
  token: string,
  type: 'signup' | 'email_change' = 'signup'
): Promise<{ 
  user: User | null; 
  error: Error | null;
  isVerified: boolean;
}> => {
  try {
    // Verify the token with Supabase
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: token,
      type: type,
    });

    if (error) {
      // Token is invalid or expired
      console.error('Email confirmation error:', error);
      return { 
        user: null, 
        error: new Error('Invalid or expired confirmation link'), 
        isVerified: false 
      };
    }

    if (!data.user) {
      return { 
        user: null, 
        error: new Error('User not found'), 
        isVerified: false 
      };
    }

    // Get user profile with role
    const { profile, error: profileError } = await getUserProfile(data.user.id);

    if (profileError || !profile) {
      return { 
        user: null, 
        error: profileError || new Error('Profile not found'), 
        isVerified: false 
      };
    }

    // Email is now verified and session is created
    return { 
      user: profile, 
      error: null, 
      isVerified: true 
    };
  } catch (error) {
    console.error('Unexpected error during email confirmation:', error);
    return { 
      user: null, 
      error: error as Error, 
      isVerified: false 
    };
  }
};

/**
 * Check if email exists in the database
 * Used for password reset flow to verify email before sending OTP
 * **Validates: Requirements 4.3**
 */
export const checkEmailExists = async (email: string): Promise<{ exists: boolean; error: Error | null }> => {
  try {
    // Query the profiles table to check if email exists
    const { data, error } = await supabase
      .from('profiles')
      .select('id')
      .eq('email', email)
      .maybeSingle();

    if (error) {
      console.error('Error checking email existence:', error);
      return { exists: false, error };
    }

    return { exists: data !== null, error: null };
  } catch (error) {
    console.error('Unexpected error checking email:', error);
    return { exists: false, error: error as Error };
  }
};

/**
 * Send OTP for password reset
 * Checks if email exists and sends OTP via Supabase Auth (which uses Resend)
 * Always returns generic message for security (prevents email enumeration)
 * **Validates: Requirements 4.3, 4.4, 4.5, 9.1, 9.4**
 */
export const sendPasswordResetOTP = async (
  email: string
): Promise<{ 
  success: boolean; 
  error: Error | null;
  message: string;
}> => {
  try {
    // Check if email exists in database
    const { exists, error: checkError } = await checkEmailExists(email);

    if (checkError) {
      // Log the error but don't reveal it to the user
      console.error('Error checking email existence:', checkError);
      await logActivity(
        'password_reset_error',
        'system',
        `Failed to check email existence for password reset: ${email}`,
        { email, error: checkError.message }
      );
    }

    // Only send OTP if email exists
    if (exists) {
      // Send password reset email via Supabase Auth
      // Supabase will use Resend API configured in the dashboard
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: 'eread://reset-password',
      });

      if (resetError) {
        // Log the error for debugging
        console.error('Error sending password reset OTP:', resetError);
        await logActivity(
          'password_reset_error',
          'system',
          `Failed to send password reset OTP to: ${email}`,
          { email, error: resetError.message }
        );
        
        // Return generic message to prevent email enumeration
        return {
          success: false,
          error: resetError,
          message: 'If the email exists, an OTP has been sent',
        };
      }

      // Log successful OTP send
      await logActivity(
        'password_reset_otp_sent',
        'system',
        `Password reset OTP sent to: ${email}`,
        { email }
      );
    } else {
      // Email doesn't exist, but log this for security monitoring
      await logActivity(
        'password_reset_attempt',
        'system',
        `Password reset attempted for non-existent email: ${email}`,
        { email }
      );
    }

    // Always return generic success message (security - prevent email enumeration)
    return {
      success: true,
      error: null,
      message: 'If the email exists, an OTP has been sent',
    };
  } catch (error) {
    console.error('Unexpected error sending password reset OTP:', error);
    
    // Log the error
    await logActivity(
      'password_reset_error',
      'system',
      `Unexpected error during password reset for: ${email}`,
      { email, error: (error as Error).message }
    );

    // Return generic message even on error
    return {
      success: false,
      error: error as Error,
      message: 'If the email exists, an OTP has been sent',
    };
  }
};

/**
 * Verify OTP for password reset
 * Validates OTP format and verifies with Supabase Auth
 * **Validates: Requirements 5.3, 5.4, 5.5**
 */
export const verifyPasswordResetOTP = async (
  email: string,
  otp: string
): Promise<{
  success: boolean;
  error: Error | null;
  message: string;
}> => {
  try {
    // Validate OTP format (exactly 6 digits)
    if (!/^\d{6}$/.test(otp)) {
      return {
        success: false,
        error: new Error('Invalid OTP format'),
        message: 'Please enter a valid 6-digit code',
      };
    }

    // Verify OTP with Supabase Auth
    const { data, error: verifyError } = await supabase.auth.verifyOtp({
      email,
      token: otp,
      type: 'recovery',
    });

    if (verifyError) {
      // Log the error for debugging
      console.error('Error verifying OTP:', verifyError);
      await logActivity(
        'password_reset_otp_verification_failed',
        'system',
        `Failed to verify OTP for: ${email}`,
        { email, error: verifyError.message }
      );

      return {
        success: false,
        error: verifyError,
        message: 'Invalid code. Please try again.',
      };
    }

    if (!data.user) {
      return {
        success: false,
        error: new Error('User not found'),
        message: 'Invalid code. Please try again.',
      };
    }

    // Log successful OTP verification
    await logActivity(
      'password_reset_otp_verified',
      data.user.id,
      `OTP verified successfully for: ${email}`,
      { email }
    );

    return {
      success: true,
      error: null,
      message: 'Code verified successfully',
    };
  } catch (error) {
    console.error('Unexpected error verifying OTP:', error);
    
    // Log the error
    await logActivity(
      'password_reset_otp_verification_error',
      'system',
      `Unexpected error verifying OTP for: ${email}`,
      { email, error: (error as Error).message }
    );

    return {
      success: false,
      error: error as Error,
      message: 'Invalid code. Please try again.',
    };
  }
};

/**
 * Reset password after OTP verification
 * Validates password strength and updates user password
 * **Validates: Requirements 6.2, 6.3, 6.4, 6.5, 7.5**
 */
export const resetPassword = async (
  password: string,
  confirmPassword: string
): Promise<{
  success: boolean;
  error: Error | null;
  message: string;
}> => {
  try {
    // Validate that passwords match
    if (password !== confirmPassword) {
      return {
        success: false,
        error: new Error('Passwords do not match'),
        message: 'Passwords do not match',
      };
    }

    // Validate password strength (minimum "Average")
    const strength = calculatePasswordStrength(password);
    if (strength === 'weak') {
      return {
        success: false,
        error: new Error('Password too weak'),
        message: 'Password must be at least Average strength',
      };
    }

    // Get current user
    const { data: { user }, error: userError } = await supabase.auth.getUser();

    if (userError || !user) {
      console.error('Error getting current user:', userError);
      return {
        success: false,
        error: userError || new Error('User not found'),
        message: 'Failed to update password. Please try again.',
      };
    }

    // Update password in Supabase Auth
    const { error: updateError } = await supabase.auth.updateUser({
      password: password,
    });

    if (updateError) {
      // Log the error for debugging
      console.error('Error updating password:', updateError);
      await logActivity(
        'password_reset_failed',
        user.id,
        `Failed to reset password for user: ${user.email}`,
        { email: user.email, error: updateError.message }
      );

      return {
        success: false,
        error: updateError,
        message: 'Failed to update password. Please try again.',
      };
    }

    // Log successful password reset
    await logActivity(
      'password_reset_success',
      user.id,
      `Password reset successfully for user: ${user.email}`,
      { email: user.email }
    );

    return {
      success: true,
      error: null,
      message: 'Password successfully changed!',
    };
  } catch (error) {
    console.error('Unexpected error resetting password:', error);
    
    // Try to log the error if we can get user info
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        await logActivity(
          'password_reset_error',
          user.id,
          `Unexpected error resetting password for: ${user.email}`,
          { email: user.email, error: (error as Error).message }
        );
      }
    } catch (logError) {
      console.error('Failed to log password reset error:', logError);
    }

    return {
      success: false,
      error: error as Error,
      message: 'Failed to update password. Please try again.',
    };
  }
};
