import React, { useEffect } from 'react';
import { Platform } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as NavigationBar from 'expo-navigation-bar';
import { AuthProvider } from './src/contexts/AuthContext';
import AuthNavigator from './src/navigation/AuthNavigator';
import 'react-native-gesture-handler';

export default function App() {
  useEffect(() => {
    const setupImmersiveMode = async () => {
      if (Platform.OS === 'android') {
        try {
          await NavigationBar.setVisibilityAsync('hidden');
          await NavigationBar.setBehaviorAsync('overlay-swipe');
        } catch (error) {
          console.warn('Failed to set navigation bar visibility:', error);
        }
      }
    };

    setupImmersiveMode();
  }, []);

  return (
    <AuthProvider>
      <AuthNavigator />
      <StatusBar style="dark" />
    </AuthProvider>
  );
}
