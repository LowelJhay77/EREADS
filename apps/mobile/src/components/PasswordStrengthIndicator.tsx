import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { calculatePasswordStrength } from '../utils/validation';

interface PasswordStrengthIndicatorProps {
  password: string;
  debounceMs?: number;
}

export default function PasswordStrengthIndicator({ 
  password, 
  debounceMs = 300 
}: PasswordStrengthIndicatorProps) {
  const [debouncedPassword, setDebouncedPassword] = useState(password);

  // Debounce password input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedPassword(password);
    }, debounceMs);

    return () => clearTimeout(timer);
  }, [password, debounceMs]);

  // Don't show indicator if password is empty
  if (!debouncedPassword) {
    return null;
  }

  const strength = calculatePasswordStrength(debouncedPassword);

  const getStrengthConfig = () => {
    switch (strength) {
      case 'weak':
        return {
          color: '#ef4444', // red
          label: 'Weak',
          backgroundColor: '#fee2e2',
        };
      case 'average':
        return {
          color: '#eab308', // yellow
          label: 'Average',
          backgroundColor: '#fef9c3',
        };
      case 'strong':
        return {
          color: '#22c55e', // green
          label: 'Strong',
          backgroundColor: '#dcfce7',
        };
    }
  };

  const config = getStrengthConfig();

  return (
    <View 
      style={styles.container}
      accessibilityLabel={`Password strength: ${config.label}`}
      accessibilityRole="text"
    >
      <View style={styles.indicatorContainer}>
        <View 
          style={[
            styles.indicator, 
            { backgroundColor: config.color }
          ]} 
        />
        <Text 
          style={[styles.label, { color: config.color }]}
          accessibilityLabel={`Password strength is ${config.label}`}
        >
          {config.label}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: 8,
    marginBottom: 4,
  },
  indicatorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  indicator: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 8,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
  },
});
