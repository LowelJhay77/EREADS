import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

interface LogoProps {
  size?: 'small' | 'medium' | 'large';
  showSubtitle?: boolean;
}

export default function Logo({ size = 'medium', showSubtitle = true }: LogoProps) {
  const titleSize = size === 'small' ? 24 : size === 'large' ? 48 : 36;
  const subtitleSize = size === 'small' ? 12 : size === 'large' ? 18 : 16;

  return (
    <View style={styles.container}>
      <Text style={[styles.title, { fontSize: titleSize }]}>ERead</Text>
      {showSubtitle && (
        <Text style={[styles.subtitle, { fontSize: subtitleSize }]}>
          Reading Assessment Platform
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
  },
  title: {
    fontWeight: 'bold',
    color: '#2563eb',
    marginBottom: 8,
  },
  subtitle: {
    color: '#6b7280',
    textAlign: 'center',
  },
});
