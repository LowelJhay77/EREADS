import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import AssessmentScreen from '../AssessmentScreen';
import { AudioProcessingError, AudioProcessingErrorType } from '../../utils/assessmentHelpers';

// Mock dependencies
jest.mock('../../api/authApi', () => ({
  getCurrentUser: jest.fn(),
}));

jest.mock('../../api/assessmentApi', () => ({
  createAssessment: jest.fn(),
}));

jest.mock('../../utils/assessmentHelpers', () => ({
  processAudioRecording: jest.fn(),
  AudioProcessingError: class AudioProcessingError extends Error {
    type: string;
    userMessage: string;
    constructor(type: string, message: string, userMessage: string) {
      super(message);
      this.type = type;
      this.userMessage = userMessage;
    }
  },
  AudioProcessingErrorType: {
    NETWORK_ERROR: 'NETWORK_ERROR',
    API_KEY_ERROR: 'API_KEY_ERROR',
    TRANSCRIPTION_ERROR: 'TRANSCRIPTION_ERROR',
    TIMEOUT_ERROR: 'TIMEOUT_ERROR',
    FILE_READ_ERROR: 'FILE_READ_ERROR',
    UNKNOWN_ERROR: 'UNKNOWN_ERROR',
  },
}));

jest.mock('../../components/StoryDisplay', () => 'StoryDisplay');
jest.mock('../../components/RecordingControls', () => {
  const React = require('react');
  return function RecordingControls({ onRecordingComplete }: any) {
    return React.createElement('View', {
      testID: 'recording-controls',
      onPress: () => onRecordingComplete('file://test.m4a', 10),
    });
  };
});

// Mock Alert
jest.spyOn(Alert, 'alert');

const mockNavigation = {
  navigate: jest.fn(),
  goBack: jest.fn(),
} as any;

const mockRoute = {
  params: {
    studentId: 'student-123',
    studentName: 'John Doe',
    story: {
      id: 'story-123',
      title: 'Test Story',
      content: 'Once upon a time...',
      grade_level: '1',
      language: 'English',
    },
  },
} as any;

describe('AssessmentScreen - Production Mode', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should not display dev mode or test scenario UI', () => {
    render(<AssessmentScreen navigation={mockNavigation} route={mockRoute} />);

    // Test scenario UI should not be visible
    expect(screen.queryByText(/Test Scenario/i)).toBeNull();
    expect(screen.queryByText(/Perfect Reading/i)).toBeNull();
    expect(screen.queryByText(/Partial Reading/i)).toBeNull();
    expect(screen.queryByText(/Noisy Environment/i)).toBeNull();
    
    // Dev mode toggle should not be visible
    expect(screen.queryByText(/Dev Mode/i)).toBeNull();
  });

  it('should display only production recording controls', () => {
    render(<AssessmentScreen navigation={mockNavigation} route={mockRoute} />);

    // Core functionality should always be visible
    expect(screen.getByText('Student:')).toBeTruthy();
    expect(screen.getByText('John Doe')).toBeTruthy();
    expect(screen.getByText('Story:')).toBeTruthy();
    expect(screen.getByText('Recording:')).toBeTruthy();
  });

  it('should handle story validation', () => {
    const routeWithoutStory = {
      params: {
        studentId: 'student-123',
        studentName: 'John Doe',
        story: null,
      },
    } as any;

    render(<AssessmentScreen navigation={mockNavigation} route={routeWithoutStory} />);

    // Should show loading state when story is missing
    expect(screen.getByText('Loading...')).toBeTruthy();
  });
});

