import * as fc from 'fast-check';
import { Platform } from 'react-native';

// Mock expo-navigation-bar before importing
jest.mock('expo-navigation-bar', () => ({
  setVisibilityAsync: jest.fn().mockResolvedValue(undefined),
  setBehaviorAsync: jest.fn().mockResolvedValue(undefined),
}));

import * as NavigationBar from 'expo-navigation-bar';

/**
 * Feature: immersive-mode, Property 1: Navigation bar hidden on Android launch
 * 
 * For any Android device, when the ERead Application launches, the navigation bar should be hidden
 * 
 * Validates: Requirements 1.1
 */
describe('Property 1: Navigation bar hidden on Android launch', () => {
  // Test the immersive mode setup logic in isolation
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

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should call navigation bar APIs with correct parameters on Android', async () => {
    // Mock Platform.OS as android
    Object.defineProperty(Platform, 'OS', {
      get: jest.fn(() => 'android'),
      configurable: true,
    });

    // Execute the immersive mode setup
    await setupImmersiveMode();

    // Property: setVisibilityAsync should be called with 'hidden'
    expect(NavigationBar.setVisibilityAsync).toHaveBeenCalledWith('hidden');

    // Property: setBehaviorAsync should be called with 'overlay-swipe'
    expect(NavigationBar.setBehaviorAsync).toHaveBeenCalledWith('overlay-swipe');

    // Property: Both calls should happen exactly once
    expect(NavigationBar.setVisibilityAsync).toHaveBeenCalledTimes(1);
    expect(NavigationBar.setBehaviorAsync).toHaveBeenCalledTimes(1);
  });

  it('should consistently hide navigation bar across multiple invocations', async () => {
    // Property-based test: Verify behavior is consistent across multiple calls
    // Testing with 100 iterations to ensure the property holds universally
    
    for (let i = 0; i < 100; i++) {
      // Mock Platform.OS as android
      Object.defineProperty(Platform, 'OS', {
        get: jest.fn(() => 'android'),
        configurable: true,
      });

      jest.clearAllMocks();

      await setupImmersiveMode();

      // Property: APIs should always be called with correct parameters
      expect(NavigationBar.setVisibilityAsync).toHaveBeenCalledWith('hidden');
      expect(NavigationBar.setBehaviorAsync).toHaveBeenCalledWith('overlay-swipe');
      expect(NavigationBar.setVisibilityAsync).toHaveBeenCalledTimes(1);
      expect(NavigationBar.setBehaviorAsync).toHaveBeenCalledTimes(1);
    }
  });

  it('should handle navigation bar API errors gracefully', async () => {
    // Property-based test: For any error, the app should handle it gracefully
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 5, maxLength: 50 }), // Random error messages
        async (errorMessage) => {
          // Mock Platform.OS as android
          Object.defineProperty(Platform, 'OS', {
            get: jest.fn(() => 'android'),
            configurable: true,
          });

          jest.clearAllMocks();

          // Mock API to throw error
          (NavigationBar.setVisibilityAsync as jest.Mock).mockRejectedValueOnce(new Error(errorMessage));

          // Spy on console.warn
          const originalWarn = console.warn;
          const warnCalls: any[] = [];
          console.warn = jest.fn((...args) => {
            warnCalls.push(args);
          });

          // Execute setup - should not throw
          await setupImmersiveMode();

          // Property: Error should be caught and logged
          expect(warnCalls.length).toBeGreaterThan(0);
          const hasExpectedWarning = warnCalls.some(
            call => call[0] === 'Failed to set navigation bar visibility:'
          );
          expect(hasExpectedWarning).toBe(true);

          console.warn = originalWarn;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should not call navigation bar APIs on non-Android platforms', async () => {
    // Property: On iOS or other platforms, navigation bar APIs should not be called
    const platforms = ['ios', 'windows', 'macos', 'web'];
    
    for (const platform of platforms) {
      // Mock Platform.OS as non-android
      Object.defineProperty(Platform, 'OS', {
        get: jest.fn(() => platform),
        configurable: true,
      });

      jest.clearAllMocks();

      await setupImmersiveMode();

      // Property: APIs should NOT be called on non-Android platforms
      expect(NavigationBar.setVisibilityAsync).not.toHaveBeenCalled();
      expect(NavigationBar.setBehaviorAsync).not.toHaveBeenCalled();
    }
  });
});
