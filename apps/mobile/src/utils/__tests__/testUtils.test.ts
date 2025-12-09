/**
 * Test utilities validation tests
 * Validates that all test utilities work correctly and meet requirements
 */

import {
  SessionTestUtils,
  AppRestartSimulator,
  TokenExpirationSimulator,
  NetworkErrorSimulator,
  SupabaseAuthEventTrigger,
  MockStorageLayer,
  sessionTestUtils
} from '../testUtils';

describe('Session Test Utilities', () => {
  let testUtils: SessionTestUtils;

  beforeEach(() => {
    testUtils = new SessionTestUtils();
    testUtils.setupTestEnvironment();
  });

  afterEach(() => {
    testUtils.cleanupTestEnvironment();
  });

  describe('AppRestartSimulator', () => {
    it('should simulate app restart while preserving storage', async () => {
      const simulator = new AppRestartSimulator();
      
      // Set up initial storage state
      testUtils.mockStorage.setupWithSession(testUtils.tokenExpiration.createValidSession());
      const initialData = { ...testUtils.mockStorage.getMockStorage().data };
      
      // Simulate restart
      await simulator.simulateRestart();
      
      // Storage should be preserved after restart
      expect(testUtils.mockStorage.getMockStorage().data).toEqual(initialData);
    });

    it('should simulate restart with corrupted storage', async () => {
      const simulator = new AppRestartSimulator();
      
      await simulator.simulateRestartWithCorruptedStorage();
      
      expect(testUtils.mockStorage.getMockStorage().data['supabase.auth.token']).toBe('corrupted-data-not-json');
    });

    it('should simulate restart with no session', async () => {
      const simulator = new AppRestartSimulator();
      
      await simulator.simulateRestartWithNoSession();
      
      expect(Object.keys(testUtils.mockStorage.getMockStorage().data)).toHaveLength(0);
    });
  });

  describe('TokenExpirationSimulator', () => {
    it('should create sessions with different expiration states', () => {
      const simulator = new TokenExpirationSimulator();
      
      const expiring = simulator.createExpiringSession(30);
      const expired = simulator.createExpiredSession();
      const soonToExpire = simulator.createSoonToExpireSession();
      const valid = simulator.createValidSession();
      
      const now = Math.floor(Date.now() / 1000);
      
      expect(expiring.expires_at).toBe(now + 30);
      expect(expired.expires_at).toBeLessThan(now);
      expect(soonToExpire.expires_at).toBe(now + 30);
      expect(valid.expires_at).toBe(now + 3600);
    });

    it('should create sessions with proper structure', () => {
      const simulator = new TokenExpirationSimulator();
      const session = simulator.createValidSession();
      
      expect(session).toHaveProperty('access_token');
      expect(session).toHaveProperty('refresh_token');
      expect(session).toHaveProperty('expires_at');
      expect(session).toHaveProperty('user');
      expect(session.user).toHaveProperty('id');
      expect(session.user).toHaveProperty('email');
    });
  });

  describe('NetworkErrorSimulator', () => {
    it('should simulate network state changes', () => {
      const simulator = new NetworkErrorSimulator();
      const network = simulator.getMockNetwork();
      
      // Initially connected
      expect(network.isConnected).toBe(true);
      expect(network.isInternetReachable).toBe(true);
      
      // Simulate disconnection
      simulator.simulateDisconnection();
      expect(network.isConnected).toBe(false);
      expect(network.isInternetReachable).toBe(false);
      expect(network.type).toBe('none');
      
      // Simulate reconnection
      simulator.simulateReconnection();
      expect(network.isConnected).toBe(true);
      expect(network.isInternetReachable).toBe(true);
      expect(network.type).toBe('wifi');
    });

    it('should create different types of network errors', () => {
      const simulator = new NetworkErrorSimulator();
      
      const timeoutError = simulator.simulateTimeoutError();
      const connectionError = simulator.simulateConnectionError();
      const serverError = simulator.simulateServerError();
      
      expect(timeoutError.message).toContain('timed out');
      expect(connectionError.message).toContain('connection failed');
      expect(serverError.message).toContain('server error');
    });
  });

  describe('SupabaseAuthEventTrigger', () => {
    it('should trigger auth state change events', () => {
      const trigger = new SupabaseAuthEventTrigger();
      const callback = jest.fn();
      
      // Register callback
      const subscription = trigger.onAuthStateChange(callback);
      
      // Trigger events
      const session = testUtils.tokenExpiration.createValidSession();
      trigger.triggerSignedIn(session);
      trigger.triggerSignedOut();
      trigger.triggerTokenRefreshed(session);
      trigger.triggerUserUpdated(session);
      trigger.triggerInitialSessionValid(session);
      trigger.triggerInitialSessionNull();
      
      expect(callback).toHaveBeenCalledTimes(6);
      expect(callback).toHaveBeenCalledWith('SIGNED_IN', session);
      expect(callback).toHaveBeenCalledWith('SIGNED_OUT', null);
      expect(callback).toHaveBeenCalledWith('TOKEN_REFRESHED', session);
      expect(callback).toHaveBeenCalledWith('USER_UPDATED', session);
      expect(callback).toHaveBeenCalledWith('INITIAL_SESSION', session);
      expect(callback).toHaveBeenCalledWith('INITIAL_SESSION', null);
      
      // Test unsubscribe
      subscription.data.subscription.unsubscribe();
      trigger.triggerSignedIn(session);
      expect(callback).toHaveBeenCalledTimes(6); // No additional calls
    });
  });

  describe('MockStorageLayer', () => {
    it('should provide controllable storage mock', async () => {
      const storage = new MockStorageLayer();
      const mockStorage = storage.getMockStorage();
      
      // Test storage operations
      await mockStorage.setItem('test-key', 'test-value');
      expect(mockStorage.data['test-key']).toBe('test-value');
      
      const value = await mockStorage.getItem('test-key');
      expect(value).toBe('test-value');
      
      await mockStorage.removeItem('test-key');
      expect(mockStorage.data['test-key']).toBeUndefined();
      
      await mockStorage.setItem('key1', 'value1');
      await mockStorage.setItem('key2', 'value2');
      await mockStorage.clear();
      expect(Object.keys(mockStorage.data)).toHaveLength(0);
    });

    it('should set up storage with session data', () => {
      const storage = new MockStorageLayer();
      const session = testUtils.tokenExpiration.createValidSession();
      
      storage.setupWithSession(session);
      
      const storedData = storage.getMockStorage().data['supabase.auth.token'];
      expect(storedData).toBeDefined();
      
      const parsedData = JSON.parse(storedData);
      expect(parsedData.access_token).toBe(session.access_token);
      expect(parsedData.refresh_token).toBe(session.refresh_token);
      expect(parsedData.user.id).toBe(session.user.id);
    });

    it('should set up storage with corrupted data', () => {
      const storage = new MockStorageLayer();
      
      storage.setupWithCorruptedData();
      
      const storedData = storage.getMockStorage().data['supabase.auth.token'];
      expect(storedData).toBe('invalid-json-data');
      expect(() => JSON.parse(storedData)).toThrow();
    });
  });

  describe('SessionTestUtils Integration', () => {
    it('should create complete test scenarios', async () => {
      // Session persistence scenario
      const persistenceSession = testUtils.createSessionPersistenceScenario();
      expect(persistenceSession).toBeDefined();
      expect(testUtils.mockStorage.getMockStorage().data['supabase.auth.token']).toBeDefined();
      
      // Token refresh scenario
      const refreshSession = testUtils.createTokenRefreshScenario();
      expect(refreshSession).toBeDefined();
      expect(refreshSession.expires_at).toBeLessThan(Math.floor(Date.now() / 1000) + 60);
      
      // Network error scenario
      const networkError = testUtils.createNetworkErrorScenario();
      expect(networkError).toBeInstanceOf(Error);
      expect(testUtils.networkError.getMockNetwork().isConnected).toBe(false);
      
      // App restart scenario
      const restartSession = await testUtils.createAppRestartScenario();
      expect(restartSession).toBeDefined();
      expect(testUtils.mockStorage.getMockStorage().data['supabase.auth.token']).toBeDefined();
    });

    it('should provide singleton instance', () => {
      expect(sessionTestUtils).toBeInstanceOf(SessionTestUtils);
      expect(sessionTestUtils.appRestart).toBeInstanceOf(AppRestartSimulator);
      expect(sessionTestUtils.tokenExpiration).toBeInstanceOf(TokenExpirationSimulator);
      expect(sessionTestUtils.networkError).toBeInstanceOf(NetworkErrorSimulator);
      expect(sessionTestUtils.authEvents).toBeInstanceOf(SupabaseAuthEventTrigger);
      expect(sessionTestUtils.mockStorage).toBeInstanceOf(MockStorageLayer);
    });
  });

  describe('Requirements Validation', () => {
    it('should meet requirement 10.1: simulate app restart', async () => {
      const simulator = testUtils.appRestart;
      
      // Set up session before restart
      const session = testUtils.tokenExpiration.createValidSession();
      testUtils.mockStorage.setupWithSession(session);
      
      // Simulate restart
      await simulator.simulateRestart();
      
      // Verify storage is preserved (simulating app restart)
      const storedData = testUtils.mockStorage.getMockStorage().data['supabase.auth.token'];
      expect(storedData).toBeDefined();
      
      const parsedData = JSON.parse(storedData);
      expect(parsedData.access_token).toBe(session.access_token);
    });

    it('should meet requirement 10.2: simulate token expiration', () => {
      const simulator = testUtils.tokenExpiration;
      
      const expiredSession = simulator.createExpiredSession();
      const validSession = simulator.createValidSession();
      const soonToExpireSession = simulator.createSoonToExpireSession();
      
      const now = Math.floor(Date.now() / 1000);
      
      expect(expiredSession.expires_at).toBeLessThan(now);
      expect(validSession.expires_at).toBeGreaterThan(now + 3000);
      expect(soonToExpireSession.expires_at).toBeLessThan(now + 60);
    });

    it('should meet requirement 10.3: simulate connectivity issues', () => {
      const simulator = testUtils.networkError;
      const network = simulator.getMockNetwork();
      
      // Test disconnection
      simulator.simulateDisconnection();
      expect(network.isConnected).toBe(false);
      expect(network.isInternetReachable).toBe(false);
      
      // Test reconnection
      simulator.simulateReconnection();
      expect(network.isConnected).toBe(true);
      expect(network.isInternetReachable).toBe(true);
      
      // Test error generation
      const timeoutError = simulator.simulateTimeoutError();
      const connectionError = simulator.simulateConnectionError();
      const serverError = simulator.simulateServerError();
      
      expect(timeoutError).toBeInstanceOf(Error);
      expect(connectionError).toBeInstanceOf(Error);
      expect(serverError).toBeInstanceOf(Error);
    });

    it('should meet requirement 10.4: trigger Supabase Auth events', () => {
      const trigger = testUtils.authEvents;
      const callback = jest.fn();
      
      trigger.onAuthStateChange(callback);
      
      const session = testUtils.tokenExpiration.createValidSession();
      
      // Test all auth events
      trigger.triggerSignedIn(session);
      trigger.triggerSignedOut();
      trigger.triggerTokenRefreshed(session);
      trigger.triggerUserUpdated(session);
      trigger.triggerInitialSessionValid(session);
      trigger.triggerInitialSessionNull();
      
      expect(callback).toHaveBeenCalledWith('SIGNED_IN', session);
      expect(callback).toHaveBeenCalledWith('SIGNED_OUT', null);
      expect(callback).toHaveBeenCalledWith('TOKEN_REFRESHED', session);
      expect(callback).toHaveBeenCalledWith('USER_UPDATED', session);
      expect(callback).toHaveBeenCalledWith('INITIAL_SESSION', session);
      expect(callback).toHaveBeenCalledWith('INITIAL_SESSION', null);
    });

    it('should meet requirement 10.5: use mocked storage and network layers', () => {
      // Verify mock storage is isolated
      const mockStorage = testUtils.mockStorage.getMockStorage();
      expect(typeof mockStorage.setItem).toBe('function');
      expect(typeof mockStorage.getItem).toBe('function');
      expect(typeof mockStorage.removeItem).toBe('function');
      expect(typeof mockStorage.clear).toBe('function');
      
      // Verify mock network is isolated
      const mockNetwork = testUtils.networkError.getMockNetwork();
      expect(typeof mockNetwork.simulateError).toBe('function');
      expect(typeof mockNetwork.simulateTimeout).toBe('function');
      expect(typeof mockNetwork.reset).toBe('function');
      
      // Verify test isolation
      testUtils.cleanupTestEnvironment();
      expect(Object.keys(mockStorage.data)).toHaveLength(0);
    });
  });
});