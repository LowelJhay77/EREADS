import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import * as fc from 'fast-check';
import RecordingControls from '../RecordingControls';
import { Audio } from 'expo-av';
import { Alert } from 'react-native';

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

/**
 * Feature: assessment-enhancements, Property 13: Recording Reset State Clearing
 * 
 * For any recording in progress, confirming reset SHALL clear all recording progress
 * and return to the initial idle state.
 * 
 * Validates: Requirements 8.3, 8.4
 */
describe('Property 13: Recording Reset State Clearing', () => {
  const mockOnRecordingComplete = jest.fn();
  const mockOnRecordingStart = jest.fn();
  const mockOnRecordingStop = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    (Audio.requestPermissionsAsync as jest.Mock).mockResolvedValue({
      status: 'granted',
    });
  });

  it('should clear recording state and return to idle after reset confirmation', async () => {
    // Property: For any recording state, reset should clear all state and return to idle
    await fc.assert(
      fc.asyncProperty(
        fc.boolean(), // isPaused state
        async (isPaused) => {
          // Setup mock recording
          const mockRecording = {
            pauseAsync: jest.fn().mockResolvedValue(undefined),
            startAsync: jest.fn().mockResolvedValue(undefined),
            stopAndUnloadAsync: jest.fn().mockResolvedValue(undefined),
            getURI: jest.fn().mockReturnValue('file://test.m4a'),
          };

          (Audio.Recording.createAsync as jest.Mock).mockResolvedValue({
            recording: mockRecording,
          });

          // Mock Alert to auto-confirm reset
          jest.spyOn(Alert, 'alert').mockImplementation((title, message, buttons) => {
            const resetButton = buttons?.find((b: any) => b.text === 'Reset');
            if (resetButton && resetButton.onPress) {
              resetButton.onPress();
            }
          });

          const { getByText, queryByText } = render(
            <RecordingControls
              onRecordingComplete={mockOnRecordingComplete}
              onRecordingStart={mockOnRecordingStart}
            />
          );

          // Wait for permissions
          await waitFor(() => expect(Audio.requestPermissionsAsync).toHaveBeenCalled());

          // Start recording
          fireEvent.press(getByText('Start Recording'));
          await waitFor(() => expect(mockOnRecordingStart).toHaveBeenCalled());

          // Optionally pause
          if (isPaused) {
            await waitFor(() => expect(getByText('Pause')).toBeTruthy());
            fireEvent.press(getByText('Pause'));
            await waitFor(() => expect(mockRecording.pauseAsync).toHaveBeenCalled());
          }

          // Press Reset
          await waitFor(() => expect(getByText('Reset')).toBeTruthy());
          fireEvent.press(getByText('Reset'));

          // Property: After reset, should return to idle state
          await waitFor(() => {
            expect(mockRecording.stopAndUnloadAsync).toHaveBeenCalled();
            expect(getByText('Start Recording')).toBeTruthy();
            expect(queryByText('Pause')).toBeNull();
            expect(queryByText('Resume')).toBeNull();
            expect(queryByText('Stop')).toBeNull();
            expect(queryByText('Reset')).toBeNull();
          });

          // Property: onRecordingComplete should NOT be called on reset
          expect(mockOnRecordingComplete).not.toHaveBeenCalled();
        }
      ),
      { numRuns: 5 } // Reduced runs for faster execution
    );
  });

  it('should show confirmation dialog before resetting', async () => {
    // Property: Reset button should always show confirmation dialog
    const mockRecording = {
      pauseAsync: jest.fn().mockResolvedValue(undefined),
      startAsync: jest.fn().mockResolvedValue(undefined),
      stopAndUnloadAsync: jest.fn().mockResolvedValue(undefined),
      getURI: jest.fn().mockReturnValue('file://test.m4a'),
    };

    (Audio.Recording.createAsync as jest.Mock).mockResolvedValue({
      recording: mockRecording,
    });

    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});

    const { getByText } = render(
      <RecordingControls onRecordingComplete={mockOnRecordingComplete} />
    );

    await waitFor(() => expect(Audio.requestPermissionsAsync).toHaveBeenCalled());

    // Start recording
    fireEvent.press(getByText('Start Recording'));
    await waitFor(() => expect(getByText('Reset')).toBeTruthy());

    // Press Reset
    fireEvent.press(getByText('Reset'));

    // Property: Should show confirmation dialog with correct parameters
    expect(alertSpy).toHaveBeenCalledWith(
      'Reset Recording',
      'Are you sure you want to discard this recording and start over?',
      expect.arrayContaining([
        expect.objectContaining({ text: 'Cancel', style: 'cancel' }),
        expect.objectContaining({ text: 'Reset', style: 'destructive' }),
      ])
    );
  });

  it('should not reset if user cancels the confirmation dialog', async () => {
    // Property: Canceling reset should preserve recording state
    const mockRecording = {
      pauseAsync: jest.fn().mockResolvedValue(undefined),
      startAsync: jest.fn().mockResolvedValue(undefined),
      stopAndUnloadAsync: jest.fn().mockResolvedValue(undefined),
      getURI: jest.fn().mockReturnValue('file://test.m4a'),
    };

    (Audio.Recording.createAsync as jest.Mock).mockResolvedValue({
      recording: mockRecording,
    });

    // Mock Alert to trigger Cancel button
    jest.spyOn(Alert, 'alert').mockImplementation((title, message, buttons) => {
      const cancelButton = buttons?.find((b: any) => b.text === 'Cancel');
      if (cancelButton && cancelButton.onPress) {
        cancelButton.onPress();
      }
    });

    const { getByText, queryByText } = render(
      <RecordingControls onRecordingComplete={mockOnRecordingComplete} />
    );

    await waitFor(() => expect(Audio.requestPermissionsAsync).toHaveBeenCalled());

    // Start recording
    fireEvent.press(getByText('Start Recording'));
    await waitFor(() => expect(getByText('Reset')).toBeTruthy());

    // Press Reset
    fireEvent.press(getByText('Reset'));

    // Wait a bit
    await new Promise(resolve => setTimeout(resolve, 100));

    // Property: After canceling, recording controls should still be visible
    expect(queryByText('Pause')).toBeTruthy();
    expect(queryByText('Stop')).toBeTruthy();
    expect(queryByText('Reset')).toBeTruthy();
    expect(queryByText('Start Recording')).toBeNull();

    // Property: stopAndUnloadAsync should NOT be called when canceled
    expect(mockRecording.stopAndUnloadAsync).not.toHaveBeenCalled();
  });
});
