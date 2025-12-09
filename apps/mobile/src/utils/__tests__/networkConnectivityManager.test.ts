import { networkConnectivityManager } from '../networkConnectivityManager';

// Mock the retry helper
jest.mock('../retryHelper', () => ({
  retryWithBackoff: jest.fn(),
  isNetworkError: jest.fn(() => true),
}));

// Mock the session manager
jest.mock('../sessionManager', () => ({
  sessionManager: {
    refreshSession: jest.fn(),
  },
}));

describe('NetworkConnectivityManager', () => {
  beforeEach(() => {
    // Reset the manager state
    networkConnectivityManager.clearPendingOperations();
    networkConnectivityManager.setNetworkStatus(true);
  });

  describe('getStatus', () => {
    it('should return current network status', () => {
      const status = networkConnectivityManager.getStatus();
      expect(status).toEqual({
        isOnline: true,
        pendingOperationsCount: 0,
        pendingOperations: [],
      });
    });
  });

  describe('getDetailedStatus', () => {
    it('should return detailed status when online with no pending operations', () => {
      networkConnectivityManager.setNetworkStatus(true);
      const status = networkConnectivityManager.getDetailedStatus();
      
      expect(status.isOnline).toBe(true);
      expect(status.pendingOperationsCount).toBe(0);
      expect(status.userMessage).toBe('Connected');
      expect(status.hasTimedOutOperations).toBe(false);
    });

    it('should return appropriate message when offline', () => {
      networkConnectivityManager.setNetworkStatus(false);
      const status = networkConnectivityManager.getDetailedStatus();
      
      expect(status.isOnline).toBe(false);
      expect(status.userMessage).toBe('No internet connection');
    });
  });

  describe('setNetworkStatus', () => {
    it('should update network status', () => {
      networkConnectivityManager.setNetworkStatus(false);
      expect(networkConnectivityManager.getStatus().isOnline).toBe(false);
      
      networkConnectivityManager.setNetworkStatus(true);
      expect(networkConnectivityManager.getStatus().isOnline).toBe(true);
    });
  });

  describe('clearPendingOperations', () => {
    it('should clear all pending operations', () => {
      // This test verifies the method exists and can be called
      expect(() => {
        networkConnectivityManager.clearPendingOperations();
      }).not.toThrow();
      
      const status = networkConnectivityManager.getStatus();
      expect(status.pendingOperationsCount).toBe(0);
    });
  });
});