/**
 * Test utilities for session testing
 * Provides utilities to simulate app restart, token expiration, network errors,
 * Supabase auth events, and mocked storage/network layers
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { Session, User, AuthChangeEvent } from '@supabase/supabase-js';

// Mock storage interface
export interface MockStorage {
  data: Record<string, string>;
  setItem: jest.MockedFunction<typeof AsyncStorage.setItem>;
  getItem: jest.MockedFunction<typeof AsyncStorage.getItem>;
  removeItem: jest.MockedFunction<typeof AsyncStorage.removeItem>;
  clear: jest.MockedFunction<typeof AsyncStorage.clear>;
}

// Mock network interface
export interface MockNetwork {
  isConnected: boolean;
  isInternetReachable: boolean;
  type: string;
  simulateError: (error: Error) => void;
  simulateTimeout: (timeout: number) => void;
  reset: () => void;
}

// Auth event callback type
export type AuthEventCallback = (event: AuthChangeEvent, session: Session | null) => void;

/**
 * Utility to simulate app restart
 * Clears in-memory state and simulates fresh app initialization
 */
export class AppRestartSimulator {
  private originalStorage: Record<string, string> = {};

  /**
   * Simulate app restart by preserving storage but clearing memory state
   */
  async simulateRestart(): Promise<void> {
    // Preserve current storage state
    this.originalStorage = { ...(global as any).__mockStorage?.data || {} };
    
    // Clear any in-memory auth state (would be handled by React state reset in real app)
    // This simulates the app being completely restarted
    
    // Restore storage after "restart"
    if ((global as any).__mockStorage) {
      (global as any).__mockStorage.data = { ...this.originalStorage };
    }
  }

  /**
   * Simulate app restart with corrupted storage
   */
  async simulateRestartWithCorruptedStorage(): Promise<void> {
    if ((global as any).__mockStorage) {
      (global as any).__mockStorage.data = {
        'supabase.auth.token': 'corrupted-data-not-json'
      };
    }
  }

  /**
   * Simulate app restart with no stored session
   */
  async simulateRestartWithNoSession(): Promise<void> {
    if ((global as any).__mockStorage) {
      (global as any).__mockStorage.data = {};
    }
  }
}

/**
 * Utility to simulate token expiration
 */
export class TokenExpirationSimulator {
  /**
   * Create a session with tokens that expire in specified seconds
   */
  createExpiringSession(expiresInSeconds: number): Session {
    const now = Math.floor(Date.now() / 1000);
    return {
      access_token: 'expiring-access-token',
      refresh_token: 'refresh-token',
      expires_in: expiresInSeconds,
      expires_at: now + expiresInSeconds,
      token_type: 'bearer',
      user: this.createMockUser()
    };
  }

  /**
   * Create a session with already expired tokens
   */
  createExpiredSession(): Session {
    const now = Math.floor(Date.now() / 1000);
    return {
      access_token: 'expired-access-token',
      refresh_token: 'expired-refresh-token',
      expires_in: 0,
      expires_at: now - 3600, // Expired 1 hour ago
      token_type: 'bearer',
      user: this.createMockUser()
    };
  }

  /**
   * Create a session that expires soon (within 60 seconds)
   */
  createSoonToExpireSession(): Session {
    return this.createExpiringSession(30); // Expires in 30 seconds
  }

  /**
   * Create a valid session that won't expire soon
   */
  createValidSession(): Session {
    return this.createExpiringSession(3600); // Expires in 1 hour
  }

  private createMockUser(): User {
    return {
      id: 'test-user-id',
      email: 'test@example.com',
      aud: 'authenticated',
      role: 'authenticated',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      app_metadata: {},
      user_metadata: {}
    };
  }
}

/**
 * Utility to simulate network errors
 */
export class NetworkErrorSimulator {
  private mockNetwork: MockNetwork;

  constructor() {
    this.mockNetwork = this.createMockNetwork();
  }

