/**
 * Property Test: Cleanup Consistency
 * Feature: profile-picture-upload-fix, Property 8: Cleanup Consistency
 * Validates: Requirements 7.1, 7.2
 */

import * as fc from 'fast-check';
import { 
  cleanupUploadedFile, 
  cleanupOnProfileUpdateFailure, 
  cleanupOnUploadFailure,
  cleanupMultipleFiles,
  CleanupResult,
  CleanupOptions
} from '../settingsApi';
import { supabase } from '../supabaseClient';

// Mock the dependencies
jest.mock('../supabaseClient', () => ({
  supabase: {
    storage: {
      from: jest.fn(),
    },
  },
}));

describe('Property 8: Cleanup Consistency', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'log').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  /**
   * Property: For any failed upload that successfully uploaded a file to storage, 
   * the system SHALL remove the orphaned file from Supabase Storage
   */
  it('should consistently clean up files after upload failures', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0), // userId
        fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0), // filePath
        fc.oneof(
          fc.constant('Network timeout'),
          fc.constant('Upload failed: Server error'),
          fc.constant('Failed to retrieve public URL'),
          fc.constant('Failed to update profile: Database error')
        ), // Various upload failure reasons
        async (userId, filePath, errorMessage) => {
          // Mock successful cleanup
          const mockRemove = jest.fn().mockResolvedValue({ error: null });
          const mockStorageFrom = jest.fn().mockReturnValue({
            remove: mockRemove,
          });
          (supabase.storage as any).from = mockStorageFrom;

          const uploadError = new Error(errorMessage);
          
          // Test cleanup on upload failure
          const result = await cleanupOnUploadFailure(
            filePath,
            userId,
            uploadError,
            { enableLogging: false }
          );

          // Should successfully clean up the file
          expect(result.success).toBe(true);
          expect(result.filePath).toBe(filePath);
          expect(result.error).toBeUndefined();
          
          // Should call Supabase storage remove with correct parameters
          expect(mockStorageFrom).toHaveBeenCalledWith('profile-pictures');
          expect(mockRemove).toHaveBeenCalledWith([filePath]);
        }
      ),
      { numRuns: 10 }
    );
  });

  /**
   * Property: For any profile update failure after successful file upload,
   * the system SHALL remove the uploaded file from Supabase Storage
   */
  it('should consistently clean up files after profile update failures', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0), // userId
        fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0), // filePath
        fc.oneof(
          fc.constant('Failed to update profile: Database connection lost'),
          fc.constant('Failed to update profile: Permission denied'),
          fc.constant('Failed to update profile: Invalid user ID'),
          fc.constant('Failed to update profile: Constraint violation')
        ), // Various profile update failure reasons
        async (userId, filePath, errorMessage) => {
          // Mock successful cleanup
          const mockRemove = jest.fn().mockResolvedValue({ error: null });
          const mockStorageFrom = jest.fn().mockReturnValue({
            remove: mockRemove,
          });
          (supabase.storage as any).from = mockStorageFrom;

          const updateError = new Error(errorMessage);
          
          // Test cleanup on profile update failure
          const result = await cleanupOnProfileUpdateFailure(
            filePath,
            userId,
            updateError,
            { enableLogging: false }
          );

          // Should successfully clean up the file
          expect(result.success).toBe(true);
          expect(result.filePath).toBe(filePath);
          expect(result.error).toBeUndefined();
          
          // Should call Supabase storage remove with correct parameters
          expect(mockStorageFrom).toHaveBeenCalledWith('profile-pictures');
          expect(mockRemove).toHaveBeenCalledWith([filePath]);
        }
      ),
      { numRuns: 10 }
    );
  });

  /**
   * Property: For any cleanup operation, if Supabase Storage removal fails,
   * the system SHALL retry up to the configured maximum attempts
   */
  it('should retry cleanup operations when Supabase Storage removal fails', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0), // filePath
        fc.integer({ min: 1, max: 2 }), // failures before success
        fc.integer({ min: 3, max: 5 }), // maxRetries (must be > failuresBeforeSuccess)
        async (filePath, failuresBeforeSuccess, maxRetries) => {
          // Ensure maxRetries is greater than failuresBeforeSuccess
          const actualMaxRetries = Math.max(maxRetries, failuresBeforeSuccess + 1);
          
          let removeAttemptCount = 0;
          
          const mockRemove = jest.fn().mockImplementation(() => {
            removeAttemptCount++;
            
            if (removeAttemptCount <= failuresBeforeSuccess) {
              return Promise.resolve({ 
                error: { message: 'Storage service temporarily unavailable' } 
              });
            }
            
            return Promise.resolve({ error: null });
          });

          const mockStorageFrom = jest.fn().mockReturnValue({
            remove: mockRemove,
          });
          (supabase.storage as any).from = mockStorageFrom;

          const options: CleanupOptions = {
            maxRetries: actualMaxRetries,
            retryDelayMs: 10, // Short delay for testing
            enableLogging: false
          };

          const result = await cleanupUploadedFile(filePath, options);

          // Should eventually succeed after retries
          expect(result.success).toBe(true);
          expect(result.filePath).toBe(filePath);
          expect(result.error).toBeUndefined();
          
          // Should have attempted failuresBeforeSuccess + 1 times
          expect(removeAttemptCount).toBe(failuresBeforeSuccess + 1);
          expect(removeAttemptCount).toBeLessThanOrEqual(actualMaxRetries);
        }
      ),
      { numRuns: 8 }
    );
  });

  /**
   * Property: For any cleanup operation that fails after maximum retries,
   * the system SHALL return failure status but NOT throw exceptions
   */
  it('should handle cleanup failures gracefully without throwing exceptions', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 1, max: 100 }).filter(s => s.trim().length > 0), // filePath
        fc.integer({ min: 1, max: 3 }), // maxRetries
        fc.oneof(
          fc.constant('Storage service unavailable'),
          fc.constant('File not found'),
          fc.constant('Permission denied'),
          fc.constant('Network timeout')
        ), // Various storage error messages
        async (filePath, maxRetries, errorMessage) => {
          // Mock consistent failure
          const mockRemove = jest.fn().mockResolvedValue({ 
            error: { message: errorMessage } 
          });

          const mockStorageFrom = jest.fn().mockReturnValue({
            remove: mockRemove,
          });
          (supabase.storage as any).from = mockStorageFrom;

          const options: CleanupOptions = {
            maxRetries,
            retryDelayMs: 10, // Short delay for testing
            enableLogging: false
          };

          // This should NOT throw an exception
          const result = await cleanupUploadedFile(filePath, options);

          // Should fail gracefully
          expect(result.success).toBe(false);
          expect(result.filePath).toBe(filePath);
          expect(result.error).toBeInstanceOf(Error);
          expect(result.error?.message).toContain(errorMessage);
          
          // Should have attempted exactly maxRetries times
          expect(mockRemove).toHaveBeenCalledTimes(maxRetries);
        }
      ),
      { numRuns: 8 }
    );
  });

  /**
   * Property: For any batch cleanup operation with multiple files,
   * each file cleanup result SHALL be independent of others
   */
  it('should handle batch cleanup with independent results per file', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(
          fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
          { minLength: 2, maxLength: 5 }
        ), // Array of file paths
        fc.array(fc.boolean(), { minLength: 2, maxLength: 5 }), // Success/failure for each file
        async (filePaths, successFlags) => {
          // Ensure arrays have same length
          const normalizedSuccessFlags = successFlags.slice(0, filePaths.length);
          while (normalizedSuccessFlags.length < filePaths.length) {
            normalizedSuccessFlags.push(true);
          }

          let removeCallCount = 0;
          const mockRemove = jest.fn().mockImplementation(() => {
            const shouldSucceed = normalizedSuccessFlags[removeCallCount];
            removeCallCount++;
            
            if (shouldSucceed) {
              return Promise.resolve({ error: null });
            } else {
              return Promise.resolve({ 
                error: { message: 'File cleanup failed' } 
              });
            }
          });

          const mockStorageFrom = jest.fn().mockReturnValue({
            remove: mockRemove,
          });
          (supabase.storage as any).from = mockStorageFrom;

          const results = await cleanupMultipleFiles(filePaths, {
            enableLogging: false,
            maxRetries: 1 // Single attempt for predictable testing
          });

          // Should return result for each file
          expect(results).toHaveLength(filePaths.length);
          
          // Each result should match expected success/failure
          results.forEach((result, index) => {
            expect(result.filePath).toBe(filePaths[index]);
            expect(result.success).toBe(normalizedSuccessFlags[index]);
            
            if (normalizedSuccessFlags[index]) {
              expect(result.error).toBeUndefined();
            } else {
              expect(result.error).toBeInstanceOf(Error);
            }
          });
          
          // Should have called remove for each file
          expect(mockRemove).toHaveBeenCalledTimes(filePaths.length);
        }
      ),
      { numRuns: 6 }
    );
  });

  /**
   * Property: For any cleanup operation with logging enabled,
   * the system SHALL log cleanup actions without affecting the cleanup result
   */
  it('should log cleanup operations consistently without affecting results', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0), // filePath
        fc.boolean(), // enableLogging
        fc.boolean(), // cleanup success
        async (filePath, enableLogging, shouldSucceed) => {
          const mockRemove = jest.fn().mockResolvedValue(
            shouldSucceed 
              ? { error: null }
              : { error: { message: 'Cleanup failed' } }
          );

          const mockStorageFrom = jest.fn().mockReturnValue({
            remove: mockRemove,
          });
          (supabase.storage as any).from = mockStorageFrom;

          // Spy on console methods to verify logging behavior
          const consoleSpy = jest.spyOn(console, 'log');
          const consoleErrorSpy = jest.spyOn(console, 'error');

          const result = await cleanupUploadedFile(filePath, {
            enableLogging,
            maxRetries: 1
          });

          // Cleanup result should match expected outcome regardless of logging
          expect(result.success).toBe(shouldSucceed);
          expect(result.filePath).toBe(filePath);
          
          if (shouldSucceed) {
            expect(result.error).toBeUndefined();
          } else {
            expect(result.error).toBeInstanceOf(Error);
          }

          // Logging behavior should match enableLogging setting
          if (enableLogging) {
            if (shouldSucceed) {
              expect(consoleSpy).toHaveBeenCalledWith(
                expect.stringContaining('[Cleanup] Successfully cleaned up file')
              );
            } else {
              // Check for any of the possible error log messages
              const errorCalls = consoleErrorSpy.mock.calls.flat();
              const hasCleanupErrorLog = errorCalls.some(call => 
                typeof call === 'string' && call.includes('[Cleanup] Failed to cleanup file')
              );
              expect(hasCleanupErrorLog).toBe(true);
            }
          }
          
          // Should always call Supabase remove regardless of logging
          expect(mockRemove).toHaveBeenCalledWith([filePath]);
        }
      ),
      { numRuns: 8 }
    );
  });

  /**
   * Property: For any invalid file path input to cleanup operations,
   * the system SHALL handle the error gracefully and return appropriate failure result
   */
  it('should handle invalid file paths gracefully in cleanup operations', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.oneof(
          fc.constant(''), // empty string
          fc.constant('   '), // whitespace only
          fc.constant(null as any), // null
          fc.constant(undefined as any) // undefined
        ), // Invalid file path inputs
        async (invalidFilePath) => {
          // Mock storage (shouldn't be called for invalid inputs)
          const mockRemove = jest.fn();
          const mockStorageFrom = jest.fn().mockReturnValue({
            remove: mockRemove,
          });
          (supabase.storage as any).from = mockStorageFrom;

          const result = await cleanupUploadedFile(invalidFilePath, {
            enableLogging: false
          });

          // Should fail gracefully with appropriate error
          expect(result.success).toBe(false);
          expect(result.error).toBeInstanceOf(Error);
          expect(result.error?.message).toContain('Invalid file path');
          
          // Should NOT attempt to call Supabase storage for invalid input
          expect(mockRemove).not.toHaveBeenCalled();
        }
      ),
      { numRuns: 4 }
    );
  });
});