/**
 * Unit tests for Phil-IRI error handling
 * Tests error handling for Phil-IRI calculation functions
 * Requirements: 4.1, 6.1
 */

import {
  calculatePhilIRILevel,
  calculatePhilIRIReadingLevel,
  calculatePhilIRIComprehensionLevel,
  PHIL_IRI_READING_THRESHOLDS,
  PHIL_IRI_COMPREHENSION_THRESHOLDS,
} from '../philIRIStandards';

describe('Phil-IRI Error Handling', () => {
  describe('calculatePhilIRILevel', () => {
    it('should throw error for invalid accuracy (NaN)', () => {
      expect(() => {
        calculatePhilIRILevel(NaN, PHIL_IRI_READING_THRESHOLDS);
      }).toThrow('Invalid accuracy value');
    });

    it('should throw error for negative accuracy', () => {
      expect(() => {
        calculatePhilIRILevel(-10, PHIL_IRI_READING_THRESHOLDS);
      }).toThrow('Accuracy out of range');
    });

    it('should throw error for accuracy > 100', () => {
      expect(() => {
        calculatePhilIRILevel(150, PHIL_IRI_READING_THRESHOLDS);
      }).toThrow('Accuracy out of range');
    });

    it('should throw error for null thresholds', () => {
      expect(() => {
        calculatePhilIRILevel(50, null as any);
      }).toThrow('Invalid thresholds object');
    });

    it('should throw error for malformed thresholds', () => {
      expect(() => {
        calculatePhilIRILevel(50, { independent: 'invalid' } as any);
      }).toThrow('Thresholds object is malformed');
    });

    it('should throw error for non-numeric accuracy', () => {
      expect(() => {
        calculatePhilIRILevel('50' as any, PHIL_IRI_READING_THRESHOLDS);
      }).toThrow('Invalid accuracy value');
    });
  });

  describe('calculatePhilIRIReadingLevel', () => {
    it('should throw error for invalid accuracy', () => {
      expect(() => {
        calculatePhilIRIReadingLevel(NaN);
      }).toThrow();
    });

    it('should throw error for out of range accuracy', () => {
      expect(() => {
        calculatePhilIRIReadingLevel(-5);
      }).toThrow('Accuracy out of range');
    });

    it('should calculate correctly for valid accuracy', () => {
      expect(calculatePhilIRIReadingLevel(98)).toBe('Independent');
      expect(calculatePhilIRIReadingLevel(95)).toBe('Instructional');
      expect(calculatePhilIRIReadingLevel(85)).toBe('Frustration');
    });
  });

  describe('calculatePhilIRIComprehensionLevel', () => {
    it('should throw error for invalid accuracy', () => {
      expect(() => {
        calculatePhilIRIComprehensionLevel(NaN);
      }).toThrow();
    });

    it('should throw error for out of range accuracy', () => {
      expect(() => {
        calculatePhilIRIComprehensionLevel(120);
      }).toThrow('Accuracy out of range');
    });

    it('should calculate correctly for valid accuracy', () => {
      expect(calculatePhilIRIComprehensionLevel(85)).toBe('Independent');
      expect(calculatePhilIRIComprehensionLevel(70)).toBe('Instructional');
      expect(calculatePhilIRIComprehensionLevel(50)).toBe('Frustration');
    });
  });

  describe('Error logging', () => {
    let consoleErrorSpy: jest.SpyInstance;

    beforeEach(() => {
      consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
    });

    afterEach(() => {
      consoleErrorSpy.mockRestore();
    });

    it('should log error with context when calculation fails', () => {
      try {
        calculatePhilIRIReadingLevel(NaN);
      } catch (error) {
        // Error should be thrown
      }

      expect(consoleErrorSpy).toHaveBeenCalled();
      const logCall = consoleErrorSpy.mock.calls[0];
      expect(logCall[0]).toContain('Phil-IRI');
      expect(logCall[1]).toHaveProperty('accuracy');
      expect(logCall[1]).toHaveProperty('error');
      expect(logCall[1]).toHaveProperty('timestamp');
    });

    it('should log error with context for comprehension calculation', () => {
      try {
        calculatePhilIRIComprehensionLevel(-10);
      } catch (error) {
        // Error should be thrown
      }

      expect(consoleErrorSpy).toHaveBeenCalled();
      // The first call is from calculatePhilIRILevel, second is from calculatePhilIRIComprehensionLevel
      const logCalls = consoleErrorSpy.mock.calls;
      const comprehensionLogCall = logCalls.find(call => 
        call[0] && call[0].includes('Comprehension Level')
      );
      
      expect(comprehensionLogCall).toBeDefined();
      expect(comprehensionLogCall![1]).toHaveProperty('accuracy');
      expect(comprehensionLogCall![1]).toHaveProperty('timestamp');
    });
  });

  describe('Edge cases', () => {
    it('should handle boundary values correctly', () => {
      expect(calculatePhilIRIReadingLevel(0)).toBe('Frustration');
      expect(calculatePhilIRIReadingLevel(100)).toBe('Independent');
      expect(calculatePhilIRIReadingLevel(97)).toBe('Independent');
      expect(calculatePhilIRIReadingLevel(90)).toBe('Instructional');
      expect(calculatePhilIRIReadingLevel(89)).toBe('Frustration');
    });

    it('should handle decimal values correctly', () => {
      expect(calculatePhilIRIReadingLevel(96.5)).toBe('Instructional');
      expect(calculatePhilIRIReadingLevel(97.1)).toBe('Independent');
      // 89.9 is less than 90, so it should be Frustration
      expect(calculatePhilIRIReadingLevel(89.9)).toBe('Frustration');
      // 90.1 should be Instructional
      expect(calculatePhilIRIReadingLevel(90.1)).toBe('Instructional');
    });

    it('should handle comprehension boundary values', () => {
      expect(calculatePhilIRIComprehensionLevel(80)).toBe('Independent');
      expect(calculatePhilIRIComprehensionLevel(59)).toBe('Instructional');
      expect(calculatePhilIRIComprehensionLevel(58)).toBe('Frustration');
    });
  });
});