  /**
   * Create mock network with controllable state
   */
  createMockNetwork(): MockNetwork {
    return {
      isConnected: true,
      isInternetReachable: true,
      type: 'wifi',
      simulateError: jest.fn(),
      simulateTimeout: jest.fn(),
      reset: jest.fn(() => {
        this.mockNetwork.isConnected = true;
        this.mockNetwork.isInternetReachable = true;
        this.mockNetwork.type = 'wifi';
      })
    };
  }

  /**
   * Simulate network disconnection
   */
  simulateDisconnection(): void {
    this.mockNetwork.isConnected = false;
    this.mockNetwork.isInternetReachable = false;
    this.mockNetwork.type = 'none';
  }

  /**
   * Simulate network reconnection
   */
  simulateReconnection(): void {
    this.mockNetwork.isConnected = true;
    this.mockNetwork.isInternetReachable = true;
    this.mockNetwork.type = 'wifi';
  }

  /**
   * Simulate network timeout error
   */
  simulateTimeoutError(): Error {
    return new Error('Network request timed out');
  }

  /**
   * Simulate connection error
   */
  simulateConnectionError(): Error {
    return new Error('Network connection failed');
  }

  /**
   * Simulate server error (5xx)
   */
  simulateServerError(): Error {
    return new Error('Internal server error');
  }

  /**
   * Get mock network instance
   */
  getMockNetwork(): MockNetwork {
    return this.mockNetwork;
  }
}

/**
 * Utility to trigger Supabase auth events
 */
export class SupabaseAuthEventTrigger {
  private callbacks: AuthEventCallback[] = [];

  /**
   * Register auth state change callback (simulates supabase.auth.onAuthStateChange)
   */
  onAuthStateChange(callback: AuthEventCallback): { data: { subscription: { unsubscribe: () => void } } } {
    this.callbacks.push(callback);
    return {
      data: {
        subscription: {
          unsubscribe: () => {
            const index = this.callbacks.indexOf(callback);
            if (index > -1) {
              this.callbacks.splice(index, 1);
            }
          }
        }
      }
    };
  }

  /**
   * Trigger SIGNED_IN event
   */
  triggerSignedIn(session: Session): void {
    this.callbacks.forEach(callback => callback('SIGNED_IN', session));
  }

  /**
   * Trigger SIGNED_OUT event
   */
  triggerSignedOut(): void {
    this.callbacks.forEach(callback => callback('SIGNED_OUT', null));
  }

  /**
   * Trigger TOKEN_REFRESHED event
   */
  triggerTokenRefreshed(session: Session): void {
    this.callbacks.forEach(callback => callback('TOKEN_REFRESHED', session));
  }

  /**
   * Trigger USER_UPDATED event
   */
  triggerUserUpdated(session: Session): void {
    this.callbacks.forEach(callback => callback('USER_UPDATED', session));
  }

  /**
   * Trigger INITIAL_SESSION event with valid session
   */
  triggerInitialSessionValid(session: Session): void {
    this.callbacks.forEach(callback => callback('INITIAL_SESSION', session));
  }

  /**
   * Trigger INITIAL_SESSION event with no session
   */
  triggerInitialSessionNull(): void {
    this.callbacks.forEach(callback => callback('INITIAL_SESSION', null));
  }

  /**
   * Clear all registered callbacks
   */
  clearCallbacks(): void {
    this.callbacks = [];
  }
}

/**
 * Mocked storage layer for test isolation
 */
export class MockStorageLayer {
  private storage: MockStorage;

  constructor() {
    this.storage = this.createMockStorage();
  }

  /**
   * Create mock AsyncStorage with controllable state
   */
  createMockStorage(): MockStorage {
    const data: Record<string, string> = {};

    const mockStorage: MockStorage = {
      data,
      setItem: jest.fn().mockImplementation(async (key: string, value: string) => {
        data[key] = value;
        return Promise.resolve();
      }),
      getItem: jest.fn().mockImplementation(async (key: string) => {
        return Promise.resolve(data[key] || null);
      }),
      removeItem: jest.fn().mockImplementation(async (key: string) => {
        delete data[key];
        return Promise.resolve();
      }),
      clear: jest.fn().mockImplementation(async () => {
        Object.keys(data).forEach(key => delete data[key]);
        return Promise.resolve();
      })
    };

    return mockStorage;
  }

