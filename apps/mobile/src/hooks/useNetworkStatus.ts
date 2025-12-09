import { useState, useEffect, useCallback, useRef } from 'react';
import NetInfo, { NetInfoState } from '@react-native-community/netinfo';

export interface NetworkStatus {
  isOffline: boolean;
  isConnected: boolean;
  connectionType: string | null;
  isInternetReachable: boolean | null;
  wasOffline: boolean;
  onConnectivityRestored?: () => void;
}

/**
 * Enhanced hook to monitor network connectivity status using NetInfo
 * 
 * This hook subscribes to network state changes and provides comprehensive
 * network status information including connectivity restoration detection.
 * 
 * **Validates: Requirements 5.2, 5.3**
 */
export const useNetworkStatus = (onConnectivityRestored?: () => void): NetworkStatus => {
  const [isOffline, setIsOffline] = useState(false);
  const [isConnected, setIsConnected] = useState(true);
  const [connectionType, setConnectionType] = useState<string | null>(null);
  const [isInternetReachable, setIsInternetReachable] = useState<boolean | null>(null);
  const [wasOffline, setWasOffline] = useState(false);
  
  // Ref to track previous offline state for restoration detection
  const previousOfflineRef = useRef(false);
  const connectivityRestoredCallbackRef = useRef(onConnectivityRestored);

  // Update callback ref when prop changes
  useEffect(() => {
    connectivityRestoredCallbackRef.current = onConnectivityRestored;
  }, [onConnectivityRestored]);

  /**
   * Handle network state changes
   * **Validates: Requirements 5.2, 5.3**
   */
  const handleNetworkStateChange = useCallback((state: NetInfoState) => {
    const offline = state.isConnected === false;
    const connected = state.isConnected === true;
    
    // Log network state changes for debugging
    if (__DEV__) {
      console.log('[NetworkStatus] State Change:', {
        type: state.type,
        isConnected: state.isConnected,
        isInternetReachable: state.isInternetReachable,
        offline,
        previousOffline: previousOfflineRef.current,
      });
    }

    // Update state
    setIsOffline(offline);
    setIsConnected(connected);
    setConnectionType(state.type);
    setIsInternetReachable(state.isInternetReachable);

    // Detect connectivity restoration
    if (previousOfflineRef.current && !offline && connected) {
      console.log('[NetworkStatus] Connectivity restored');
      setWasOffline(true);
      
      // Trigger connectivity restored callback
      if (connectivityRestoredCallbackRef.current) {
        try {
          connectivityRestoredCallbackRef.current();
        } catch (error) {
          console.error('[NetworkStatus] Error in connectivity restored callback:', error);
        }
      }
      
      // Reset wasOffline flag after a short delay
      setTimeout(() => {
        setWasOffline(false);
      }, 3000);
    }

    // Update previous state
    previousOfflineRef.current = offline;
  }, []);

  useEffect(() => {
    // Fetch initial state immediately
    NetInfo.fetch().then(state => {
      handleNetworkStateChange(state);
    }).catch(error => {
      console.error('[NetworkStatus] Failed to fetch initial network state:', error);
      // Assume connected if we can't determine state
      setIsOffline(false);
      setIsConnected(true);
      setConnectionType(null);
      setIsInternetReachable(null);
    });

    // Subscribe to network state changes
    const unsubscribe = NetInfo.addEventListener(handleNetworkStateChange);

    // Cleanup subscription on unmount
    return () => {
      unsubscribe();
    };
  }, [handleNetworkStateChange]);

  return {
    isOffline,
    isConnected,
    connectionType,
    isInternetReachable,
    wasOffline,
    onConnectivityRestored,
  };
};
