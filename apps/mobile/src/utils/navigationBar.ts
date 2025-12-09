/**
 * Navigation bar visibility utilities for Android immersive mode
 */

import { Platform } from 'react-native';
import * as NavigationBar from 'expo-navigation-bar';

/**
 * Hide the Android navigation bar for immersive mode
 * No-op on iOS
 */
export const hideNavigationBar = async (): Promise<void> => {
  if (Platform.OS !== 'android') {
    return;
  }

  try {
    await NavigationBar.setVisibilityAsync('hidden');
    await NavigationBar.setBehaviorAsync('overlay-swipe');
  } catch (error) {
    console.warn('Failed to hide navigation bar:', error);
  }
};

/**
 * Show the Android navigation bar
 * No-op on iOS
 */
export const showNavigationBar = async (): Promise<void> => {
  if (Platform.OS !== 'android') {
    return;
  }

  try {
    await NavigationBar.setVisibilityAsync('visible');
  } catch (error) {
    console.warn('Failed to show navigation bar:', error);
  }
};
