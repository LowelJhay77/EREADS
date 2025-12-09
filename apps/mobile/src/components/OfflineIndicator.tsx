import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Animated, TouchableOpacity } from 'react-native';
import { networkConnectivityManager } from '../utils/networkConnectivityManager';

interface OfflineIndicatorProps {
  isOffline: boolean;
  wasOffline?: boolean;
  connectionType?: string | null;
  onRetry?: () => void;
}

/**
 * Enhanced offline indicator with connectivity restoration feedback
 * **Validates: Requirements 5.2, 5.3**
 */
export default function OfflineIndicator({ 
  isOffline, 
  wasOffline = false, 
  connectionType = null,
  onRetry 
}: OfflineIndicatorProps) {
  const [slideAnim] = useState(new Animated.Value(-60));
  const [pendingOperationsCount, setPendingOperationsCount] = useState(0);

  // Update pending operations count
  useEffect(() => {
    const updatePendingCount = () => {
      const status = networkConnectivityManager.getStatus();
      setPendingOperationsCount(status.pendingOperationsCount);
    };

    // Update immediately
    updatePendingCount();

    // Update periodically while offline
    let interval: NodeJS.Timeout | null = null;
    if (isOffline) {
      interval = setInterval(updatePendingCount, 1000);
    }

    return () => {
      if (interval) {
        clearInterval(interval);
      }
    };
  }, [isOffline]);

  useEffect(() => {
    if (isOffline || wasOffline) {
      // Slide down
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }).start();
    } else {
      // Slide up
      Animated.timing(slideAnim, {
        toValue: -60,
        duration: 300,
        useNativeDriver: true,
      }).start();
    }
  }, [isOffline, wasOffline, slideAnim]);

  const handleRetry = () => {
    if (onRetry) {
      onRetry();
    }
  };

  const getIndicatorContent = () => {
    if (wasOffline && !isOffline) {
      // Connection restored
      return {
        backgroundColor: '#10b981', // green
        icon: '✅',
        text: 'Connection Restored',
        showRetry: false,
      };
    } else if (isOffline) {
      // Offline
      return {
        backgroundColor: '#ef4444', // red
        icon: '⚠️',
        text: pendingOperationsCount > 0 
          ? `No Internet Connection (${pendingOperationsCount} operations pending)`
          : 'No Internet Connection',
        showRetry: true,
      };
    }
    
    return null;
  };

  const content = getIndicatorContent();
  
  if (!content) {
    return null;
  }

  return (
    <Animated.View
      style={[
        styles.container,
        { backgroundColor: content.backgroundColor },
        {
          transform: [{ translateY: slideAnim }],
        },
      ]}
    >
      <View style={styles.content}>
        <Text style={styles.icon}>{content.icon}</Text>
        <Text style={styles.text}>{content.text}</Text>
        {connectionType && (
          <Text style={styles.connectionType}>({connectionType})</Text>
        )}
        {content.showRetry && onRetry && (
          <TouchableOpacity style={styles.retryButton} onPress={handleRetry}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        )}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 1000,
    elevation: 1000,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 16,
    flexWrap: 'wrap',
  },
  icon: {
    fontSize: 16,
    marginRight: 8,
  },
  text: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
    flex: 1,
    textAlign: 'center',
  },
  connectionType: {
    color: '#ffffff',
    fontSize: 12,
    opacity: 0.8,
    marginLeft: 4,
  },
  retryButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 4,
    marginLeft: 8,
  },
  retryText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
  },
});
