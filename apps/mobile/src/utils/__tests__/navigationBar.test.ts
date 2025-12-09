import { Platform } from 'react-native';
import * as NavigationBar from 'expo-navigation-bar';
import { hideNavigationBar, showNavigationBar } from '../navigationBar';

// Mock the dependencies
jest.mock('react-native', () => ({
  Platform: {
    OS: 'android',
  },
}));

jest.mock('expo-navigation-bar', () => ({
  setVisibilityAsync: jest.fn(),
  setBehaviorAsync: jest.fn(),
}));

describe('navigationBar utilities', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Reset console.warn mock
    jest.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('hideNavigationBar', () => {
    it('should hide navigation bar on Android', async () => {
      (Platform.OS as any) = 'android';

      await hideNavigationBar();

      expect(NavigationBar.setVisibilityAsync).toHaveBeenCalledWith('hidden');
      expect(NavigationBar.setBehaviorAsync).toHaveBeenCalledWith('overlay-swipe');
    });

    it('should not call navigation bar APIs on iOS', async () => {
      (Platform.OS as any) = 'ios';

      await hideNavigationBar();

      expect(NavigationBar.setVisibilityAsync).not.toHaveBeenCalled();
      expect(NavigationBar.setBehaviorAsync).not.toHaveBeenCalled();
    });

    it('should handle errors gracefully', async () => {
      (Platform.OS as any) = 'android';
      const error = new Error('Navigation bar API failed');
      (NavigationBar.setVisibilityAsync as jest.Mock).mockRejectedValueOnce(error);

      await hideNavigationBar();

      expect(console.warn).toHaveBeenCalledWith('Failed to hide navigation bar:', error);
    });

    it('should handle errors from setBehaviorAsync', async () => {
      (Platform.OS as any) = 'android';
      const error = new Error('Behavior API failed');
      (NavigationBar.setVisibilityAsync as jest.Mock).mockResolvedValueOnce(undefined);
      (NavigationBar.setBehaviorAsync as jest.Mock).mockRejectedValueOnce(error);

      await hideNavigationBar();

      expect(console.warn).toHaveBeenCalledWith('Failed to hide navigation bar:', error);
    });
  });

  describe('showNavigationBar', () => {
    it('should show navigation bar on Android', async () => {
      (Platform.OS as any) = 'android';

      await showNavigationBar();

      expect(NavigationBar.setVisibilityAsync).toHaveBeenCalledWith('visible');
    });

    it('should not call navigation bar APIs on iOS', async () => {
      (Platform.OS as any) = 'ios';

      await showNavigationBar();

      expect(NavigationBar.setVisibilityAsync).not.toHaveBeenCalled();
    });

    it('should handle errors gracefully', async () => {
      (Platform.OS as any) = 'android';
      const error = new Error('Navigation bar API failed');
      (NavigationBar.setVisibilityAsync as jest.Mock).mockRejectedValueOnce(error);

      await showNavigationBar();

      expect(console.warn).toHaveBeenCalledWith('Failed to show navigation bar:', error);
    });
  });

  describe('platform detection', () => {
    it('should correctly detect Android platform', async () => {
      (Platform.OS as any) = 'android';

      await hideNavigationBar();

      expect(NavigationBar.setVisibilityAsync).toHaveBeenCalled();
    });

    it('should correctly detect iOS platform', async () => {
      (Platform.OS as any) = 'ios';

      await hideNavigationBar();

      expect(NavigationBar.setVisibilityAsync).not.toHaveBeenCalled();
    });

    it('should handle web platform as non-Android', async () => {
      (Platform.OS as any) = 'web';

      await hideNavigationBar();

      expect(NavigationBar.setVisibilityAsync).not.toHaveBeenCalled();
    });
  });
});