describe('AssessmentScreen - Error Handling', () => {
  const { processAudioRecording } = require('../../utils/assessmentHelpers');
  const { getCurrentUser } = require('../../api/authApi');

  beforeEach(() => {
    jest.clearAllMocks();
    (Alert.alert as jest.Mock).mockClear();
    
    // Default mock for getCurrentUser
    getCurrentUser.mockResolvedValue({
      user: { id: 'user-123' },
      error: null,
    });
  });

  it('should show network error alert with retry option', async () => {
    const networkError = new AudioProcessingError(
      AudioProcessingErrorType.NETWORK_ERROR,
      'Network request failed',
      'No internet connection. Please check your network and try again.'
    );
    
    processAudioRecording.mockRejectedValueOnce(networkError);

    const { getByTestId } = render(
      <AssessmentScreen navigation={mockNavigation} route={mockRoute} />
    );

    // Simulate recording completion
    const recordingControls = getByTestId('recording-controls');
    fireEvent.press(recordingControls);

    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith(
        'No Internet Connection',
        'No internet connection. Please check your network and try again.',
        expect.arrayContaining([
          expect.objectContaining({ text: 'Retry' }),
          expect.objectContaining({ text: 'Cancel', style: 'cancel' }),
        ])
      );
    });
  });

  it('should show API key error alert without retry option', async () => {
    const apiKeyError = new AudioProcessingError(
      AudioProcessingErrorType.API_KEY_ERROR,
      'API key not configured',
      'Speech analysis is not properly configured. Please contact support.'
    );
    
    processAudioRecording.mockRejectedValueOnce(apiKeyError);

    const { getByTestId } = render(
      <AssessmentScreen navigation={mockNavigation} route={mockRoute} />
    );

    // Simulate recording completion
    const recordingControls = getByTestId('recording-controls');
    fireEvent.press(recordingControls);

    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith(
        'Configuration Error',
        'Speech analysis is not properly configured. Please contact support.',
        [{ text: 'OK' }]
      );
    });
  });

  it('should show transcription failure alert with retry option', async () => {
    const transcriptionError = new AudioProcessingError(
      AudioProcessingErrorType.TRANSCRIPTION_ERROR,
      'Transcription failed',
      'Unable to analyze the recording. The audio may be unclear or too short. Please try recording again.'
    );
    
    processAudioRecording.mockRejectedValueOnce(transcriptionError);

    const { getByTestId } = render(
      <AssessmentScreen navigation={mockNavigation} route={mockRoute} />
    );

    // Simulate recording completion
    const recordingControls = getByTestId('recording-controls');
    fireEvent.press(recordingControls);

    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith(
        'Analysis Failed',
        'Unable to analyze the recording. The audio may be unclear or too short. Please try recording again.',
        expect.arrayContaining([
          expect.objectContaining({ text: 'Try Again' }),
          expect.objectContaining({ text: 'Cancel', style: 'cancel' }),
        ])
      );
    });
  });

  it('should show timeout alert with retry option', async () => {
    const timeoutError = new AudioProcessingError(
      AudioProcessingErrorType.TIMEOUT_ERROR,
      'Request timeout',
      'The analysis is taking longer than expected. Please try again with a shorter recording.'
    );
    
    processAudioRecording.mockRejectedValueOnce(timeoutError);

    const { getByTestId } = render(
      <AssessmentScreen navigation={mockNavigation} route={mockRoute} />
    );

    // Simulate recording completion
    const recordingControls = getByTestId('recording-controls');
    fireEvent.press(recordingControls);

    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith(
        'Analysis Timeout',
        'The analysis is taking longer than expected. Please try again with a shorter recording.',
        expect.arrayContaining([
          expect.objectContaining({ text: 'Retry' }),
          expect.objectContaining({ text: 'Cancel', style: 'cancel' }),
        ])
      );
    });
  });

  it('should show file read error alert without retry option', async () => {
    const fileError = new AudioProcessingError(
      AudioProcessingErrorType.FILE_READ_ERROR,
      'Failed to read file',
      'Unable to read the audio file. Please try recording again.'
    );
    
    processAudioRecording.mockRejectedValueOnce(fileError);

    const { getByTestId } = render(
      <AssessmentScreen navigation={mockNavigation} route={mockRoute} />
    );

    // Simulate recording completion
    const recordingControls = getByTestId('recording-controls');
    fireEvent.press(recordingControls);

    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith(
        'File Error',
        'Unable to read the audio file. Please try recording again.',
        [{ text: 'OK' }]
      );
    });
  });

  it('should show unknown error alert with retry option', async () => {
    const unknownError = new AudioProcessingError(
      AudioProcessingErrorType.UNKNOWN_ERROR,
      'Unknown error occurred',
      'An unexpected error occurred. Please try again.'
    );
    
    processAudioRecording.mockRejectedValueOnce(unknownError);

    const { getByTestId } = render(
      <AssessmentScreen navigation={mockNavigation} route={mockRoute} />
    );

    // Simulate recording completion
    const recordingControls = getByTestId('recording-controls');
    fireEvent.press(recordingControls);

    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith(
        'Error',
        'An unexpected error occurred. Please try again.',
        expect.arrayContaining([
          expect.objectContaining({ text: 'Retry' }),
          expect.objectContaining({ text: 'Cancel', style: 'cancel' }),
        ])
      );
    });
  });

  it('should display "Analyzing speech..." message during processing', async () => {
    processAudioRecording.mockImplementation(() => 
      new Promise(resolve => setTimeout(() => resolve({
        wordAnalysis: { total_words: 10, correct_words: 8, incorrect_words: 1, skipped_words: 1, self_corrections: 0 },
        accuracy: 80,
        wordsPerMinute: 60,
      }), 100))
    );

    const { getByTestId, getByText } = render(
      <AssessmentScreen navigation={mockNavigation} route={mockRoute} />
    );

    // Simulate recording completion
    const recordingControls = getByTestId('recording-controls');
    fireEvent.press(recordingControls);

    // Check that "Analyzing speech..." message is displayed
    await waitFor(() => {
      expect(getByText('Analyzing speech...')).toBeTruthy();
    });
  });

  it('should handle retry when user presses retry button', async () => {
    const networkError = new AudioProcessingError(
      AudioProcessingErrorType.NETWORK_ERROR,
      'Network request failed',
      'No internet connection. Please check your network and try again.'
    );
    
    // First call fails, second call succeeds
    processAudioRecording
      .mockRejectedValueOnce(networkError)
      .mockResolvedValueOnce({
        wordAnalysis: { total_words: 10, correct_words: 8, incorrect_words: 1, skipped_words: 1, self_corrections: 0 },
        accuracy: 80,
        wordsPerMinute: 60,
      });

    const { getByTestId } = render(
      <AssessmentScreen navigation={mockNavigation} route={mockRoute} />
    );

    // Simulate recording completion
    const recordingControls = getByTestId('recording-controls');
    fireEvent.press(recordingControls);

    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalled();
    });

    // Get the retry callback from the Alert.alert call
    const alertCall = (Alert.alert as jest.Mock).mock.calls[0];
    const buttons = alertCall[2];
    const retryButton = buttons.find((btn: any) => btn.text === 'Retry');
    
    // Simulate pressing retry
    if (retryButton && retryButton.onPress) {
      retryButton.onPress();
    }

    // Verify processAudioRecording was called again
    await waitFor(() => {
      expect(processAudioRecording).toHaveBeenCalledTimes(2);
    });
  });
});
