import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import RecordingControls from '../RecordingControls';
import { Audio } from 'expo-av';

// Mock expo-av
jest.mock('expo-av', () => ({
  Audio: {
    requestPermissionsAsync: jest.fn(),
    setAudioModeAsync: jest.fn(),
    Recording: {
      createAsync: jest.fn(),
    },
    RecordingOptionsPresets: {
      HIGH_QUALITY: {},
    },
  },
}));

describe('RecordingControls', () => {
  const mockOnRecordingComplete = jest.fn();
  const mockOnRecordingStart = jest.fn();
  const mockOnRecordingStop = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    (Audio.requestPermissionsAsync as jest.Mock).mockResolvedValue({
      status: 'granted',
    });
  });

  it('should render with initial state', () => {
    const { getByText } = render(
      <RecordingControls onRecordingComplete={mockOnRecordingComplete} />
    );

    expect(getByText('00:00')).toBeTruthy();
    expect(getByText('Start Recording')).toBeTruthy();
  });

  it('should request microphone permissions on mount', async () => {
    render(<RecordingControls onRecordingComplete={mockOnRecordingComplete} />);

    await waitFor(() => {
      expect(Audio.requestPermissionsAsync).toHaveBeenCalled();
    });
  });

  it('should show permission message when permission is denied', async () => {
    (Audio.requestPermissionsAsync as jest.Mock).mockResolvedValue({
      status: 'denied',
    });

    const { getByText } = render(
      <RecordingControls onRecordingComplete={mockOnRecordingComplete} />
    );

    await waitFor(() => {
      expect(getByText('Microphone permission is required')).toBeTruthy();
    });
  });

  it('should display pause and stop buttons when recording', async () => {
    const mockRecording = {
      pauseAsync: jest.fn(),
      startAsync: jest.fn(),
      stopAndUnloadAsync: jest.fn(),
      getURI: jest.fn().mockReturnValue('file://test.m4a'),
    };

    (Audio.Recording.createAsync as jest.Mock).mockResolvedValue({
      recording: mockRecording,
    });

    const { getByText } = render(
      <RecordingControls
        onRecordingComplete={mockOnRecordingComplete}
        onRecordingStart={mockOnRecordingStart}
      />
    );

    await waitFor(() => {
      expect(getByText('Start Recording')).toBeTruthy();
    });

    fireEvent.press(getByText('Start Recording'));

    await waitFor(() => {
      expect(getByText('Pause')).toBeTruthy();
      expect(getByText('Stop')).toBeTruthy();
      expect(mockOnRecordingStart).toHaveBeenCalled();
    });
  });
});
