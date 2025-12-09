/**
 * Integration test for complete assessment flow with real AI
 * 
 * This test verifies the complete flow from recording to Edge Function call to results:
 * 1. Recording completion triggers processAudioRecording
 * 2. Edge Function is called with correct parameters (audio, expectedText, duration)
 * 3. Results show realistic accuracy (not simulated 99%)
 * 4. Error scenarios are handled correctly (network, timeout, API key, etc.)
 * 
 * **Validates: Requirements 1.1, 1.2, 1.3, 1.4**
 */

import { processAudioRecording, AudioProcessingError, AudioProcessingErrorType } from '../utils/assessmentHelpers';
import * as FileSystem from 'expo-file-system';

// Mock dependencies
jest.mock('../api/supabaseClient', () => ({
  supabase: {
    functions: {
      invoke: jest.fn(),
    },
    from: jest.fn(() => ({
      insert: jest.fn().mockResolvedValue({ data: null, error: null }),
    })),
  },
}));

jest.mock('expo-file-system/legacy', () => ({
  readAsStringAsync: jest.fn(),
}));

// Import after mocking
import { supabase } from '../api/supabaseClient';

describe('Assessment Flow Integration Test', () => {
  const mockAudioUri = 'file:///path/to/audio.m4a';
  const mockStoryContent = 'The cat sat on the mat';
  const mockDuration = 10;
  const mockAudioBase64 = 'base64encodedaudiodata';

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Setup default mocks
    (FileSystem.readAsStringAsync as jest.Mock).mockResolvedValue(mockAudioBase64);
  });

  describe('Successful Assessment Flow', () => {
    test('should complete full flow: recording → Edge Function → results', async () => {
      // Mock successful Edge Function response with realistic accuracy
      const mockEdgeFunctionResponse = {
        data: {
          wordAnalysis: [
            { word: 'the', status: 'correct', position: 0 },
            { word: 'cat', status: 'correct', position: 1 },
            { word: 'sat', status: 'mispronunciation', position: 2 },
            { word: 'on', status: 'correct', position: 3 },
            { word: 'the', status: 'unspoken', position: 4 },
            { word: 'mat', status: 'correct', position: 5 },
          ],
          accuracy: 66.67, // Realistic accuracy (not 99%)
          wpm: 36,
          transcribedText: 'the cat set on mat',
        },
        error: null,
      };

      (supabase.functions.invoke as jest.Mock).mockResolvedValue(mockEdgeFunctionResponse);

      // Execute the flow
      const result = await processAudioRecording(mockAudioUri, mockStoryContent, mockDuration);

      // Verify Edge Function was called with correct parameters
      expect(supabase.functions.invoke).toHaveBeenCalledWith('analyze-speech', {
        body: {
          audio: mockAudioBase64,
          expectedText: mockStoryContent,
          duration: mockDuration,
        },
      });

      // Verify results show realistic accuracy (not simulated)
      expect(result.accuracy).toBe(66.67);
      expect(result.accuracy).not.toBe(99); // Not simulated perfect score
      expect(result.accuracy).not.toBeGreaterThan(95); // Realistic range

      // Verify WPM is calculated
      expect(result.wordsPerMinute).toBe(36);

      // Verify word analysis is converted correctly
      expect(result.wordAnalysis).toEqual({
        total_words: 6,
        correct_words: 4,
        incorrect_words: 1,
        skipped_words: 1,
        self_corrections: 0,
      });

      // Verify transcribed text is included
      expect(result.transcribedText).toBe('the cat set on mat');
    });

    test('should handle audio file reading correctly', async () => {
      const mockEdgeFunctionResponse = {
        data: {
          wordAnalysis: [{ word: 'test', status: 'correct', position: 0 }],
          accuracy: 100,
          wpm: 60,
          transcribedText: 'test',
        },
        error: null,
      };

      (supabase.functions.invoke as jest.Mock).mockResolvedValue(mockEdgeFunctionResponse);

      await processAudioRecording(mockAudioUri, 'test', mockDuration);

      // Verify file was read
      expect(FileSystem.readAsStringAsync).toHaveBeenCalledWith(
        mockAudioUri,
        expect.any(Object)
      );
    });

    test('should convert Edge Function response to mobile app format', async () => {
      const mockEdgeFunctionResponse = {
        data: {
          wordAnalysis: [
            { word: 'hello', status: 'correct', position: 0 },
            { word: 'world', status: 'unspoken', position: 1 },
            { word: 'test', status: 'mispronunciation', position: 2 },
          ],
          accuracy: 33.33,
          wpm: 45,
          transcribedText: 'hello tast',
        },
        error: null,
      };

      (supabase.functions.invoke as jest.Mock).mockResolvedValue(mockEdgeFunctionResponse);

      const result = await processAudioRecording(mockAudioUri, 'hello world test', mockDuration);

      expect(result.wordAnalysis).toEqual({
        total_words: 3,
        correct_words: 1,
        incorrect_words: 1,
        skipped_words: 1,
        self_corrections: 0,
      });
    });
  });

  describe('Error Scenarios', () => {
    test('should handle network errors with retry', async () => {
      const networkError = {
        message: 'Network request failed',
        code: 'NETWORK_ERROR',
      };

      // Fail first 2 attempts, succeed on 3rd
      (supabase.functions.invoke as jest.Mock)
        .mockResolvedValueOnce({ data: null, error: networkError })
        .mockResolvedValueOnce({ data: null, error: networkError })
        .mockResolvedValueOnce({
          data: {
            wordAnalysis: [{ word: 'test', status: 'correct', position: 0 }],
            accuracy: 100,
            wpm: 60,
            transcribedText: 'test',
          },
          error: null,
        });

      const result = await processAudioRecording(mockAudioUri, 'test', mockDuration);

      // Should have retried 3 times
      expect(supabase.functions.invoke).toHaveBeenCalledTimes(3);
      expect(result.accuracy).toBe(100);
    }, 10000); // Increase timeout to 10s for retry delays

    test('should throw AudioProcessingError for network failures after retries', async () => {
      const networkError = {
        message: 'Network request failed',
        code: 'NETWORK_ERROR',
      };

      (supabase.functions.invoke as jest.Mock).mockResolvedValue({
        data: null,
        error: networkError,
      });

      await expect(
        processAudioRecording(mockAudioUri, mockStoryContent, mockDuration)
      ).rejects.toThrow(AudioProcessingError);

      // Should have tried 3 times
      expect(supabase.functions.invoke).toHaveBeenCalledTimes(3);
      
      // Clear mocks for second test
      jest.clearAllMocks();
      (supabase.functions.invoke as jest.Mock).mockResolvedValue({
        data: null,
        error: networkError,
      });

      await expect(
        processAudioRecording(mockAudioUri, mockStoryContent, mockDuration)
      ).rejects.toMatchObject({
        type: AudioProcessingErrorType.NETWORK_ERROR,
        userMessage: expect.stringContaining('internet connection'),
      });

      // Should have tried 3 times for second call
      expect(supabase.functions.invoke).toHaveBeenCalledTimes(3);
    }, 15000); // Increase timeout for retry delays

    test('should handle API key configuration errors without retry', async () => {
      const apiKeyError = {
        message: 'ASSEMBLYAI_API_KEY not configured',
        status: 401,
      };

      (supabase.functions.invoke as jest.Mock).mockResolvedValue({
        data: null,
        error: apiKeyError,
      });

      await expect(
        processAudioRecording(mockAudioUri, mockStoryContent, mockDuration)
      ).rejects.toThrow(AudioProcessingError);

      await expect(
        processAudioRecording(mockAudioUri, mockStoryContent, mockDuration)
      ).rejects.toMatchObject({
        type: AudioProcessingErrorType.API_KEY_ERROR,
        userMessage: expect.stringContaining('not properly configured'),
      });

      // Should NOT retry for API key errors (1 call per test)
      expect(supabase.functions.invoke).toHaveBeenCalledTimes(2);
    });

    test('should handle transcription failures', async () => {
      const transcriptionError = {
        message: 'Transcription failed: audio quality too low',
      };

      (supabase.functions.invoke as jest.Mock).mockResolvedValue({
        data: null,
        error: transcriptionError,
      });

      await expect(
        processAudioRecording(mockAudioUri, mockStoryContent, mockDuration)
      ).rejects.toThrow(AudioProcessingError);

      // Clear mocks for second test
      jest.clearAllMocks();
      (supabase.functions.invoke as jest.Mock).mockResolvedValue({
        data: null,
        error: transcriptionError,
      });

      await expect(
        processAudioRecording(mockAudioUri, mockStoryContent, mockDuration)
      ).rejects.toMatchObject({
        type: AudioProcessingErrorType.TRANSCRIPTION_ERROR,
        userMessage: expect.stringContaining('Unable to analyze'),
      });
    }, 15000); // Increase timeout for retry delays

    test('should handle timeout errors', async () => {
      const timeoutError = {
        message: 'Request timeout after 120 seconds',
        code: 'TIMEOUT',
      };

      (supabase.functions.invoke as jest.Mock).mockResolvedValue({
        data: null,
        error: timeoutError,
      });

      await expect(
        processAudioRecording(mockAudioUri, mockStoryContent, mockDuration)
      ).rejects.toThrow(AudioProcessingError);

      // Clear mocks for second test
      jest.clearAllMocks();
      (supabase.functions.invoke as jest.Mock).mockResolvedValue({
        data: null,
        error: timeoutError,
      });

      await expect(
        processAudioRecording(mockAudioUri, mockStoryContent, mockDuration)
      ).rejects.toMatchObject({
        type: AudioProcessingErrorType.TIMEOUT_ERROR,
        userMessage: expect.stringContaining('taking longer than expected'),
      });
    }, 15000); // Increase timeout for retry delays

    test('should handle file read errors without retry', async () => {
      (FileSystem.readAsStringAsync as jest.Mock).mockRejectedValue(
        new Error('File not found')
      );

      await expect(
        processAudioRecording(mockAudioUri, mockStoryContent, mockDuration)
      ).rejects.toThrow(AudioProcessingError);

      await expect(
        processAudioRecording(mockAudioUri, mockStoryContent, mockDuration)
      ).rejects.toMatchObject({
        type: AudioProcessingErrorType.FILE_READ_ERROR,
        userMessage: expect.stringContaining('Unable to read'),
      });

      // Should NOT call Edge Function if file read fails
      expect(supabase.functions.invoke).not.toHaveBeenCalled();
    });

    test('should handle missing response data', async () => {
      (supabase.functions.invoke as jest.Mock).mockResolvedValue({
        data: null,
        error: null,
      });

      await expect(
        processAudioRecording(mockAudioUri, mockStoryContent, mockDuration)
      ).rejects.toThrow(AudioProcessingError);

      // Clear mocks for second test
      jest.clearAllMocks();
      (supabase.functions.invoke as jest.Mock).mockResolvedValue({
        data: null,
        error: null,
      });

      await expect(
        processAudioRecording(mockAudioUri, mockStoryContent, mockDuration)
      ).rejects.toMatchObject({
        type: AudioProcessingErrorType.TRANSCRIPTION_ERROR,
      });
    }, 15000); // Increase timeout for retry delays
  });

  describe('Retry Logic', () => {
    test('should implement exponential backoff for retries', async () => {
      const networkError = {
        message: 'Network request failed',
        code: 'NETWORK_ERROR',
      };

      (supabase.functions.invoke as jest.Mock).mockResolvedValue({
        data: null,
        error: networkError,
      });

      const startTime = Date.now();

      try {
        await processAudioRecording(mockAudioUri, mockStoryContent, mockDuration);
      } catch (error) {
        // Expected to fail
      }

      const endTime = Date.now();
      const totalTime = endTime - startTime;

      // Should wait: 2s + 4s = 6s minimum (between attempts 1-2 and 2-3)
      // Allow some tolerance for execution time
      expect(totalTime).toBeGreaterThanOrEqual(5000);
    }, 10000); // Increase timeout to 10s for retry delays

    test('should respect maxRetries parameter', async () => {
      const networkError = {
        message: 'Network request failed',
        code: 'NETWORK_ERROR',
      };

      (supabase.functions.invoke as jest.Mock).mockResolvedValue({
        data: null,
        error: networkError,
      });

      try {
        await processAudioRecording(mockAudioUri, mockStoryContent, mockDuration, 2);
      } catch (error) {
        // Expected to fail
      }

      // Should only try 2 times
      expect(supabase.functions.invoke).toHaveBeenCalledTimes(2);
    }, 5000); // Increase timeout for retry delays

    test('should not retry non-retryable errors', async () => {
      const apiKeyError = {
        message: 'API key not configured',
        status: 401,
      };

      (supabase.functions.invoke as jest.Mock).mockResolvedValue({
        data: null,
        error: apiKeyError,
      });

      try {
        await processAudioRecording(mockAudioUri, mockStoryContent, mockDuration);
      } catch (error) {
        // Expected to fail
      }

      // Should only try once for API key errors
      expect(supabase.functions.invoke).toHaveBeenCalledTimes(1);
    });
  });

  describe('Error Logging', () => {
    test('should log errors to system_logs table', async () => {
      const networkError = {
        message: 'Network request failed',
        code: 'NETWORK_ERROR',
      };

      const mockInsert = jest.fn().mockResolvedValue({ data: null, error: null });
      (supabase.from as jest.Mock).mockReturnValue({
        insert: mockInsert,
      });

      (supabase.functions.invoke as jest.Mock).mockResolvedValue({
        data: null,
        error: networkError,
      });

      try {
        await processAudioRecording(mockAudioUri, mockStoryContent, mockDuration);
      } catch (error) {
        // Expected to fail
      }

      // Should log error for each attempt (3 times)
      expect(mockInsert).toHaveBeenCalledTimes(3);
      expect(mockInsert).toHaveBeenCalledWith(
        expect.objectContaining({
          level: 'error',
          message: expect.stringContaining('Audio processing failed'),
          details: expect.objectContaining({
            errorType: AudioProcessingErrorType.NETWORK_ERROR,
            audioUri: mockAudioUri,
            duration: mockDuration,
            storyLength: mockStoryContent.length,
          }),
        })
      );
    }, 10000); // Increase timeout for retry delays
  });

  describe('Real AI Analysis Verification', () => {
    test('should never return simulated perfect scores', async () => {
      // Test multiple scenarios to ensure no simulation
      const testCases = [
        {
          wordAnalysis: [
            { word: 'test', status: 'correct', position: 0 },
            { word: 'word', status: 'unspoken', position: 1 },
          ],
          accuracy: 50,
          wpm: 30,
        },
        {
          wordAnalysis: [
            { word: 'hello', status: 'mispronunciation', position: 0 },
          ],
          accuracy: 0,
          wpm: 20,
        },
        {
          wordAnalysis: [
            { word: 'the', status: 'correct', position: 0 },
            { word: 'cat', status: 'correct', position: 1 },
            { word: 'sat', status: 'mispronunciation', position: 2 },
          ],
          accuracy: 66.67,
          wpm: 45,
        },
      ];

      for (const testCase of testCases) {
        (supabase.functions.invoke as jest.Mock).mockResolvedValueOnce({
          data: {
            ...testCase,
            transcribedText: 'test transcription',
          },
          error: null,
        });

        const result = await processAudioRecording(mockAudioUri, 'test', mockDuration);

        // Verify accuracy is from Edge Function, not simulated
        expect(result.accuracy).toBe(testCase.accuracy);
        expect(result.accuracy).not.toBe(99); // Never simulated perfect
      }
    });

    test('should always call Edge Function for analysis', async () => {
      const mockEdgeFunctionResponse = {
        data: {
          wordAnalysis: [{ word: 'test', status: 'correct', position: 0 }],
          accuracy: 100,
          wpm: 60,
          transcribedText: 'test',
        },
        error: null,
      };

      (supabase.functions.invoke as jest.Mock).mockResolvedValue(mockEdgeFunctionResponse);

      await processAudioRecording(mockAudioUri, 'test', mockDuration);

      // Must call Edge Function, not generate results locally
      expect(supabase.functions.invoke).toHaveBeenCalledWith(
        'analyze-speech',
        expect.any(Object)
      );
    });
  });
});
