import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { supabase } from '../api/supabaseClient';
import { Session, User as SupabaseUser, AuthChangeEvent } from '@supabase/supabase-js';
import { sessionManager } from '../utils/sessionManager';
import { sanitizeErrorMessage, getSessionExpirationMessage } from '../utils/errorSanitizer';
import { networkConnectivityManager } from '../utils/networkConnectivityManager';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface AuthState {
  user: SupabaseUser | null;
  session: Session | null;
  isLoading: boolean;
  isInitialized: boolean;
  error: Error | null;
  userFriendlyError: string | null;
}

interface AuthContextType extends AuthState {
  signOut: () => Promise<void>;
  refreshSession: () => Promise<void>;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SupabaseUser | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isInitialized, setIsInitialized] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [userFriendlyError, setUserFriendlyError] = useState<string | null>(null);
  
  // Ref to store the refresh timer
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  /**
   * Handle connectivity restoration - retry failed operations
   * **Validates: Requirements 5.2, 5.3**
   */
  const handleConnectivityRestored = useCallback(async () => {
    console.log('[AuthContext] Network connectivity restored, checking session status');
    
    try {
      // Get pending operations count for user feedback
      const status = networkConnectivityManager.getStatus();
      const pendingCount = status.pendingOperationsCount;
      
      if (pendingCount > 0) {
        console.log(`[AuthContext] Retrying ${pendingCount} pending operations after connectivity restoration`);
      }
      
      // If we have a session but it might have failed to refresh due to network issues,
      // try to refresh it now that connectivity is restored
      if (session && !sessionManager.isSessionValid(session)) {
        console.log('[AuthContext] Attempting session refresh after connectivity restoration');
        await networkConnectivityManager.refreshSessionWithNetworkRetry();
      }
    } catch (error) {
      console.error('[AuthContext] Failed to refresh session after connectivity restoration:', error);
      
      // Set user-friendly error for network issues
      if (error && typeof error === 'object' && 'message' in error) {
        const sanitizedMessage = sanitizeErrorMessage(error as Error);
        setUserFriendlyError(sanitizedMessage);
      }
    }
  }, [session]);

  // Monitor network connectivity
  const { isOffline } = useNetworkStatus(handleConnectivityRestored);

  // Update network connectivity manager when network status changes
  useEffect(() => {
    networkConnectivityManager.setNetworkStatus(!isOffline);
  }, [isOffline]);

  /**
   * Store session tokens in persistent storage
   * **Validates: Requirements 1.1, 1.2, 2.2**
   */
  const storeSession = useCallback(async (session: Session | null) => {
    try {
      if (session) {
        await AsyncStorage.setItem('supabase_session', JSON.stringify(session));
        console.log('[AuthContext] Session stored successfully');
      } else {
        await AsyncStorage.removeItem('supabase_session');
        console.log('[AuthContext] Session cleared from storage');
      }
    } catch (error) {
      console.error('[AuthContext] Failed to store session:', error);
    }
  }, []);

  /**
   * Restore session from persistent storage
   * **Validates: Requirements 1.3, 1.4, 1.5**
   */
  const restoreSession = useCallback(async () => {
    try {
      const storedSession = await AsyncStorage.getItem('supabase_session');
      if (storedSession) {
        const session = JSON.parse(storedSession) as Session;
        
        // Validate session is not expired
        const now = Math.floor(Date.now() / 1000);
        if (session.expires_at && session.expires_at > now) {
          console.log('[AuthContext] Restored valid session from storage');
          return session;
        } else {
          console.log('[AuthContext] Stored session expired, clearing');
          await AsyncStorage.removeItem('supabase_session');
          return null;
        }
      }
      return null;
    } catch (error) {
      console.error('[AuthContext] Failed to restore session:', error);
      return null;
    }
  }, []);

  /**
   * Schedule automatic token refresh before expiration
   * **Validates: Requirements 2.1**
   */
  const scheduleTokenRefresh = useCallback((session: Session | null) => {
    // Clear existing timer
    if (refreshTimerRef.current) {
      clearTimeout(refreshTimerRef.current);
      refreshTimerRef.current = null;
    }

    if (!session?.expires_at) {
      return;
    }

    const expiresAt = session.expires_at * 1000; // Convert to milliseconds
    const now = Date.now();
    const timeUntilExpiry = expiresAt - now;
    
    // Refresh 5 minutes before expiration, but at least 1 minute from now
    const refreshBuffer = 5 * 60 * 1000; // 5 minutes in milliseconds
    const minDelay = 60 * 1000; // 1 minute minimum
    const refreshDelay = Math.max(timeUntilExpiry - refreshBuffer, minDelay);

    if (refreshDelay > 0) {
      console.log(`[AuthContext] Scheduling token refresh in ${Math.round(refreshDelay / 1000)} seconds`);
      
      refreshTimerRef.current = setTimeout(async () => {
        try {
          console.log('[AuthContext] Proactive token refresh triggered');
          await performAutomaticRefresh();
        } catch (error) {
          console.error('[AuthContext] Automatic token refresh failed:', error);
        }
      }, refreshDelay);
    } else {
      console.log('[AuthContext] Token is already expired or expiring very soon');
    }
  }, []);

  /**
   * Handle session expiration
   * **Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 8.5**
   */
  const handleSessionExpiration = useCallback((error: Error) => {
    console.log('[AuthContext] Session expired', new Date().toISOString());
    
    // Log technical details for debugging
    console.error('[AuthContext] Session expiration details:', error, new Date().toISOString());
    
    // Clear all auth data
    setSession(null);
    setUser(null);
    setError(error);
    
    // Set user-friendly error message
    const friendlyMessage = getSessionExpirationMessage(error);
    setUserFriendlyError(friendlyMessage);
    
    // Clear any scheduled refresh
    if (refreshTimerRef.current) {
      clearTimeout(refreshTimerRef.current);
      refreshTimerRef.current = null;
    }
    
    // Clear session from storage
    sessionManager.clearSession().catch((clearError) => {
      console.error('[AuthContext] Failed to clear session:', clearError);
    });
  }, []);

  /**
   * Perform automatic token refresh with network awareness
   * **Validates: Requirements 2.1, 2.3, 5.2, 5.3, 8.3, 8.4**
   */
  const performAutomaticRefresh = useCallback(async () => {
    try {
      console.log('[AuthContext] Starting automatic token refresh');
      
      // Use network-aware refresh that will retry on connectivity restoration
      const newSession = await networkConnectivityManager.refreshSessionWithNetworkRetry();
      
      if (newSession) {
        console.log('[AuthContext] Token refreshed successfully', new Date().toISOString());
        setSession(newSession);
        setUser(newSession.user);
        setError(null);
        setUserFriendlyError(null);
        
        // Schedule next refresh
        scheduleTokenRefresh(newSession);
      } else {
        throw new Error('Token refresh returned null session');
      }
    } catch (error) {
      console.error('[AuthContext] Refresh failure:', error, new Date().toISOString());
      
      // Check if this is a session expiration error
      const errorMessage = (error as Error).message?.toLowerCase() || '';
      const isSessionExpired = errorMessage.includes('invalid') && 
                              (errorMessage.includes('token') || errorMessage.includes('session'));
      
      if (isSessionExpired) {
        handleSessionExpiration(error as Error);
      } else {
        // Handle other refresh failures - but don't immediately logout for network errors
        // The network connectivity manager will retry when connectivity is restored
        const isNetworkRelated = errorMessage.includes('network') || 
                                errorMessage.includes('timeout') || 
                                errorMessage.includes('connection');
        
        if (isNetworkRelated && !isOffline) {
          // Network error but we think we're online - show error but keep session
          console.log('[AuthContext] Network error during refresh, but connectivity appears available');
          setError(error as Error);
          setUserFriendlyError('Unable to refresh session. Please check your internet connection.');
        } else if (isOffline) {
          // We're offline - the network manager will handle retry when connectivity returns
          console.log('[AuthContext] Refresh failed due to offline status, will retry when connectivity restored');
          setError(error as Error);
          setUserFriendlyError('You are currently offline. Session will be refreshed when connectivity is restored.');
        } else {
          // Other non-network errors - logout
          setSession(null);
          setUser(null);
          setError(error as Error);
          setUserFriendlyError(sanitizeErrorMessage(error));
          
          // Clear any scheduled refresh
          if (refreshTimerRef.current) {
            clearTimeout(refreshTimerRef.current);
            refreshTimerRef.current = null;
          }
        }
      }
    }
  }, [scheduleTokenRefresh, handleSessionExpiration, isOffline]);

  /**
   * Initialize session from storage on app start
   * **Validates: Requirements 1.3, 1.4, 1.5, 4.4, 4.5**
   */
  const initializeSession = useCallback(async () => {
    try {
      setIsLoading(true);
      console.log('[AuthContext] Initializing session from storage...');
      
      // First try to restore from local storage
      const storedSession = await restoreSession();
      
      if (storedSession) {
        console.log('[AuthContext] Session restored from storage', new Date().toISOString());
        setSession(storedSession);
        setUser(storedSession.user);
        setError(null);
        setUserFriendlyError(null);
        
        // Schedule automatic refresh for restored session
        scheduleTokenRefresh(storedSession);
      } else {
        // Fallback to Supabase session check
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();
        
        if (sessionError) {
          console.error('[AuthContext] Session initialization error:', sessionError);
          
          // Check if this is a session expiration error
          const errorMessage = sessionError.message?.toLowerCase() || '';
          const isSessionExpired = errorMessage.includes('invalid') && 
                                  (errorMessage.includes('token') || errorMessage.includes('session'));
          
          if (isSessionExpired) {
            handleSessionExpiration(sessionError);
          } else {
            setError(sessionError);
            setUserFriendlyError(sanitizeErrorMessage(sessionError));
          }
          
          setSession(null);
          setUser(null);
        } else if (session) {
          // Validate session is not expired
          if (sessionManager.isSessionValid(session)) {
            console.log('[AuthContext] Session restored from Supabase', new Date().toISOString());
            setSession(session);
            setUser(session.user);
            setError(null);
            setUserFriendlyError(null);
            
            // Store the session for future use
            await storeSession(session);
            
            // Schedule automatic refresh for restored session
            scheduleTokenRefresh(session);
          } else {
            console.log('Restored session is expired');
            const expiredError = new Error('Session expired');
            handleSessionExpiration(expiredError);
          }
        } else {
          console.log('No valid session found');
          setSession(null);
          setUser(null);
          setError(null);
          setUserFriendlyError(null);
        }
      }
    } catch (err) {
      console.error('Unexpected error during session initialization:', err);
      setError(err as Error);
      setUserFriendlyError(sanitizeErrorMessage(err));
      setSession(null);
      setUser(null);
    } finally {
      setIsLoading(false);
      setIsInitialized(true);
    }
  }, [restoreSession, storeSession, scheduleTokenRefresh, handleSessionExpiration]);

  /**
   * Handle INITIAL_SESSION event
   * **Validates: Requirements 4.4, 4.5**
   */
  const handleInitialSession = useCallback((session: Session | null) => {
    if (session) {
      // Validate session is not expired
      if (sessionManager.isSessionValid(session)) {
        console.log('Initial session found');
        setSession(session);
        setUser(session.user);
        setError(null);
        setUserFriendlyError(null);
        
        // Schedule automatic refresh for restored session
        scheduleTokenRefresh(session);
      } else {
        console.log('Initial session is expired');
        const expiredError = new Error('Initial session expired');
        handleSessionExpiration(expiredError);
      }
    } else {
      console.log('No initial session');
      setSession(null);
      setUser(null);
      setError(null);
      setUserFriendlyError(null);
    }
    setIsInitialized(true);
    setIsLoading(false);
  }, [scheduleTokenRefresh, handleSessionExpiration]);

  /**
   * Handle SIGNED_IN event
   * **Validates: Requirements 1.1, 4.1**
   */
  const handleSignedIn = useCallback(async (session: Session | null) => {
    console.log('[AuthContext] Session created', new Date().toISOString());
    setSession(session);
    setUser(session?.user || null);
    setError(null);
    setUserFriendlyError(null);
    
    // Store session in persistent storage
    await storeSession(session);
    
    // Schedule automatic refresh for new session
    if (session) {
      scheduleTokenRefresh(session);
    }
  }, [scheduleTokenRefresh, storeSession]);

  /**
   * Handle SIGNED_OUT event
   * **Validates: Requirements 1.5, 4.2**
   */
  const handleSignedOut = useCallback(async () => {
    console.log('[AuthContext] User signed out');
    setSession(null);
    setUser(null);
    setError(null);
    setUserFriendlyError(null);
    
    // Clear session from storage
    await storeSession(null);
    
    // Clear any scheduled refresh
    if (refreshTimerRef.current) {
      clearTimeout(refreshTimerRef.current);
      refreshTimerRef.current = null;
    }
    
    // Clear any pending network operations
    networkConnectivityManager.clearPendingOperations();
  }, [storeSession]);

  /**
   * Handle TOKEN_REFRESHED event
   * **Validates: Requirements 2.2, 4.3**
   */
  const handleTokenRefreshed = useCallback(async (session: Session | null) => {
    console.log('[AuthContext] Token refreshed successfully');
    setSession(session);
    setUser(session?.user || null);
    setError(null);
    setUserFriendlyError(null);
    
    // Store updated session in persistent storage
    await storeSession(session);
    
    // Schedule next automatic refresh
    if (session) {
      scheduleTokenRefresh(session);
    }
  }, [scheduleTokenRefresh, storeSession]);

  /**
   * Handle USER_UPDATED event
   */
  const handleUserUpdated = useCallback((session: Session | null) => {
    console.log('User updated');
    setSession(session);
    setUser(session?.user || null);
  }, []);

  /**
   * Handle auth state changes
   * **Validates: Requirements 9.1**
   */
  const handleAuthStateChange = useCallback((event: AuthChangeEvent, session: Session | null) => {
    console.log('Auth state changed:', event);
    
    switch (event) {
      case 'INITIAL_SESSION':
        handleInitialSession(session);
        break;
      case 'SIGNED_IN':
        handleSignedIn(session);
        break;
      case 'SIGNED_OUT':
        handleSignedOut();
        break;
      case 'TOKEN_REFRESHED':
        handleTokenRefreshed(session);
        break;
      case 'USER_UPDATED':
        handleUserUpdated(session);
        break;
      default:
        console.log('Unhandled auth event:', event);
    }
  }, [handleInitialSession, handleSignedIn, handleSignedOut, handleTokenRefreshed, handleUserUpdated]);

  useEffect(() => {
    // Initialize session from storage
    initializeSession();

    // Listen to auth state changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(handleAuthStateChange);

    return () => {
      subscription.unsubscribe();
      
      // Clear refresh timer on cleanup
      if (refreshTimerRef.current) {
        clearTimeout(refreshTimerRef.current);
        refreshTimerRef.current = null;
      }
    };
  }, [initializeSession, handleAuthStateChange]);

  /**
   * Clear error state
   */
  const clearError = useCallback(() => {
    setError(null);
    setUserFriendlyError(null);
  }, []);

  /**
   * Sign out the current user
   */
  const signOut = useCallback(async () => {
    try {
      await supabase.auth.signOut();
    } catch (err) {
      console.error('Sign out error:', err);
      setError(err as Error);
      setUserFriendlyError(sanitizeErrorMessage(err));
    }
  }, []);

  /**
   * Manually refresh the session
   */
  const refreshSession = useCallback(async () => {
    try {
      const { data: { session }, error: refreshError } = await supabase.auth.refreshSession();
      if (refreshError) throw refreshError;
      setSession(session);
      setUser(session?.user || null);
      setError(null);
      setUserFriendlyError(null);
      
      // Schedule automatic refresh for the new session
      scheduleTokenRefresh(session);
    } catch (err) {
      console.error('Refresh session error:', err);
      
      // Check if this is a session expiration error
      const errorMessage = (err as Error).message?.toLowerCase() || '';
      const isSessionExpired = errorMessage.includes('invalid') && 
                              (errorMessage.includes('token') || errorMessage.includes('session'));
      
      if (isSessionExpired) {
        handleSessionExpiration(err as Error);
      } else {
        setError(err as Error);
        setUserFriendlyError(sanitizeErrorMessage(err));
      }
    }
  }, [scheduleTokenRefresh, handleSessionExpiration]);

  const value: AuthContextType = {
    user,
    session,
    isLoading,
    isInitialized,
    error,
    userFriendlyError,
    signOut,
    refreshSession,
    clearError,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

/**
 * Hook to access auth context
 */
export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
