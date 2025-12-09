/**
 * Unit Tests for Punctuation Handling Integration
 * Validates: Requirements 3.1, 3.2, 3.3, 3.4
 * 
 * Tests the complete punctuation handling flow:
 * - Tokenization with various punctuation marks
 * - Color mapping for punctuation tokens
 * - Punctuation appearing in word details array
 */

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
import { WordStatus } from '../../types/assessment';

describe('assessmentHelpers - Punctuation Handling Integration Unit Tests', () => {
  describe('tokenizeWithPunctuation - Various Punctuation Marks', () => {
    it('should handle periods correctly', () => {
      const text = 'Hello. World.';
      const tokens = tokenizeWithPunctuation(text);
      
      const periodTokens = tokens.filter(t => t.text === '.');
      expect(periodTokens.length).toBe(2);
      expect(periodTokens.every(t => t.type === 'punctuation')).toBe(true);
    });

    it('should handle commas correctly', () => {
      const text = 'One, two, three';
      const tokens = tokenizeWithPunctuation(text);
      
      const commaTokens = tokens.filter(t => t.text === ',');
      expect(commaTokens.length).toBe(2);
      expect(commaTokens.every(t => t.type === 'punctuation')).toBe(true);
    });

    it('should handle exclamation marks correctly', () => {
      const text = 'Hello! Wow!';
      const tokens = tokenizeWithPunctuation(text);
      
      const exclamationTokens = tokens.filter(t => t.text === '!');
      expect(exclamationTokens.length).toBe(2);
      expect(exclamationTokens.every(t => t.type === 'punctuation')).toBe(true);
    });

    it('should handle question marks correctly', () => {
      const text = 'What? Why?';
      const tokens = tokenizeWithPunctuation(text);
      
      const questionTokens = tokens.filter(t => t.text === '?');
      expect(questionTokens.length).toBe(2);
      expect(questionTokens.every(t => t.type === 'punctuation')).toBe(true);
    });

    it('should handle colons correctly', () => {
      const text = 'Note: Important';
      const tokens = tokenizeWithPunctuation(text);
      
      const colonTokens = tokens.filter(t => t.text === ':');
      expect(colonTokens.length).toBe(1);
      expect(colonTokens[0].type).toBe('punctuation');
    });

    it('should handle semicolons correctly', () => {
      const text = 'First; second';
      const tokens = tokenizeWithPunctuation(text);
      
      const semicolonTokens = tokens.filter(t => t.text === ';');
      expect(semicolonTokens.length).toBe(1);
      expect(semicolonTokens[0].type).toBe('punctuation');
    });

    it('should handle hyphens correctly', () => {
      const text = 'well-known fact';
      const tokens = tokenizeWithPunctuation(text);
      
      const hyphenTokens = tokens.filter(t => t.text === '-');
      expect(hyphenTokens.length).toBe(1);
      expect(hyphenTokens[0].type).toBe('punctuation');
    });

    it('should handle apostrophes correctly', () => {
      const text = "It's great";
      const tokens = tokenizeWithPunctuation(text);
      
      const apostropheTokens = tokens.filter(t => t.text === "'");
      expect(apostropheTokens.length).toBeGreaterThan(0);
      expect(apostropheTokens.every(t => t.type === 'punctuation')).toBe(true);
    });

    it('should handle quotation marks correctly', () => {
      const text = '"Hello" said Tom';
      const tokens = tokenizeWithPunctuation(text);
      
      const quoteTokens = tokens.filter(t => t.text === '"');
      expect(quoteTokens.length).toBe(2);
      expect(quoteTokens.every(t => t.type === 'punctuation')).toBe(true);
    });

    it('should handle parentheses correctly', () => {
      const text = 'Hello (world)';
      const tokens = tokenizeWithPunctuation(text);
      
      const openParenTokens = tokens.filter(t => t.text === '(');
      const closeParenTokens = tokens.filter(t => t.text === ')');
      
      expect(openParenTokens.length).toBe(1);
      expect(closeParenTokens.length).toBe(1);
      expect(openParenTokens[0].type).toBe('punctuation');
      expect(closeParenTokens[0].type).toBe('punctuation');
    });

    it('should handle ellipsis correctly', () => {
      const text = 'Wait...';
      const tokens = tokenizeWithPunctuation(text);
      
      const periodTokens = tokens.filter(t => t.text === '.');
      expect(periodTokens.length).toBe(3);
      expect(periodTokens.every(t => t.type === 'punctuation')).toBe(true);
    });

    it('should handle mixed punctuation in a sentence', () => {
      const text = 'Hello! How are you? I am fine, thanks.';
      const tokens = tokenizeWithPunctuation(text);
      
      const punctuationTokens = tokens.filter(t => t.type === 'punctuation');
      expect(punctuationTokens.length).toBe(4);
      
      const punctuationTexts = punctuationTokens.map(t => t.text);
      expect(punctuationTexts).toContain('!');
      expect(punctuationTexts).toContain('?');
      expect(punctuationTexts).toContain(',');
      expect(punctuationTexts).toContain('.');
    });

    it('should handle complex punctuation combinations', () => {
      const text = 'Really?! Yes: "absolutely" (100%).';
      const tokens = tokenizeWithPunctuation(text);
      
      const punctuationTokens = tokens.filter(t => t.type === 'punctuation');
      expect(punctuationTokens.length).toBeGreaterThan(5);
      
      const punctuationTexts = punctuationTokens.map(t => t.text);
      expect(punctuationTexts).toContain('?');
      expect(punctuationTexts).toContain('!');
      expect(punctuationTexts).toContain(':');
      expect(punctuationTexts).toContain('"');
      expect(punctuationTexts).toContain('(');
      expect(punctuationTexts).toContain(')');
      expect(punctuationTexts).toContain('.');
    });
  });

  describe('Color Mapping for Punctuation Tokens', () => {
    /**
     * Helper function to simulate getWordColor from AssessmentResultsScreen
     * This matches the actual implementation in the screen component
     */
    const getWordColor = (status: WordStatus): string => {
      switch (status) {
        case 'correct':
          return '#4CAF50'; // Green
        case 'unspoken':
          return '#2196F3'; // Blue
        case 'mispronunciation':
          return '#F44336'; // Red
        default:
          return '#999'; // Gray fallback
      }
    };

    it('should map correct status to green for punctuation tokens', () => {
      const text = 'Hello, world!';
      const tokens = tokenizeWithPunctuation(text, 'correct');
      
      const punctuationTokens = tokens.filter(t => t.type === 'punctuation');
      
      punctuationTokens.forEach(token => {
        expect(token.status).toBe('correct');
        expect(getWordColor(token.status)).toBe('#4CAF50');
      });
    });

    it('should map unspoken status to blue for punctuation tokens', () => {
      const text = 'Hello, world!';
      const tokens = tokenizeWithPunctuation(text, 'unspoken');
      
      const punctuationTokens = tokens.filter(t => t.type === 'punctuation');
      
      punctuationTokens.forEach(token => {
        expect(token.status).toBe('unspoken');
        expect(getWordColor(token.status)).toBe('#2196F3');
      });
    });

    it('should map mispronunciation status to red for punctuation tokens', () => {
      const text = 'Hello, world!';
      const tokens = tokenizeWithPunctuation(text, 'mispronunciation');
      
      const punctuationTokens = tokens.filter(t => t.type === 'punctuation');
      
      punctuationTokens.forEach(token => {
        expect(token.status).toBe('mispronunciation');
        expect(getWordColor(token.status)).toBe('#F44336');
      });
    });

    it('should apply correct colors to mixed word and punctuation tokens', () => {
      const text = 'Hello, world!';
      const tokens = tokenizeWithPunctuation(text, 'correct');
      
      tokens.forEach(token => {
        const color = getWordColor(token.status);
        expect(color).toBe('#4CAF50'); // All should be green with 'correct' status
      });
    });

    it('should handle different statuses for different punctuation marks', () => {
      const punctuationMarks = ['.', ',', '!', '?', ':', ';'];
      const statuses: WordStatus[] = ['correct', 'unspoken', 'mispronunciation'];
      
      statuses.forEach(status => {
        punctuationMarks.forEach(mark => {
          const text = `word${mark}`;
          const tokens = tokenizeWithPunctuation(text, status);
          const punctToken = tokens.find(t => t.text === mark);
          
          expect(punctToken).toBeDefined();
          expect(punctToken?.status).toBe(status);
          
          const expectedColor = getWordColor(status);
          expect(getWordColor(punctToken!.status)).toBe(expectedColor);
        });
      });
    });

    it('should maintain color consistency across multiple punctuation tokens', () => {
      const text = 'One, two, three.';
      const tokens = tokenizeWithPunctuation(text, 'unspoken');
      
      const punctuationTokens = tokens.filter(t => t.type === 'punctuation');
      const colors = punctuationTokens.map(t => getWordColor(t.status));
      
      // All punctuation should have the same color (blue for unspoken)
      expect(colors.every(color => color === '#2196F3')).toBe(true);
    });

    it('should apply correct color to ellipsis punctuation', () => {
      const text = 'Wait...';
      const tokens = tokenizeWithPunctuation(text, 'correct');
      
      const periodTokens = tokens.filter(t => t.text === '.');
      expect(periodTokens.length).toBe(3);
      
      periodTokens.forEach(token => {
        expect(getWordColor(token.status)).toBe('#4CAF50');
      });
    });

    it('should handle color mapping for complex punctuation', () => {
      const text = '"Hello!" she said.';
      const tokens = tokenizeWithPunctuation(text, 'mispronunciation');
      
      const punctuationTokens = tokens.filter(t => t.type === 'punctuation');
      
      punctuationTokens.forEach(token => {
        expect(getWordColor(token.status)).toBe('#F44336'); // Red
      });
    });
  });

  describe('Punctuation in Word Details Array', () => {
    it('should include punctuation tokens in the token array', () => {
      const text = 'Hello, world!';
      const tokens = tokenizeWithPunctuation(text);
      
      // Should have: Hello, comma, world, exclamation
      expect(tokens.length).toBe(4);
      
      const hasWords = tokens.some(t => t.type === 'word');
      const hasPunctuation = tokens.some(t => t.type === 'punctuation');
      
      expect(hasWords).toBe(true);
      expect(hasPunctuation).toBe(true);
    });

    it('should maintain correct order of words and punctuation in array', () => {
      const text = 'Hello, world!';
      const tokens = tokenizeWithPunctuation(text);
      
      expect(tokens[0].text).toBe('Hello');
      expect(tokens[0].type).toBe('word');
      
      expect(tokens[1].text).toBe(',');
      expect(tokens[1].type).toBe('punctuation');
      
      expect(tokens[2].text).toBe('world');
      expect(tokens[2].type).toBe('word');
      
      expect(tokens[3].text).toBe('!');
      expect(tokens[3].type).toBe('punctuation');
    });

    it('should include all punctuation marks in the array', () => {
      const text = 'One. Two, three! Four? Five: six; seven.';
      const tokens = tokenizeWithPunctuation(text);
      
      const punctuationTokens = tokens.filter(t => t.type === 'punctuation');
      const punctuationTexts = punctuationTokens.map(t => t.text);
      
      expect(punctuationTexts).toContain('.');
      expect(punctuationTexts).toContain(',');
      expect(punctuationTexts).toContain('!');
      expect(punctuationTexts).toContain('?');
      expect(punctuationTexts).toContain(':');
      expect(punctuationTexts).toContain(';');
    });

    it('should assign positions to punctuation tokens in the array', () => {
      const text = 'Hello, world!';
      const tokens = tokenizeWithPunctuation(text);
      
      const punctuationTokens = tokens.filter(t => t.type === 'punctuation');
      
      punctuationTokens.forEach(token => {
        expect(token.position).toBeDefined();
        expect(typeof token.position).toBe('number');
        expect(token.position).toBeGreaterThanOrEqual(0);
      });
    });

    it('should include punctuation with correct properties in array', () => {
      const text = 'Test.';
      const tokens = tokenizeWithPunctuation(text, 'correct');
      
      const periodToken = tokens.find(t => t.text === '.');
      
      expect(periodToken).toBeDefined();
      expect(periodToken).toHaveProperty('text', '.');
      expect(periodToken).toHaveProperty('type', 'punctuation');
      expect(periodToken).toHaveProperty('status', 'correct');
      expect(periodToken).toHaveProperty('position');
    });

    it('should handle sentences with multiple punctuation types in array', () => {
      const text = 'Hello! How are you? I am fine, thanks.';
      const tokens = tokenizeWithPunctuation(text);
      
      const wordTokens = tokens.filter(t => t.type === 'word');
      const punctuationTokens = tokens.filter(t => t.type === 'punctuation');
      
      expect(wordTokens.length).toBe(8);
      expect(punctuationTokens.length).toBe(4);
      expect(tokens.length).toBe(12); // Total should be sum of both
    });

    it('should preserve punctuation in complex sentences', () => {
      const text = 'The cat said, "Meow!" Then it ran.';
      const tokens = tokenizeWithPunctuation(text);
      
      const punctuationTokens = tokens.filter(t => t.type === 'punctuation');
      
      // Should have: comma, quote, exclamation, quote, period
      expect(punctuationTokens.length).toBeGreaterThanOrEqual(5);
      
      const punctuationTexts = punctuationTokens.map(t => t.text);
      expect(punctuationTexts).toContain(',');
      expect(punctuationTexts).toContain('"');
      expect(punctuationTexts).toContain('!');
      expect(punctuationTexts).toContain('.');
    });

    it('should handle consecutive punctuation in array', () => {
      const text = 'Wait...!';
      const tokens = tokenizeWithPunctuation(text);
      
      const punctuationTokens = tokens.filter(t => t.type === 'punctuation');
      
      // Should have 4 punctuation tokens: . . . !
      expect(punctuationTokens.length).toBe(4);
      expect(punctuationTokens[0].text).toBe('.');
      expect(punctuationTokens[1].text).toBe('.');
      expect(punctuationTokens[2].text).toBe('.');
      expect(punctuationTokens[3].text).toBe('!');
    });

    it('should include punctuation at start of text in array', () => {
      const text = '...Hello';
      const tokens = tokenizeWithPunctuation(text);
      
      expect(tokens[0].type).toBe('punctuation');
      expect(tokens[0].text).toBe('.');
    });

    it('should include punctuation at end of text in array', () => {
      const text = 'Hello...';
      const tokens = tokenizeWithPunctuation(text);
      
      const lastToken = tokens[tokens.length - 1];
      expect(lastToken.type).toBe('punctuation');
      expect(lastToken.text).toBe('.');
    });

    it('should handle text with only punctuation in array', () => {
      const text = '.,!?';
      const tokens = tokenizeWithPunctuation(text);
      
      expect(tokens.length).toBe(4);
      expect(tokens.every(t => t.type === 'punctuation')).toBe(true);
    });

    it('should maintain array integrity with mixed content', () => {
      const text = 'One, two. Three! Four?';
      const tokens = tokenizeWithPunctuation(text);
      
      // Verify array structure
      expect(Array.isArray(tokens)).toBe(true);
      expect(tokens.length).toBeGreaterThan(0);
      
      // Verify each token has required properties
      tokens.forEach(token => {
        expect(token).toHaveProperty('text');
        expect(token).toHaveProperty('type');
        expect(token).toHaveProperty('status');
        expect(token).toHaveProperty('position');
      });
      
      // Verify punctuation is included
      const hasPunctuation = tokens.some(t => t.type === 'punctuation');
      expect(hasPunctuation).toBe(true);
    });
  });

  describe('Integration: Tokenization, Color Mapping, and Array Inclusion', () => {
    it('should handle complete flow for a simple sentence', () => {
      const text = 'Hello, world!';
      const tokens = tokenizeWithPunctuation(text, 'correct');
      
      // Verify tokenization
      expect(tokens.length).toBe(4);
      
      // Verify punctuation is in array
      const punctuationTokens = tokens.filter(t => t.type === 'punctuation');
      expect(punctuationTokens.length).toBe(2);
      
      // Verify color mapping
      const getWordColor = (status: WordStatus): string => {
        switch (status) {
          case 'correct': return '#4CAF50';
          case 'unspoken': return '#2196F3';
          case 'mispronunciation': return '#F44336';
          default: return '#999';
        }
      };
      
      punctuationTokens.forEach(token => {
        expect(getWordColor(token.status)).toBe('#4CAF50');
      });
    });

    it('should handle complete flow with different statuses', () => {
      const text = 'Test.';
      const statuses: WordStatus[] = ['correct', 'unspoken', 'mispronunciation'];
      
      const getWordColor = (status: WordStatus): string => {
        switch (status) {
          case 'correct': return '#4CAF50';
          case 'unspoken': return '#2196F3';
          case 'mispronunciation': return '#F44336';
          default: return '#999';
        }
      };
      
      statuses.forEach(status => {
        const tokens = tokenizeWithPunctuation(text, status);
        const periodToken = tokens.find(t => t.text === '.');
        
        expect(periodToken).toBeDefined();
        expect(periodToken?.type).toBe('punctuation');
        expect(periodToken?.status).toBe(status);
        expect(getWordColor(periodToken!.status)).toBe(getWordColor(status));
      });
    });

    it('should handle complete flow for complex text', () => {
      const text = 'Hello! How are you? I am fine, thanks.';
      const tokens = tokenizeWithPunctuation(text, 'unspoken');
      
      // Verify all punctuation is tokenized
      const punctuationTokens = tokens.filter(t => t.type === 'punctuation');
      expect(punctuationTokens.length).toBe(4);
      
      // Verify all punctuation is in array with correct properties
      punctuationTokens.forEach(token => {
        expect(token).toHaveProperty('text');
        expect(token).toHaveProperty('type', 'punctuation');
        expect(token).toHaveProperty('status', 'unspoken');
        expect(token).toHaveProperty('position');
      });
      
      // Verify color mapping
      const getWordColor = (status: WordStatus): string => {
        switch (status) {
          case 'correct': return '#4CAF50';
          case 'unspoken': return '#2196F3';
          case 'mispronunciation': return '#F44336';
          default: return '#999';
        }
      };
      
      punctuationTokens.forEach(token => {
        expect(getWordColor(token.status)).toBe('#2196F3'); // Blue
      });
    });
  });
});
