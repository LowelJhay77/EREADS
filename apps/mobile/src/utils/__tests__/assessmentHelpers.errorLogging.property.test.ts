/**
 * Property-Based Tests for Error Logging
 * Feature: assemblyai-integration, Property 14: Error Logging
 * Validates: Requirements 8.1, 8.2, 8.4
 * 
 * Property 14: Error Logging
 * For any API call failure, the system SHALL log the error with full details 
 * to the system_logs table.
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
      insert: jest.fn().mockResolvedValue({ error: null }),
    })),
  },
}));

describe('Property 14: Error Logging', () => {
  let mockInsert: jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
    mockInsert = jest.fn().mockResolvedValue({ error: null });
    (supabase.from as jest.Mock).mockReturnValue({
      insert: mockInsert,
    });
  });

  it('should log all API call failures to system_logs', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 1, maxLength: 100 }), // audioUri
        fc.string({ minLength: 10, maxLength: 500 }), // storyContent
        fc.integer({ min: 1, max: 300 }), // duration
        fc.oneof(
          fc.constant('Network request failed'),
          fc.constant('Request timeout'),
          fc.constant('ASSEMBLYAI_API_KEY not configured'),
          fc.constant('Transcription failed')
        ), // error message
        async (audioUri, storyContent, duration, errorMessage) => {
          // Clear mocks for this iteration
          jest.clearAllMocks();
          mockInsert = jest.fn().mockResolvedValue({ error: null });
          (supabase.from as jest.Mock).mockReturnValue({
            insert: mockInsert,
          });
          
          // Setup: File read succeeds, but Edge Function fails
          (FileSystem.readAsStringAsync as jest.Mock).mockResolvedValue('mockBase64');
          
          const apiError = {
            data: null,
            error: { message: errorMessage },
          };
          (supabase.functions.invoke as jest.Mock).mockResolvedValue(apiError);

          // Execute and expect failure
          try {
            await processAudioRecording(audioUri, storyContent, duration, 1);
          } catch (error) {
            // Expected to fail
          }

          // Verify error was logged to system_logs
          expect(supabase.from).toHaveBeenCalledWith('system_logs');
          expect(mockInsert).toHaveBeenCalled();
          
          // Verify log contains error details
          const logCall = mockInsert.mock.calls[0][0];
          expect(logCall).toHaveProperty('level', 'error');
          expect(logCall).toHaveProperty('message');
          expect(logCall).toHaveProperty('details');
          expect(logCall.details).toHaveProperty('errorType');
          expect(logCall.details).toHaveProperty('errorMessage');
          expect(logCall.details).toHaveProperty('audioUri', audioUri);
          expect(logCall.details).toHaveProperty('duration', duration);
          expect(logCall.details).toHaveProperty('storyLength', storyContent.length);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should log transcription failures with full context', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 1, maxLength: 100 }),
        fc.string({ minLength: 10, maxLength: 500 }),
        fc.integer({ min: 1, max: 300 }),
        async (audioUri, storyContent, duration) => {
          // Clear mocks for this iteration
          jest.clearAllMocks();
          mockInsert = jest.fn().mockResolvedValue({ error: null });
          (supabase.from as jest.Mock).mockReturnValue({
            insert: mockInsert,
          });
          
          (FileSystem.readAsStringAsync as jest.Mock).mockResolvedValue('mockBase64');
          
          const transcriptionError = {
            data: null,
            error: { message: 'Transcription processing failed' },
          };
          (supabase.functions.invoke as jest.Mock).mockResolvedValue(transcriptionError);

          // Execute
          try {
            await processAudioRecording(audioUri, storyContent, duration, 1);
          } catch (error) {
            // Expected
          }

          // Verify error logging includes transcription context
          expect(mockInsert).toHaveBeenCalled();
          const logCall = mockInsert.mock.calls[0][0];
          expect(logCall.details.errorMessage).toContain('Transcription');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should log errors even when logging itself fails', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 1, maxLength: 100 }),
        fc.string({ minLength: 10, maxLength: 500 }),
        fc.integer({ min: 1, max: 300 }),
        async (audioUri, storyContent, duration) => {
          // Clear mocks for this iteration
          jest.clearAllMocks();
          
          // Setup: Logging fails
          const mockFailingInsert = jest.fn().mockRejectedValue(new Error('DB error'));
          (supabase.from as jest.Mock).mockReturnValue({
            insert: mockFailingInsert,
          });
          
          (FileSystem.readAsStringAsync as jest.Mock).mockResolvedValue('mockBase64');
          
          const apiError = {
            data: null,
            error: { message: 'API error' },
          };
          (supabase.functions.invoke as jest.Mock).mockResolvedValue(apiError);

          // Execute - should not throw even if logging fails
          try {
            await processAudioRecording(audioUri, storyContent, duration, 1);
          } catch (error) {
            // The original error should still be thrown
            expect(error).toBeDefined();
          }

          // Verify logging was attempted
          expect(supabase.from).toHaveBeenCalledWith('system_logs');
          expect(mockFailingInsert).toHaveBeenCalled();
        }
      ),
      { numRuns: 100 }
    );
  });
});
