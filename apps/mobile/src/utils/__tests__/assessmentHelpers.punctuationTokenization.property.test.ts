/**
 * Property-Based Tests for Punctuation Tokenization
 * Feature: assessment-results-phil-iri-integration, Property 11: Punctuation Tokenization
 * Validates: Requirements 3.1
 * 
 * Tests that punctuation marks are treated as separate tokens with their own status and color-coding
 */

import fc from 'fast-check';
import { WordStatus } from '../../types/assessment';

// Mock dependencies before importing the module
jest.mock('expo-file-system/legacy', () => ({
  readAsStringAsync: jest.fn(),
}));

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

// Import after mocking
import { tokenizeWithPunctuation } from '../assessmentHelpers';

describe('assessmentHelpers - Punctuation Tokenization Property Tests', () => {
  /**
   * Property 11: Punctuation Tokenization
   * For any reference text containing punctuation, the tokenization process should treat 
   * each punctuation mark as a separate token with its own status and color-coding.
   */
  describe('Property 11: Punctuation Tokenization', () => {
    it('should treat each punctuation mark as a separate token', () => {
      fc.assert(
        fc.property(
          // Generate text with words and punctuation
          fc.array(
            fc.oneof(
              fc.string({ minLength: 1, maxLength: 8 }).filter(s => /^[a-e]+$/.test(s)), // words
              fc.constantFrom('.', ',', '!', '?', ':', ';', '-', "'", '"') // punctuation
            ),
            { minLength: 1, maxLength: 20 }
          ),
          fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'),
          (textParts, status) => {
            // Join parts with spaces to create text
            const text = textParts.join(' ');
            
            // Tokenize
            const tokens = tokenizeWithPunctuation(text, status);
            
            // Count punctuation in original text
            const punctuationRegex = /[^\w\s]/g;
            const punctuationMatches = text.match(punctuationRegex) || [];
            const expectedPunctuationCount = punctuationMatches.length;
            
            // Count punctuation tokens
            const punctuationTokens = tokens.filter(t => t.type === 'punctuation');
            
            // Each punctuation mark should be a separate token
            return punctuationTokens.length === expectedPunctuationCount;
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should assign correct type to each token', () => {
      fc.assert(
        fc.property(
          fc.array(
            fc.oneof(
              fc.string({ minLength: 1, maxLength: 8 }).filter(s => /^[a-e]+$/.test(s)),
              fc.constantFrom('.', ',', '!', '?', ':', ';')
            ),
            { minLength: 1, maxLength: 20 }
          ),
          (textParts) => {
            const text = textParts.join(' ');
            const tokens = tokenizeWithPunctuation(text);
            
            // Every token should have a valid type
            return tokens.every(token => {
              if (token.type === 'word') {
                // Words should match word pattern
                return /\w+/.test(token.text);
              } else if (token.type === 'punctuation') {
                // Punctuation should match punctuation pattern
                return /[^\w\s]/.test(token.text);
              }
              return false;
            });
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should assign sequential positions to all tokens', () => {
      fc.assert(
        fc.property(
          fc.array(
            fc.oneof(
              fc.string({ minLength: 1, maxLength: 8 }).filter(s => /^[a-e]+$/.test(s)),
              fc.constantFrom('.', ',', '!', '?')
            ),
            { minLength: 1, maxLength: 20 }
          ),
          (textParts) => {
            const text = textParts.join(' ');
            const tokens = tokenizeWithPunctuation(text);
            
            // Positions should be sequential starting from 0
            return tokens.every((token, index) => token.position === index);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should assign the specified status to all tokens', () => {
      fc.assert(
        fc.property(
          fc.string({ minLength: 1, maxLength: 50 }),
          fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'),
          (text, status) => {
            const tokens = tokenizeWithPunctuation(text, status);
            
            // All tokens should have the specified status
            return tokens.every(token => token.status === status);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should preserve punctuation text exactly', () => {
      fc.assert(
        fc.property(
          fc.array(
            fc.constantFrom('.', ',', '!', '?', ':', ';', '-', "'", '"'),
            { minLength: 1, maxLength: 10 }
          ),
          (punctuationMarks) => {
            // Create text with punctuation separated by spaces
            const text = punctuationMarks.join(' ');
            const tokens = tokenizeWithPunctuation(text);
            
            // Filter to punctuation tokens
            const punctuationTokens = tokens.filter(t => t.type === 'punctuation');
            
            // Each punctuation token should match the original punctuation
            return punctuationTokens.every((token, index) => 
              token.text === punctuationMarks[index]
            );
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should handle mixed words and punctuation correctly', () => {
      fc.assert(
        fc.property(
          fc.array(
            fc.tuple(
              fc.string({ minLength: 1, maxLength: 5 }).filter(s => /^[a-c]+$/.test(s)),
              fc.constantFrom('.', ',', '!', '?')
            ),
            { minLength: 1, maxLength: 10 }
          ),
          (wordPunctuationPairs) => {
            // Create text like "word, word. word!"
            const text = wordPunctuationPairs.map(([word, punct]) => word + punct).join(' ');
            const tokens = tokenizeWithPunctuation(text);
            
            // Should have both word and punctuation tokens
            const hasWords = tokens.some(t => t.type === 'word');
            const hasPunctuation = tokens.some(t => t.type === 'punctuation');
            
            // Count expected tokens
            const expectedWordCount = wordPunctuationPairs.length;
            const expectedPunctuationCount = wordPunctuationPairs.length;
            const actualWordCount = tokens.filter(t => t.type === 'word').length;
            const actualPunctuationCount = tokens.filter(t => t.type === 'punctuation').length;
            
            return hasWords && 
                   hasPunctuation && 
                   actualWordCount === expectedWordCount &&
                   actualPunctuationCount === expectedPunctuationCount;
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should handle empty text gracefully', () => {
      const tokens = tokenizeWithPunctuation('');
      expect(tokens).toEqual([]);
    });

    it('should handle text with only whitespace', () => {
      const tokens = tokenizeWithPunctuation('   \n\t  ');
      expect(tokens).toEqual([]);
    });

    it('should not include whitespace as tokens', () => {
      fc.assert(
        fc.property(
          fc.array(
            fc.oneof(
              fc.string({ minLength: 1, maxLength: 5 }).filter(s => /^[a-c]+$/.test(s)),
              fc.constantFrom('.', ',', '!')
            ),
            { minLength: 1, maxLength: 10 }
          ),
          (textParts) => {
            // Join with various whitespace
            const text = textParts.join('  \n\t  ');
            const tokens = tokenizeWithPunctuation(text);
            
            // No token should be whitespace
            return tokens.every(token => !/^\s+$/.test(token.text));
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should handle consecutive punctuation marks', () => {
      fc.assert(
        fc.property(
          fc.array(
            fc.constantFrom('.', ',', '!', '?', ':', ';'),
            { minLength: 2, maxLength: 5 }
          ),
          (punctuationMarks) => {
            // Create text with consecutive punctuation like "...!?"
            const text = punctuationMarks.join('');
            const tokens = tokenizeWithPunctuation(text);
            
            // Each punctuation should be a separate token
            return tokens.length === punctuationMarks.length &&
                   tokens.every(t => t.type === 'punctuation');
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should maintain token order matching text order', () => {
      fc.assert(
        fc.property(
          fc.array(
            fc.oneof(
              fc.string({ minLength: 1, maxLength: 5 }).filter(s => /^[a-c]+$/.test(s)),
              fc.constantFrom('.', ',', '!')
            ),
            { minLength: 1, maxLength: 15 }
          ),
          (textParts) => {
            const text = textParts.join(' ');
            const tokens = tokenizeWithPunctuation(text);
            
            // Reconstruct text from tokens (without spaces)
            const reconstructed = tokens.map(t => t.text).join('');
            const originalWithoutSpaces = text.replace(/\s+/g, '');
            
            return reconstructed === originalWithoutSpaces;
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
