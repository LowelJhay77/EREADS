import React from 'react';
import { render } from '@testing-library/react-native';
import OfflineIndicator from '../OfflineIndicator';

// Mock the network connectivity manager
jest.mock('../../utils/networkConnectivityManager', () => ({
  networkConnectivityManager: {
    getStatus: () => ({
      isOnline: true,
      pendingOperationsCount: 0,
      pendingOperations: [],
    }),
  },
}));

describe('OfflineIndicator', () => {
  it('should render when isOffline is true', () => {
    const { getByText } = render(<OfflineIndicator isOffline={true} />);
    expect(getByText('No Internet Connection')).toBeTruthy();
  });

  it('should not render when isOffline is false and wasOffline is false', () => {
    const { queryByText } = render(<OfflineIndicator isOffline={false} wasOffline={false} />);
    // Component should return null when not offline and not recently offline
    expect(queryByText('No Internet Connection')).toBeNull();
  });

  it('should display warning icon when offline', () => {
    const { getByText } = render(<OfflineIndicator isOffline={true} />);
    expect(getByText('⚠️')).toBeTruthy();
  });

  it('should show connection restored message when wasOffline is true and isOffline is false', () => {
    const { getByText } = render(<OfflineIndicator isOffline={false} wasOffline={true} />);
    expect(getByText('Connection Restored')).toBeTruthy();
    expect(getByText('✅')).toBeTruthy();
  });

  it('should show pending operations count when offline', () => {
    // Mock pending operations
    const mockNetworkManager = require('../../utils/networkConnectivityManager');
    mockNetworkManager.networkConnectivityManager.getStatus = () => ({
      isOnline: false,
      pendingOperationsCount: 3,
      pendingOperations: ['op1', 'op2', 'op3'],
    });

    const { getByText } = render(<OfflineIndicator isOffline={true} />);
    expect(getByText('No Internet Connection (3 operations pending)')).toBeTruthy();
  });

  it('should show retry button when offline and onRetry is provided', () => {
    const mockOnRetry = jest.fn();
    const { getByText } = render(<OfflineIndicator isOffline={true} onRetry={mockOnRetry} />);
    expect(getByText('Retry')).toBeTruthy();
  });

  it('should show connection type when provided', () => {
    const { getByText } = render(<OfflineIndicator isOffline={true} connectionType="wifi" />);
    expect(getByText('(wifi)')).toBeTruthy();
  });
});
