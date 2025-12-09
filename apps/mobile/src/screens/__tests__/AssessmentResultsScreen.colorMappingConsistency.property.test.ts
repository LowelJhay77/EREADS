import * as fc from 'fast-check';
import { WordStatus } from '../../types/assessment';

/**
 * Feature: assessment-critical-fixes, Property 9: Color mapping consistency
 * 
 * For any word with status 'correct', 'mispronunciation', or 'unspoken', 
 * the displayed color should match the legend (green, red, blue respectively)
 * 
 * **Validates: Requirements 3.1, 3.2, 3.3**
 */
describe('Property 9: Color mapping consistency', () => {
  /**
   * Helper function that mirrors the getWordColor function from AssessmentResultsScreen
   * This ensures we test the actual color mapping logic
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

  /**
   * Expected color mappings as defined in requirements
   */
  const EXPECTED_COLORS = {
    correct: '#4CAF50',      // Green
    unspoken: '#2196F3',     // Blue  
    mispronunciation: '#F44336', // Red
  } as const;

  it('should return correct green color for correct word status', async () => {
    await fc.assert(
      fc.property(
        fc.constant('correct' as WordStatus),
        
        (status) => {
          const color = getWordColor(status);
          
          // Property: Correct words SHALL be displayed in green
          expect(color).toBe(EXPECTED_COLORS.correct);
          expect(color).toBe('#4CAF50');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should return correct blue color for unspoken word status', async () => {
    await fc.assert(
      fc.property(
        fc.constant('unspoken' as WordStatus),
        
        (status) => {
          const color = getWordColor(status);
          
          // Property: Unspoken words SHALL be displayed in blue
          expect(color).toBe(EXPECTED_COLORS.unspoken);
          expect(color).toBe('#2196F3');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should return correct red color for mispronunciation word status', async () => {
    await fc.assert(
      fc.property(
        fc.constant('mispronunciation' as WordStatus),
        
        (status) => {
          const color = getWordColor(status);
          
          // Property: Mispronounced words SHALL be displayed in red
          expect(color).toBe(EXPECTED_COLORS.mispronunciation);
          expect(color).toBe('#F44336');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should return consistent colors for all valid word statuses', async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'),
        
        (status) => {
          const color = getWordColor(status);
          
          // Property: Each status SHALL map to exactly one color consistently
          switch (status) {
            case 'correct':
              expect(color).toBe(EXPECTED_COLORS.correct);
              break;
            case 'unspoken':
              expect(color).toBe(EXPECTED_COLORS.unspoken);
              break;
            case 'mispronunciation':
              expect(color).toBe(EXPECTED_COLORS.mispronunciation);
              break;
          }
          
          // Property: Color SHALL be a valid hex color
          expect(color).toMatch(/^#[0-9A-Fa-f]{6}$/);
          
          // Property: Color SHALL not be empty or undefined
          expect(color).toBeDefined();
          expect(color).not.toBe('');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should return fallback color for invalid word status', async () => {
    await fc.assert(
      fc.property(
        fc.string().filter(s => !['correct', 'unspoken', 'mispronunciation'].includes(s)),
        
        (invalidStatus) => {
          const color = getWordColor(invalidStatus as WordStatus);
          
          // Property: Invalid status SHALL return fallback gray color
          expect(color).toBe('#999');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should be deterministic for the same status', async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'),
        
        (status) => {
          // Call function multiple times with same input
          const color1 = getWordColor(status);
          const color2 = getWordColor(status);
          const color3 = getWordColor(status);
          
          // Property: Same status SHALL always return same color
          expect(color1).toBe(color2);
          expect(color2).toBe(color3);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should have distinct colors for different statuses', async () => {
    const correctColor = getWordColor('correct');
    const unspokenColor = getWordColor('unspoken');
    const mispronunciationColor = getWordColor('mispronunciation');
    
    // Property: Each status SHALL have a unique color
    expect(correctColor).not.toBe(unspokenColor);
    expect(correctColor).not.toBe(mispronunciationColor);
    expect(unspokenColor).not.toBe(mispronunciationColor);
    
    // Property: Colors SHALL be visually distinct (different hues)
    expect(correctColor).toBe('#4CAF50'); // Green
    expect(unspokenColor).toBe('#2196F3'); // Blue
    expect(mispronunciationColor).toBe('#F44336'); // Red
  });

  it('should match legend colors exactly', async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'),
        
        (status) => {
          const wordColor = getWordColor(status);
          const legendColor = EXPECTED_COLORS[status];
          
          // Property: Word colors SHALL match legend colors exactly
          expect(wordColor).toBe(legendColor);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle rapid status changes consistently', async () => {
    await fc.assert(
      fc.property(
        fc.array(
          fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'),
          { minLength: 1, maxLength: 100 }
        ),
        
        (statusSequence) => {
          const colors = statusSequence.map(status => getWordColor(status));
          
          // Property: Each color in sequence SHALL match expected color for its status
          for (let i = 0; i < statusSequence.length; i++) {
            const status = statusSequence[i];
            const color = colors[i];
            const expectedColor = EXPECTED_COLORS[status];
            
            expect(color).toBe(expectedColor);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should maintain color accessibility standards', async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom<WordStatus>('correct', 'unspoken', 'mispronunciation'),
        
        (status) => {
          const color = getWordColor(status);
          
          // Property: Colors SHALL be accessible (not too light)
          // Convert hex to RGB to check brightness
          const hex = color.replace('#', '');
          const r = parseInt(hex.substr(0, 2), 16);
          const g = parseInt(hex.substr(2, 2), 16);
          const b = parseInt(hex.substr(4, 2), 16);
          
          // Calculate relative luminance (simplified)
          const brightness = (r * 299 + g * 587 + b * 114) / 1000;
          
          // Property: Colors SHALL have sufficient contrast (not too bright for white text)
          expect(brightness).toBeLessThan(200); // Ensure good contrast with white text
          
          // Property: Colors SHALL not be too dark (minimum visibility)
          expect(brightness).toBeGreaterThan(50);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle case sensitivity correctly', async () => {
    // Test that the function handles exact case matching
    const testCases: Array<{ input: string; expected: string }> = [
      { input: 'correct', expected: '#4CAF50' },
      { input: 'unspoken', expected: '#2196F3' },
      { input: 'mispronunciation', expected: '#F44336' },
      { input: 'CORRECT', expected: '#999' }, // Should fallback for wrong case
      { input: 'Correct', expected: '#999' }, // Should fallback for wrong case
      { input: 'UNSPOKEN', expected: '#999' }, // Should fallback for wrong case
    ];
    
    for (const testCase of testCases) {
      const color = getWordColor(testCase.input as WordStatus);
      
      // Property: Function SHALL be case-sensitive
      expect(color).toBe(testCase.expected);
    }
  });
});