  /**
   * Set up mock storage with session data
   */
  setupWithSession(session: Session): void {
    const sessionData = JSON.stringify({
      access_token: session.access_token,
      refresh_token: session.refresh_token,
      expires_at: session.expires_at,
      user: session.user
    });
    this.storage.data['supabase.auth.token'] = sessionData;
  }

  /**
   * Set up mock storage with corrupted data
   */
  setupWithCorruptedData(): void {
    this.storage.data['supabase.auth.token'] = 'invalid-json-data';
  }

  /**
   * Set up empty mock storage
   */
  setupEmpty(): void {
    this.storage.data = {};
  }

  /**
   * Get mock storage instance
   */
  getMockStorage(): MockStorage {
    return this.storage;
  }

  /**
   * Install mock storage globally (for AsyncStorage mock)
   */
  installGlobally(): void {
    (global as any).__mockStorage = this.storage;
    
    // Mock AsyncStorage methods
    jest.doMock('@react-native-async-storage/async-storage', () => ({
      setItem: this.storage.setItem,
      getItem: this.storage.getItem,
      removeItem: this.storage.removeItem,
      clear: this.storage.clear,
    }));
  }
}

/**
 * Comprehensive test utilities factory
 */
export class SessionTestUtils {
  public appRestart: AppRestartSimulator;
  public tokenExpiration: TokenExpirationSimulator;
  public networkError: NetworkErrorSimulator;
  public authEvents: SupabaseAuthEventTrigger;
  public mockStorage: MockStorageLayer;

  constructor() {
    this.appRestart = new AppRestartSimulator();
    this.tokenExpiration = new TokenExpirationSimulator();
    this.networkError = new NetworkErrorSimulator();
    this.authEvents = new SupabaseAuthEventTrigger();
    this.mockStorage = new MockStorageLayer();
  }

  /**
   * Set up complete test environment with mocked layers
   */
  setupTestEnvironment(): void {
    this.mockStorage.installGlobally();
    
    // Set up global network mock
    (global as any).__mockNetwork = this.networkError.getMockNetwork();
  }

  /**
   * Clean up test environment
   */
  cleanupTestEnvironment(): void {
    this.authEvents.clearCallbacks();
    this.mockStorage.setupEmpty();
    this.networkError.getMockNetwork().reset();
    jest.clearAllMocks();
  }

  /**
   * Create a complete test scenario for session persistence testing
   */
  createSessionPersistenceScenario() {
    const session = this.tokenExpiration.createValidSession();
    this.mockStorage.setupWithSession(session);
    return session;
  }

  /**
   * Create a test scenario for token refresh testing
   */
  createTokenRefreshScenario() {
    const session = this.tokenExpiration.createSoonToExpireSession();
    this.mockStorage.setupWithSession(session);
    return session;
  }

  /**
   * Create a test scenario for network error testing
   */
  createNetworkErrorScenario() {
    this.networkError.simulateDisconnection();
    return this.networkError.simulateConnectionError();
  }

  /**
   * Create a test scenario for app restart testing
   */
  async createAppRestartScenario() {
    const session = this.tokenExpiration.createValidSession();
    this.mockStorage.setupWithSession(session);
    await this.appRestart.simulateRestart();
    return session;
  }
}

// Export singleton instance for convenience
export const sessionTestUtils = new SessionTestUtils();

// Export individual utilities for granular use
export const appRestartSimulator = new AppRestartSimulator();
export const tokenExpirationSimulator = new TokenExpirationSimulator();
export const networkErrorSimulator = new NetworkErrorSimulator();
export const supabaseAuthEventTrigger = new SupabaseAuthEventTrigger();
export const mockStorageLayer = new MockStorageLayer();