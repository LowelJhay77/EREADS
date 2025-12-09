/**
 * Unit Tests for Punctuation Tokenization
 * Validates: Requirements 3.1
 * 
 * Tests specific examples and edge cases for punctuation tokenization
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

describe('assessmentHelpers - Punctuation Tokenization Unit Tests', () => {
  describe('tokenizeWithPunctuation', () => {
    it('should treat punctuation marks as separate tokens', () => {
      const text = 'Hello, world!';
      const tokens = tokenizeWithPunctuation(text);
      
      expect(tokens).toHaveLength(4);
      expect(tokens[0]).toEqual({
        text: 'Hello',
        type: 'word',
        status: 'correct',
        position: 0,
      });
      expect(tokens[1]).toEqual({
        text: ',',
        type: 'punctuation',
        status: 'correct',
        position: 1,
      });
      expect(tokens[2]).toEqual({
        text: 'world',
        type: 'word',
        status: 'correct',
        position: 2,
      });
      expect(tokens[3]).toEqual({
        text: '!',
        type: 'punctuation',
        status: 'correct',
        position: 3,
      });
    });

    it('should correctly assign token types', () => {
      const text = 'The cat. It ran!';
      const tokens = tokenizeWithPunctuation(text);
      
      expect(tokens[0].type).toBe('word'); // The
      expect(tokens[1].type).toBe('word'); // cat
      expect(tokens[2].type).toBe('punctuation'); // .
      expect(tokens[3].type).toBe('word'); // It
      expect(tokens[4].type).toBe('word'); // ran
      expect(tokens[5].type).toBe('punctuation'); // !
    });

    it('should assign sequential position numbers', () => {
      const text = 'One, two, three.';
      const tokens = tokenizeWithPunctuation(text);
      
      tokens.forEach((token, index) => {
        expect(token.position).toBe(index);
      });
    });

    it('should handle various punctuation marks', () => {
      const text = 'Hello. How are you? I am fine! Yes: really; "great"';
      const tokens = tokenizeWithPunctuation(text);
      
      const punctuationTokens = tokens.filter(t => t.type === 'punctuation');
      const punctuationTexts = punctuationTokens.map(t => t.text);
      
      expect(punctuationTexts).toContain('.');
      expect(punctuationTexts).toContain('?');
      expect(punctuationTexts).toContain('!');
      expect(punctuationTexts).toContain(':');
      expect(punctuationTexts).toContain(';');
      expect(punctuationTexts).toContain('"');
    });

    it('should handle text with no punctuation', () => {
      const text = 'Hello world';
      const tokens = tokenizeWithPunctuation(text);
      
      expect(tokens).toHaveLength(2);
      expect(tokens.every(t => t.type === 'word')).toBe(true);
    });

    it('should handle text with only punctuation', () => {
      const text = '.,!?';
      const tokens = tokenizeWithPunctuation(text);
      
      expect(tokens).toHaveLength(4);
      expect(tokens.every(t => t.type === 'punctuation')).toBe(true);
    });

    it('should handle consecutive punctuation marks', () => {
      const text = 'Wait... really?!';
      const tokens = tokenizeWithPunctuation(text);
      
      expect(tokens[0]).toEqual({
        text: 'Wait',
        type: 'word',
        status: 'correct',
        position: 0,
      });
      expect(tokens[1].text).toBe('.');
      expect(tokens[2].text).toBe('.');
      expect(tokens[3].text).toBe('.');
      expect(tokens[4].text).toBe('really');
      expect(tokens[5].text).toBe('?');
      expect(tokens[6].text).toBe('!');
    });

    it('should handle apostrophes in contractions', () => {
      const text = "It's a cat's toy.";
      const tokens = tokenizeWithPunctuation(text);
      
      // "It's" should be tokenized as: "It", "'", "s"
      // "cat's" should be tokenized as: "cat", "'", "s"
      const apostropheTokens = tokens.filter(t => t.text === "'");
      expect(apostropheTokens.length).toBeGreaterThan(0);
      expect(apostropheTokens.every(t => t.type === 'punctuation')).toBe(true);
    });

    it('should handle hyphens', () => {
      const text = 'well-known fact';
      const tokens = tokenizeWithPunctuation(text);
      
      const hyphenToken = tokens.find(t => t.text === '-');
      expect(hyphenToken).toBeDefined();
      expect(hyphenToken?.type).toBe('punctuation');
    });

    it('should respect the default status parameter', () => {
      const text = 'Hello, world!';
      const tokens = tokenizeWithPunctuation(text, 'unspoken');
      
      expect(tokens.every(t => t.status === 'unspoken')).toBe(true);
    });

    it('should handle empty string', () => {
      const text = '';
      const tokens = tokenizeWithPunctuation(text);
      
      expect(tokens).toEqual([]);
    });

    it('should handle whitespace-only string', () => {
      const text = '   \n\t  ';
      const tokens = tokenizeWithPunctuation(text);
      
      expect(tokens).toEqual([]);
    });

    it('should not include whitespace as tokens', () => {
      const text = 'Hello   world  !';
      const tokens = tokenizeWithPunctuation(text);
      
      expect(tokens.every(t => !/^\s+$/.test(t.text))).toBe(true);
    });

    it('should handle mixed case text', () => {
      const text = 'Hello, WORLD!';
      const tokens = tokenizeWithPunctuation(text);
      
      expect(tokens[0].text).toBe('Hello');
      expect(tokens[2].text).toBe('WORLD');
    });

    it('should handle numbers as words', () => {
      const text = '123, 456.';
      const tokens = tokenizeWithPunctuation(text);
      
      expect(tokens[0]).toEqual({
        text: '123',
        type: 'word',
        status: 'correct',
        position: 0,
      });
      expect(tokens[1].type).toBe('punctuation');
      expect(tokens[2].text).toBe('456');
      expect(tokens[3].type).toBe('punctuation');
    });

    it('should handle quotation marks', () => {
      const text = '"Hello," she said.';
      const tokens = tokenizeWithPunctuation(text);
      
      const quoteTokens = tokens.filter(t => t.text === '"');
      expect(quoteTokens.length).toBe(2);
      expect(quoteTokens.every(t => t.type === 'punctuation')).toBe(true);
    });

    it('should handle parentheses', () => {
      const text = 'Hello (world).';
      const tokens = tokenizeWithPunctuation(text);
      
      const parenTokens = tokens.filter(t => t.text === '(' || t.text === ')');
      expect(parenTokens.length).toBe(2);
      expect(parenTokens.every(t => t.type === 'punctuation')).toBe(true);
    });

    it('should maintain order of tokens', () => {
      const text = 'A, B. C!';
      const tokens = tokenizeWithPunctuation(text);
      
      expect(tokens.map(t => t.text)).toEqual(['A', ',', 'B', '.', 'C', '!']);
    });

    it('should handle complex sentence', () => {
      const text = 'The quick brown fox jumps over the lazy dog.';
      const tokens = tokenizeWithPunctuation(text);
      
      const wordTokens = tokens.filter(t => t.type === 'word');
      const punctuationTokens = tokens.filter(t => t.type === 'punctuation');
      
      expect(wordTokens.length).toBe(9);
      expect(punctuationTokens.length).toBe(1);
      expect(punctuationTokens[0].text).toBe('.');
    });

    it('should handle sentence with multiple punctuation types', () => {
      const text = 'Hello! How are you? I am fine, thanks.';
      const tokens = tokenizeWithPunctuation(text);
      
      const punctuationTokens = tokens.filter(t => t.type === 'punctuation');
      expect(punctuationTokens.length).toBe(4);
      expect(punctuationTokens.map(t => t.text)).toEqual(['!', '?', ',', '.']);
    });
  });
});
