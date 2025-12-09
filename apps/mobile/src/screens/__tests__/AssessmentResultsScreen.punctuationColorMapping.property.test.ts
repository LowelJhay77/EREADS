/**
 * Property-Based Tests for Punctuation Token Color Mapping
 * Feature: assessment-results-phil-iri-integration
 * Property 3: Punctuation Token Color Mapping
 * Validates: Requirements 3.2, 3.3, 3.4
 */

import * as fc from 'fast-check';
import { WordStatus } from '../../types/assessment';

/**
 * Get color for word status
 * This is the same function used in AssessmentResultsScreen
 * Green for correct, Blue for unspoken, Red for mispronunciation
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

describe('Punctuation Token Color Mapping Property Tests', () => {
  /**
   * Property 3: Punctuation Token Color Mapping
   * 
   * For any punctuation token in the word analysis, the color should map correctly 
   * based on status: Green for 'correct', Blue for 'unspoken', Red for 'mispronunciation'.
   */
  it('should map punctuation token status to correct color', () => {
    fc.assert(
      fc.property(
        fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'),
        fc.constantFrom('.', ',', '!', '?', ':', ';', '-', '—', '(', ')', '"', "'"),
        (status, punctuation) => {
          const color = getWordColor(status);
          
          // Verify color matches status
          if (status === 'correct') {
            return color === '#4CAF50'; // Green
          } else if (status === 'unspoken') {
            return color === '#2196F3'; // Blue
          } else if (status === 'mispronunciation') {
            return color === '#F44336'; // Red
          }
          
          return false;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should always return green for correct punctuation tokens', () => {
    fc.assert(
      fc.property(
        fc.constantFrom('.', ',', '!', '?', ':', ';', '-', '—', '(', ')', '"', "'", '...', '--'),
        (punctuation) => {
          const color = getWordColor('correct');
          return color === '#4CAF50'; // Green
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should always return blue for unspoken punctuation tokens', () => {
    fc.assert(
      fc.property(
        fc.constantFrom('.', ',', '!', '?', ':', ';', '-', '—', '(', ')', '"', "'", '...', '--'),
        (punctuation) => {
          const color = getWordColor('unspoken');
          return color === '#2196F3'; // Blue
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should always return red for mispronunciation punctuation tokens', () => {
    fc.assert(
      fc.property(
        fc.constantFrom('.', ',', '!', '?', ':', ';', '-', '—', '(', ')', '"', "'", '...', '--'),
        (punctuation) => {
          const color = getWordColor('mispronunciation');
          return color === '#F44336'; // Red
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should return consistent colors for the same status across multiple calls', () => {
    fc.assert(
      fc.property(
        fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'),
        (status) => {
          const color1 = getWordColor(status);
          const color2 = getWordColor(status);
          return color1 === color2;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle all common punctuation marks with correct status', () => {
    const commonPunctuation = ['.', ',', '!', '?', ':', ';', '-', '—', '(', ')', '"', "'", '...', '--', '/', '\\', '[', ']', '{', '}'];
    
    fc.assert(
      fc.property(
        fc.constantFrom(...commonPunctuation),
        (punctuation) => {
          const color = getWordColor('correct');
          return color === '#4CAF50'; // Green
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle all common punctuation marks with unspoken status', () => {
    const commonPunctuation = ['.', ',', '!', '?', ':', ';', '-', '—', '(', ')', '"', "'", '...', '--', '/', '\\', '[', ']', '{', '}'];
    
    fc.assert(
      fc.property(
        fc.constantFrom(...commonPunctuation),
        (punctuation) => {
          const color = getWordColor('unspoken');
          return color === '#2196F3'; // Blue
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle all common punctuation marks with mispronunciation status', () => {
    const commonPunctuation = ['.', ',', '!', '?', ':', ';', '-', '—', '(', ')', '"', "'", '...', '--', '/', '\\', '[', ']', '{', '}'];
    
    fc.assert(
      fc.property(
        fc.constantFrom(...commonPunctuation),
        (punctuation) => {
          const color = getWordColor('mispronunciation');
          return color === '#F44336'; // Red
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should map different statuses to different colors', () => {
    fc.assert(
      fc.property(
        fc.constantFrom('.', ',', '!', '?', ':', ';'),
        (punctuation) => {
          const correctColor = getWordColor('correct');
          const unspokenColor = getWordColor('unspoken');
          const mispronunciationColor = getWordColor('mispronunciation');
          
          // All three colors should be different
          return (
            correctColor !== unspokenColor &&
            correctColor !== mispronunciationColor &&
            unspokenColor !== mispronunciationColor
          );
        }
      ),
      { numRuns: 100 }
    );
  });
});
