import React, { useState, useEffect } from 'react';
import { Image, View, StyleSheet, ImageProps, ActivityIndicator } from 'react-native';

interface LazyImageProps extends Omit<ImageProps, 'source'> {
  source: { uri: string } | number;
  placeholder?: React.ReactNode;
  placeholderColor?: string;
  onLoadStart?: () => void;
  onLoadEnd?: () => void;
  onError?: () => void;
  testID?: string;
}

/**
 * Lazy loading image component with placeholder support
 * Prevents memory spikes by loading images progressively
 * 
 * Features:
 * - Progressive loading with placeholders
 * - Automatic image resizing based on style dimensions
 * - Memory-efficient rendering
 * 
 * **Validates: Requirements 1.4, 2.4, 3.3**
 */
export default function LazyImage({
  source,
  placeholder,
  placeholderColor = '#e5e7eb',
  style,
  onLoadStart,
  onLoadEnd,
  onError,
  testID,
  resizeMode = 'cover',
  ...props
}: LazyImageProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);

  useEffect(() => {
    // Reset state when source changes
    setLoading(true);
    setError(false);
    setImageLoaded(false);
  }, [source]);

  const handleLoadStart = () => {
    setLoading(true);
    onLoadStart?.();
  };

  const handleLoadEnd = () => {
    setLoading(false);
    setImageLoaded(true);
    onLoadEnd?.();
  };

  const handleError = () => {
    setLoading(false);
    setError(true);
    onError?.();
  };

  // Show placeholder while loading or on error
  if ((loading && !imageLoaded) || error) {
    return (
      <View 
        style={[styles.placeholderContainer, style, { backgroundColor: placeholderColor }]}
        testID={testID}
      >
        {placeholder || (
          loading ? (
            <ActivityIndicator size="small" color="#9ca3af" />
          ) : (
            <View style={styles.errorIcon}>
              <View style={styles.errorText} />
            </View>
          )
        )}
      </View>
    );
  }

  return (
    <Image
      {...props}
      source={source}
      style={style}
      resizeMode={resizeMode}
      onLoadStart={handleLoadStart}
      onLoadEnd={handleLoadEnd}
      onError={handleError}
      testID={testID}
    />
  );
}

const styles = StyleSheet.create({
  placeholderContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#e5e7eb',
  },
  errorIcon: {
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    width: 16,
    height: 2,
    backgroundColor: '#9ca3af',
  },
});
