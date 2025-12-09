import { supabase } from '../api/supabaseClient';
import { Session } from '@supabase/supabase-js';

/**
 * SessionManager coordinates token refresh operations and request queueing
 * to prevent race conditions and duplicate refresh attempts.
 */
class SessionManager {
  private refreshInProgress = false;
  private refreshPromise: Promise<Session | null> | null = null;
  private requestQueue: Array<{
    request: () => Promise<any>;
    resolve: (value: any) => void;
    reject: (error: any) => void;
  }> = [];

  /**
   * Refreshes the session, preventing duplicate refresh operations.
   * If a refresh is already in progress, returns the existing promise.
   * @returns Promise resolving to the new session or null
   */
  async refreshSession(): Promise<Session | null> {
    // If refresh already in progress, return existing promise
    if (this.refreshInProgress && this.refreshPromise) {
      console.log('[SessionManager] Refresh already in progress, returning existing promise');
      return this.refreshPromise;
    }

    console.log('[SessionManager] Starting token refresh');
    this.refreshInProgress = true;
    this.refreshPromise = this._performRefresh();

    try {
      const session = await this.refreshPromise;
      console.log('[SessionManager] Token refresh completed successfully');
      
      // Process queued requests with new session
      await this._processQueue(session);
      
      return session;
    } catch (error) {
      console.error('[SessionManager] Token refresh failed:', error);
      
      // Reject all queued requests
      await this._rejectQueue(error);
      
      throw error;
    } finally {
      this.refreshInProgress = false;
      this.refreshPromise = null;
    }
  }

  /**
   * Performs the actual token refresh operation.
   * @private
   */
  private async _performRefresh(): Promise<Session | null> {
    try {
      const { data: { session }, error } = await supabase.auth.refreshSession();
      
      if (error) {
        console.error('[SessionManager] Token refresh error:', error.message);
        throw error;
      }

      return session;
    } catch (error) {
      console.error('[SessionManager] Unexpected error during token refresh:', error);
      throw error;
    }
  }

  /**
   * Queues a request to be executed after token refresh completes.
   * If no refresh is in progress, executes immediately.
   * @param request Function that returns a promise
   * @returns Promise resolving to the request result
   */
  async queueRequest<T>(request: () => Promise<T>): Promise<T> {
    if (this.refreshInProgress) {
      console.log('[SessionManager] Queueing request during token refresh');
      
      return new Promise<T>((resolve, reject) => {
        this.requestQueue.push({
          request,
          resolve,
          reject,
        });
      });
    }
    
    // No refresh in progress, execute immediately
    return request();
  }

  /**
   * Processes all queued requests after successful refresh.
   * @private
   */
  private async _processQueue(session: Session | null): Promise<void> {
    if (this.requestQueue.length === 0) {
      return;
    }

    console.log(`[SessionManager] Processing ${this.requestQueue.length} queued requests`);
    
    const queue = [...this.requestQueue];
    this.requestQueue = [];

    for (const { request, resolve, reject } of queue) {
      try {
        const result = await request();
        resolve(result);
      } catch (error) {
        reject(error);
      }
    }
  }

  /**
   * Rejects all queued requests when refresh fails.
   * @private
   */
  private async _rejectQueue(error: any): Promise<void> {
    if (this.requestQueue.length === 0) {
      return;
    }

    console.log(`[SessionManager] Rejecting ${this.requestQueue.length} queued requests due to refresh failure`);
    
    const queue = [...this.requestQueue];
    this.requestQueue = [];

    for (const { reject } of queue) {
      reject(error);
    }
  }

  /**
   * Validates if a session is still valid (not expired or about to expire).
   * @param session Session to validate
   * @returns true if session is valid, false otherwise
   */
  isSessionValid(session: Session | null): boolean {
    if (!session) {
      return false;
    }
    
    const expiresAt = session.expires_at;
    if (!expiresAt) {
      return false;
    }

    // Check if session expires in less than 60 seconds
    const now = Math.floor(Date.now() / 1000);
    const isValid = expiresAt > now + 60;
    
    if (!isValid) {
      console.log('[SessionManager] Session is expired or expiring soon');
    }
    
    return isValid;
  }

  /**
   * Clears the session and signs out the user.
   */
  async clearSession(): Promise<void> {
    console.log('[SessionManager] Clearing session data');
    
    // Clear any pending requests
    this._rejectQueue(new Error('Session cleared'));
    
    // Sign out from Supabase
    await supabase.auth.signOut();
  }
}

// Export singleton instance
export const sessionManager = new SessionManager();
