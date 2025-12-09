/**
 * Test network connectivity check function
 * Requirements: 6.3, 6.5
 */

import NetInfo from '@react-native-community/netinfo';

// Import the function we want to test
// We need to access the internal function, so we'll test it through the upload function
import { uploadProfilePictureFixed } from '../api/settingsApi';

// Mock NetInfo
jest.mock('@react-native-community/netinfo');
const mockNetInfo = NetInfo as jest.Mocked<typeof NetInfo>;

// Mock other dependencies
jest.mock('../utils/fileValidation', () => ({
  getFileInfo: jest.fn().mockResolvedValue({
    size: 1024 * 1024, // 1MB
    mimeType: 'image/jpeg',
  }),
  isValidImageType: jest.fn().mockReturnValue(true),
  isValidFileSize: jest.fn().mockReturnValue(true),
  getFileExtension: jest.fn().mockReturnValue('jpg'),
}));

jest.mock('../api/supabaseClient', () => ({
  supabase: {
    storage: {
      from: jest.fn().mockReturnValue({
        upload: jest.fn().mockResolvedValue({ error: null }),
        getPublicUrl: jest.fn().mockReturnValue({
          data: { publicUrl: 'https://example.com/test.jpg' }
        }),
      }),
    },
    from: jest.fn().mockReturnValue({
      update: jest.fn().mockResolvedValue({ error: null }),
    }),
  },
}));

describe('Network Connectivity Check', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should detect offline state and prevent upload', async () => {
    // Mock offline state
    mockNetInfo.fetch.mockResolvedValue({
      type: 'none',
      isConnected: false,
      isInternetReachable: false,
      details: null,
    } as any);

    const mockAsset = {
      uri: 'file://test-image.jpg',
      width: 500,
      height: 500,
      fileName: 'test-image.jpg',
      fileSize: 1024 * 1024,
      type: 'image/jpeg',
    };

    const result = await uploadProfilePictureFixed('test-user', mockAsset);

    expect(result.error).toBeTruthy();
    expect(result.error?.message).toContain('Cannot upload profile picture while offline');
    expect(result.url).toBeNull();
  });

  it('should allow upload when online', async () => {
    // Mock online state
    mockNetInfo.fetch.mockResolvedValue({
      type: 'wifi',
      isConnected: true,
      isInternetReachable: true,
      details: {
        isConnectionExpensive: false,
        ssid: 'test-wifi',
        bssid: 'test-bssid',
        strength: 100,
        ipAddress: '192.168.1.1',
        subnet: '255.255.255.0',
        frequency: 2400,
      },
    } as any);

    const mockAsset = {
      uri: 'file://test-image.jpg',
      width: 500,
      height: 500,
      fileName: 'test-image.jpg',
      fileSize: 1024 * 1024,
      type: 'image/jpeg',
    };

    const result = await uploadProfilePictureFixed('test-user', mockAsset);

    expect(result.error).toBeNull();
    expect(result.url).toBe('https://example.com/test.jpg');
  });

  it('should handle unknown internet reachability gracefully', async () => {
    // Mock state where internet reachability is unknown (null)
    mockNetInfo.fetch.mockResolvedValue({
      type: 'cellular',
      isConnected: true,
      isInternetReachable: null, // Unknown
      details: {
        isConnectionExpensive: true,
        cellularGeneration: '4g',
        carrier: 'Test Carrier',
      },
    } as any);

    const mockAsset = {
      uri: 'file://test-image.jpg',
      width: 500,
      height: 500,
      fileName: 'test-image.jpg',
      fileSize: 1024 * 1024,
      type: 'image/jpeg',
    };

    const result = await uploadProfilePictureFixed('test-user', mockAsset);

    // Should assume online when reachability is unknown
    expect(result.error).toBeNull();
    expect(result.url).toBe('https://example.com/test.jpg');
  });

  it('should handle NetInfo fetch failure gracefully', async () => {
    // Mock NetInfo fetch failure
    mockNetInfo.fetch.mockRejectedValue(new Error('NetInfo fetch failed'));

    const mockAsset = {
      uri: 'file://test-image.jpg',
      width: 500,
      height: 500,
      fileName: 'test-image.jpg',
      fileSize: 1024 * 1024,
      type: 'image/jpeg',
    };

    const result = await uploadProfilePictureFixed('test-user', mockAsset);

    // Should assume online when NetInfo fails
    expect(result.error).toBeNull();
    expect(result.url).toBe('https://example.com/test.jpg');
  });

  it('should detect when connected but internet is not reachable', async () => {
    // Mock state where device is connected to network but internet is not reachable
    mockNetInfo.fetch.mockResolvedValue({
      type: 'wifi',
      isConnected: true,
      isInternetReachable: false, // Connected to WiFi but no internet
      details: {
        isConnectionExpensive: false,
        ssid: 'test-wifi-no-internet',
        bssid: 'test-bssid',
        strength: 100,
        ipAddress: '192.168.1.1',
        subnet: '255.255.255.0',
        frequency: 2400,
      },
    } as any);

    const mockAsset = {
      uri: 'file://test-image.jpg',
      width: 500,
      height: 500,
      fileName: 'test-image.jpg',
      fileSize: 1024 * 1024,
      type: 'image/jpeg',
    };

    const result = await uploadProfilePictureFixed('test-user', mockAsset);

    expect(result.error).toBeTruthy();
    expect(result.error?.message).toContain('Cannot upload profile picture while offline');
    expect(result.url).toBeNull();
  });
});