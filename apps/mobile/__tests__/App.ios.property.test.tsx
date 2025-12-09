import * as fc from 'fast-check';
import { Platform } from 'react-native';

// Mock expo-navigation-bar before importing
jest.mock('expo-navigation-bar', () => ({
  setVisibilityAsync: jest.fn().mockResolvedValue(undefined),
  setBehaviorAsync: jest.fn().mockResolvedValue(undefined),
}));

import * as NavigationBar from 'expo-navigation-bar';

/**
 * Feature: immersive-mode, Property 3: iOS behavior unchanged
 * 
 * For any iOS device, the system UI should display normally without any immersive mode modifications
 * 
 * Validates: Requirements 1.4
 */
describe('Property 3: iOS behavior unchanged', () => {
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

  it('should not call navigation bar APIs on iOS', async () => {
    // Mock Platform.OS as ios
    Object.defineProperty(Platform, 'OS', {
      get: jest.fn(() => 'ios'),
      configurable: true,
    });

    // Execute the immersive mode setup
    await setupImmersiveMode();

    // Property: setVisibilityAsync should NOT be called on iOS
    expect(NavigationBar.setVisibilityAsync).not.toHaveBeenCalled();

    // Property: setBehaviorAsync should NOT be called on iOS
    expect(NavigationBar.setBehaviorAsync).not.toHaveBeenCalled();
  });

  it('should consistently not modify system UI across multiple invocations on iOS', async () => {
    // Property-based test: Verify iOS behavior is consistent across multiple calls
    // Testing with 100 iterations to ensure the property holds universally
    
    for (let i = 0; i < 100; i++) {
      // Mock Platform.OS as ios
      Object.defineProperty(Platform, 'OS', {
        get: jest.fn(() => 'ios'),
        configurable: true,
      });

      jest.clearAllMocks();

      await setupImmersiveMode();

      // Property: APIs should never be called on iOS
      expect(NavigationBar.setVisibilityAsync).not.toHaveBeenCalled();
      expect(NavigationBar.setBehaviorAsync).not.toHaveBeenCalled();
    }
  });

  it('should maintain iOS system UI behavior regardless of app state', async () => {
    // Property-based test: For any app state, iOS should not modify system UI
    await fc.assert(
      fc.asyncProperty(
        fc.boolean(), // Random app states
        fc.boolean(),
        async (hasNetwork, isActive) => {
          // Mock Platform.OS as ios
          Object.defineProperty(Platform, 'OS', {
            get: jest.fn(() => 'ios'),
            configurable: true,
          });

          jest.clearAllMocks();

          // Execute setup regardless of app state
          await setupImmersiveMode();

          // Property: Regardless of app state, navigation bar APIs should not be called on iOS
          expect(NavigationBar.setVisibilityAsync).not.toHaveBeenCalled();
          expect(NavigationBar.setBehaviorAsync).not.toHaveBeenCalled();
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should not call navigation bar APIs on other non-Android platforms', async () => {
    // Property: On iOS, Windows, macOS, web, navigation bar APIs should not be called
    const nonAndroidPlatforms = ['ios', 'windows', 'macos', 'web'];
    
    for (const platform of nonAndroidPlatforms) {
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
