/**
 * Property-Based Tests for Real AI Analysis
 * Feature: assemblyai-integration, Property 1: Real AI Analysis
 * Validates: Requirements 1.1, 10.2
 * 
 * Property 1: Real AI Analysis
 * For any completed audio recording, the system SHALL send the audio to AssemblyAI 
 * and SHALL NOT generate simulated results.
 */

import * as fc from 'fast-check';
import { processAudioRecording } from '../assessmentHelpers';
import * as FileSystem from 'expo-file-system';
import { supabase } from '../../api/supabaseClient';

// Mock FileSystem
jest.mock('expo-file-system/legacy', () => ({
  readAsStringAsync: jest.fn(),
}));

// Mock supabase client
jest.mock('../../api/supabaseClient', () => ({
  supabase: {
    functions: {
      invoke: jest.fn(),
    },
    from: jest.fn(() => ({
      insert: jest.fn(),
    })),
  },
}));

describe('Property 1: Real AI Analysis', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should call Edge Function with audio data for any valid recording', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 1, maxLength: 100 }), // audioUri
        fc.string({ minLength: 10, maxLength: 500 }), // storyContent
        fc.integer({ min: 1, max: 300 }), // duration in seconds
        async (audioUri, storyContent, duration) => {
          // Setup mocks
          const mockAudioBase64 = 'mockBase64AudioData';
          (FileSystem.readAsStringAsync as jest.Mock).mockResolvedValue(mockAudioBase64);

          const mockResponse = {
            data: {
              wordAnalysis: [
                { word: 'test', status: 'correct', position: 0 },
              ],
              accuracy: 100,
              wpm: 60,
              transcribedText: 'test',
            },
            error: null,
          };
          (supabase.functions.invoke as jest.Mock).mockResolvedValue(mockResponse);

          // Execute
          await processAudioRecording(audioUri, storyContent, duration);

          // Verify Edge Function was called (real AI)
          expect(supabase.functions.invoke).toHaveBeenCalledWith(
            'analyze-speech',
            expect.objectContaining({
              body: expect.objectContaining({
                audio: mockAudioBase64,
                expectedText: storyContent,
                duration: duration,
              }),
            })
          );

          // Verify audio file was read
          expect(FileSystem.readAsStringAsync).toHaveBeenCalledWith(
            audioUri,
            expect.objectContaining({
              encoding: 'base64',
            })
          );
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should NOT use simulated results for any recording', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 1, maxLength: 100 }),
        fc.string({ minLength: 10, maxLength: 500 }),
        fc.integer({ min: 1, max: 300 }),
        async (audioUri, storyContent, duration) => {
          // Setup mocks
          (FileSystem.readAsStringAsync as jest.Mock).mockResolvedValue('mockBase64');

          const mockResponse = {
            data: {
              wordAnalysis: [
                { word: 'test', status: 'correct', position: 0 },
              ],
              accuracy: 85.5,
              wpm: 45,
              transcribedText: 'test',
            },
            error: null,
          };
          (supabase.functions.invoke as jest.Mock).mockResolvedValue(mockResponse);

          // Execute
          const result = await processAudioRecording(audioUri, storyContent, duration);

          // Verify result comes from Edge Function, not simulation
          // Simulated results would always be near-perfect (99%+)
          // Real AI results vary based on actual audio
          expect(result.accuracy).toBe(mockResponse.data.accuracy);
          expect(result.wordsPerMinute).toBe(mockResponse.data.wpm);

          // Verify Edge Function was called (proves no simulation)
          expect(supabase.functions.invoke).toHaveBeenCalled();
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should send actual audio data to Edge Function for any recording', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 1, maxLength: 100 }),
        fc.string({ minLength: 10, maxLength: 500 }),
        fc.integer({ min: 1, max: 300 }),
        async (audioUri, storyContent, duration) => {
          // Setup mocks with unique audio data
          const uniqueAudioData = `audio_${Math.random()}`;
          (FileSystem.readAsStringAsync as jest.Mock).mockResolvedValue(uniqueAudioData);

          const mockResponse = {
            data: {
              wordAnalysis: [],
              accuracy: 75,
              wpm: 50,
              transcribedText: '',
            },
            error: null,
          };
          (supabase.functions.invoke as jest.Mock).mockResolvedValue(mockResponse);

          // Execute
          await processAudioRecording(audioUri, storyContent, duration);

          // Verify the actual audio data was sent
          expect(supabase.functions.invoke).toHaveBeenCalledWith(
            'analyze-speech',
            expect.objectContaining({
              body: expect.objectContaining({
                audio: uniqueAudioData,
              }),
            })
          );
        }
      ),
      { numRuns: 100 }
    );
  });
});
