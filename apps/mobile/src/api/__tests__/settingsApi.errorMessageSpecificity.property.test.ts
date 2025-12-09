/**
 * Property-Based Test for Error Message Specificity
 * **Feature: profile-picture-upload-fix, Property 4: Error Message Specificity**
 * *For any* upload failure, the system SHALL display specific error messages and SHALL NOT display generic "Property blob doesn't exist" messages.
 * **Validates: Requirements 3.4, 3.5**
 */

import * as fc from 'fast-check';
import { 
  analyzeProfilePictureError, 
  ProfilePictureErrorAnalysis 
} from '../settingsApi';

describe('Profile Picture Error Message Specificity Property Tests', () => {
  /**
   * **Feature: profile-picture-upload-fix, Property 4: Error Message Specificity**
   * *For any* upload failure, the system SHALL display specific error messages and SHALL NOT display generic "Property blob doesn't exist" messages.
   * **Validates: Requirements 3.4, 3.5**
   */
  it('should always provide specific error messages and never display generic blob errors', async () => {
    await fc.assert(
      fc.property(
        // Generate various error scenarios that could occur during profile picture upload
        fc.oneof(
          // Network-related errors (excluding offline-specific errors)
          fc.record({
            type: fc.constant('network'),
            message: fc.oneof(
              fc.constant('Network request failed'),
              fc.constant('fetch failed'),
              fc.constant('Connection timeout'),
              fc.constant('ECONNREFUSED'),
              fc.constant('ETIMEDOUT'),
              fc.constant('Request timed out')
            )
          }),
          
          // Validation errors (using actual error messages from implementation)
          fc.record({
            type: fc.constant('validation'),
            message: fc.oneof(
              fc.constant('Invalid file type: text/plain. Only image files (JPEG, PNG, GIF, WebP) are allowed.'),
              fc.constant('File size exceeds maximum limit of 5MB. Current size: 8.50MB.'),
              fc.constant('Image resolution too low. Please select a higher quality image.'),
              fc.constant('Invalid image asset: missing URI.'),
              fc.constant('Could not read image file. Please try selecting a different image.')
            )
          }),
          
          // Permission errors
          fc.record({
            type: fc.constant('permission'),
            message: fc.oneof(
              fc.constant('Permission denied to access photos'),
              fc.constant('Access denied'),
              fc.constant('Not authorized to access media library'),
              fc.constant('Insufficient permissions'),
              fc.constant('Media library permission required')
            )
          }),
          
          // Blob-related errors (the main issue being fixed)
          fc.record({
            type: fc.constant('blob'),
            message: fc.oneof(
              fc.constant('Property blob doesn\'t exist'),
              fc.constant('blob is not defined'),
              fc.constant('Cannot read property \'blob\' of undefined'),
              fc.constant('response.blob is not a function'),
              fc.constant('Blob API not supported'),
              fc.constant('Blob constructor is not available')
            )
          }),
          
          // Storage errors
          fc.record({
            type: fc.constant('storage'),
            message: fc.oneof(
              fc.constant('Storage quota exceeded'),
              fc.constant('Upload failed: bucket not found'),
              fc.constant('File already exists'),
              fc.constant('Invalid file path'),
              fc.constant('Storage service unavailable')
            )
          }),
          
          // Offline errors
          fc.record({
            type: fc.constant('offline'),
            message: fc.oneof(
              fc.constant('Cannot upload profile picture while offline'),
              fc.constant('Device is offline'),
              fc.constant('No internet connection'),
              fc.constant('No internet connection available'),
              fc.constant('Cannot retry upload while offline')
            )
          }),
          
          // Generic/unknown errors
          fc.record({
            type: fc.constant('generic'),
            message: fc.oneof(
              fc.constant('Something went wrong'),
              fc.constant('Unexpected error occurred'),
              fc.constant('Internal server error'),
              fc.constant('Unknown error'),
              fc.constant('Operation failed')
            )
          })
        ),
        (errorScenario) => {
          // Create error object from the generated scenario
          const error = new Error(errorScenario.message);
          
          // Analyze the error using the system's error analysis function
          const analysis: ProfilePictureErrorAnalysis = analyzeProfilePictureError(error);
          
          // Property 1: Error analysis must always return a valid structure
          expect(analysis).toBeDefined();
          expect(analysis.userMessage).toBeDefined();
          expect(typeof analysis.userMessage).toBe('string');
          expect(analysis.userMessage.length).toBeGreaterThan(0);
          
          // Property 2: User message must never contain generic blob error terms
          const genericBlobTerms = [
            'property blob doesn\'t exist',
            'blob is not defined',
            'cannot read property \'blob\'',
            'response.blob is not a function',
            'blob api not supported',
            'blob constructor'
          ];
          
          genericBlobTerms.forEach(term => {
            expect(analysis.userMessage.toLowerCase()).not.toContain(term.toLowerCase());
          });
          
          // Property 3: User message must be specific and actionable based on error type
          switch (errorScenario.type) {
            case 'network':
              // Network errors should mention network/connection issues and suggest checking connection
              expect(
                analysis.userMessage.toLowerCase().includes('network') ||
                analysis.userMessage.toLowerCase().includes('connection') ||
                analysis.userMessage.toLowerCase().includes('internet')
              ).toBe(true);
              expect(analysis.isNetworkError).toBe(true);
              break;
              
            case 'validation':
              // Validation errors should preserve the specific validation message
              expect(analysis.isValidationError).toBe(true);
              // For validation errors, the user message should be the original message (specific)
              expect(analysis.userMessage).toBe(errorScenario.message);
              break;
              
            case 'permission':
              // Permission errors should mention permissions and suggest settings
              expect(
                analysis.userMessage.toLowerCase().includes('permission') ||
                analysis.userMessage.toLowerCase().includes('access') ||
                analysis.userMessage.toLowerCase().includes('settings')
              ).toBe(true);
              expect(analysis.isPermissionError).toBe(true);
              break;
              
            case 'blob':
              // Blob errors should be converted to user-friendly technical messages
              expect(analysis.isBlobError).toBe(true);
              expect(
                analysis.userMessage.toLowerCase().includes('technical') ||
                analysis.userMessage.toLowerCase().includes('compatibility')
              ).toBe(true);
              // Must NOT contain the original blob error message
              expect(analysis.userMessage.toLowerCase()).not.toContain('blob');
              break;
              
            case 'storage':
              // Storage errors should mention storage issues
              expect(analysis.isStorageError).toBe(true);
              expect(analysis.userMessage.toLowerCase().includes('storage')).toBe(true);
              break;
              
            case 'offline':
              // Offline errors should mention offline status and connectivity
              expect(analysis.isOfflineError).toBe(true);
              expect(
                analysis.userMessage.toLowerCase().includes('offline') ||
                analysis.userMessage.toLowerCase().includes('internet') ||
                analysis.userMessage.toLowerCase().includes('connection')
              ).toBe(true);
              break;
              
            case 'generic':
              // Generic errors should have helpful fallback messages
              expect(
                analysis.userMessage.toLowerCase().includes('unexpected') ||
                analysis.userMessage.toLowerCase().includes('try again') ||
                analysis.userMessage.toLowerCase().includes('contact support')
              ).toBe(true);
              break;
          }
          
          // Property 4: Error analysis must provide appropriate retry guidance
          if (errorScenario.type === 'validation' || errorScenario.type === 'offline') {
            // Validation and offline errors should not be retryable
            expect(analysis.isRetryable).toBe(false);
          } else if (errorScenario.type === 'network' || errorScenario.type === 'blob' || errorScenario.type === 'storage') {
            // Network, blob, and storage errors should be retryable
            expect(analysis.isRetryable).toBe(true);
          }
          
          // Property 5: Error analysis must provide appropriate suggested actions
          expect(['retry', 'check_permissions', 'check_file', 'contact_support', 'none']).toContain(analysis.suggestedAction);
          
          // Property 6: User message must be professional and helpful
          // Should not contain technical jargon that users won't understand
          const technicalJargon = [
            'undefined',
            'null',
            'exception',
            'stack trace',
            'econnrefused',
            'etimedout'
          ];
          
          // Allow some technical terms in validation messages as they can be helpful
          if (errorScenario.type !== 'validation') {
            technicalJargon.forEach(jargon => {
              expect(analysis.userMessage.toLowerCase()).not.toContain(jargon);
            });
          }
          
          // Property 7: User message must end with appropriate punctuation and be complete
          expect(analysis.userMessage.trim().length).toBeGreaterThan(10); // Reasonable minimum length
          expect(analysis.userMessage.trim()).toMatch(/[.!]$/); // Should end with proper punctuation
          
          // Property 8: Original error must be preserved for debugging
          expect(analysis.originalError).toBe(error);
          expect(analysis.originalError.message).toBe(errorScenario.message);
        }
      ),
      { numRuns: 100 } // Run 100 iterations as specified in design document
    );
  }, 30000); // Increase timeout for property-based testing

  /**
   * Additional property test for edge cases and error message consistency
   */
  it('should handle edge cases and maintain message consistency', async () => {
    await fc.assert(
      fc.property(
        // Generate edge case scenarios
        fc.oneof(
          // Empty or whitespace messages
          fc.record({
            message: fc.oneof(
              fc.constant(''),
              fc.constant('   '),
              fc.constant('\n\t'),
              fc.constant('null'),
              fc.constant('undefined')
            )
          }),
          
          // Very long error messages
          fc.record({
            message: fc.string({ minLength: 500, maxLength: 1000 })
          }),
          
          // Messages with special characters
          fc.record({
            message: fc.oneof(
              fc.constant('Error: <script>alert("xss")</script>'),
              fc.constant('Error with "quotes" and \'apostrophes\''),
              fc.constant('Error with émojis 🚫 and ñ special chars'),
              fc.constant('Error\nwith\nnewlines\nand\ttabs')
            )
          }),
          
          // Case variations of blob errors
          fc.record({
            message: fc.oneof(
              fc.constant('PROPERTY BLOB DOESN\'T EXIST'),
              fc.constant('Property Blob Doesn\'t Exist'),
              fc.constant('property BLOB doesn\'t EXIST'),
              fc.constant('Property blob doesn\'t exist.')
            )
          })
        ),
        (edgeCase) => {
          const error = new Error(edgeCase.message);
          const analysis = analyzeProfilePictureError(error);
          
          // Property: Even with edge cases, analysis must be valid and safe
          expect(analysis).toBeDefined();
          expect(analysis.userMessage).toBeDefined();
          expect(typeof analysis.userMessage).toBe('string');
          expect(analysis.userMessage.length).toBeGreaterThan(0);
          
          // Property: User message must never contain blob-related terms regardless of case
          const blobTermsVariations = [
            'blob doesn\'t exist',
            'blob is not defined',
            'property blob',
            'blob api',
            'blob constructor'
          ];
          
          blobTermsVariations.forEach(term => {
            expect(analysis.userMessage.toLowerCase()).not.toContain(term.toLowerCase());
          });
          
          // Property: User message must be safe (no script injection)
          expect(analysis.userMessage).not.toContain('<script>');
          expect(analysis.userMessage).not.toContain('</script>');
          
          // Property: User message must be reasonable length (not too long)
          expect(analysis.userMessage.length).toBeLessThan(300);
          
          // Property: Analysis structure must be consistent
          expect(typeof analysis.isNetworkError).toBe('boolean');
          expect(typeof analysis.isValidationError).toBe('boolean');
          expect(typeof analysis.isPermissionError).toBe('boolean');
          expect(typeof analysis.isBlobError).toBe('boolean');
          expect(typeof analysis.isStorageError).toBe('boolean');
          expect(typeof analysis.isRetryable).toBe('boolean');
        }
      ),
      { numRuns: 50 } // Fewer runs for edge cases as they're more specific
    );
  }, 20000);
});