/**
 * Comprehensive Unit Tests for Phil-IRI Calculation Functions
 * Task 20: Write unit tests for Phil-IRI calculation functions
 * Requirements: 4.1, 6.1
 * 
 * This test suite covers:
 * - calculatePhilIRILevel() with reading thresholds
 * - calculatePhilIRILevel() with comprehension thresholds
 * - Edge cases (boundary values: 97%, 90%, 89%, 80%, 59%, 58%)
 * - Invalid inputs (negative, > 100, NaN)
 */

import {
  calculatePhilIRILevel,
  calculatePhilIRIReadingLevel,
  calculatePhilIRIComprehensionLevel,
  PHIL_IRI_READING_THRESHOLDS,
  PHIL_IRI_COMPREHENSION_THRESHOLDS,
  ProficiencyLevel,
} from '../philIRIStandards';

describe('Phil-IRI Calculation Functions - Unit Tests', () => {
  describe('calculatePhilIRILevel() with Reading Thresholds', () => {
    it('should classify 100% as Independent', () => {
      const result = calculatePhilIRILevel(100, PHIL_IRI_READING_THRESHOLDS);
      expect(result).toBe('Independent');
    });

    it('should classify 97% (boundary) as Independent', () => {
      const result = calculatePhilIRILevel(97, PHIL_IRI_READING_THRESHOLDS);
      expect(result).toBe('Independent');
    });

    it('should classify 98% as Independent', () => {
      const result = calculatePhilIRILevel(98, PHIL_IRI_READING_THRESHOLDS);
      expect(result).toBe('Independent');
    });

    it('should classify 96.99% as Instructional', () => {
      const result = calculatePhilIRILevel(96.99, PHIL_IRI_READING_THRESHOLDS);
      expect(result).toBe('Instructional');
    });

    it('should classify 96% as Instructional', () => {
      const result = calculatePhilIRILevel(96, PHIL_IRI_READING_THRESHOLDS);
      expect(result).toBe('Instructional');
    });

    it('should classify 90% (boundary) as Instructional', () => {
      const result = calculatePhilIRILevel(90, PHIL_IRI_READING_THRESHOLDS);
      expect(result).toBe('Instructional');
    });

    it('should classify 93% as Instructional', () => {
      const result = calculatePhilIRILevel(93, PHIL_IRI_READING_THRESHOLDS);
      expect(result).toBe('Instructional');
    });

    it('should classify 89.99% as Frustration', () => {
      const result = calculatePhilIRILevel(89.99, PHIL_IRI_READING_THRESHOLDS);
      expect(result).toBe('Frustration');
    });

    it('should classify 89% (boundary) as Frustration', () => {
      const result = calculatePhilIRILevel(89, PHIL_IRI_READING_THRESHOLDS);
      expect(result).toBe('Frustration');
    });

    it('should classify 50% as Frustration', () => {
      const result = calculatePhilIRILevel(50, PHIL_IRI_READING_THRESHOLDS);
      expect(result).toBe('Frustration');
    });

    it('should classify 0% as Frustration', () => {
      const result = calculatePhilIRILevel(0, PHIL_IRI_READING_THRESHOLDS);
      expect(result).toBe('Frustration');
    });
  });

  describe('calculatePhilIRILevel() with Comprehension Thresholds', () => {
    it('should classify 100% as Independent', () => {
      const result = calculatePhilIRILevel(100, PHIL_IRI_COMPREHENSION_THRESHOLDS);
      expect(result).toBe('Independent');
    });

    it('should classify 80% (boundary) as Independent', () => {
      const result = calculatePhilIRILevel(80, PHIL_IRI_COMPREHENSION_THRESHOLDS);
      expect(result).toBe('Independent');
    });

    it('should classify 85% as Independent', () => {
      const result = calculatePhilIRILevel(85, PHIL_IRI_COMPREHENSION_THRESHOLDS);
      expect(result).toBe('Independent');
    });

    it('should classify 79.99% as Instructional', () => {
      const result = calculatePhilIRILevel(79.99, PHIL_IRI_COMPREHENSION_THRESHOLDS);
      expect(result).toBe('Instructional');
    });

    it('should classify 70% as Instructional', () => {
      const result = calculatePhilIRILevel(70, PHIL_IRI_COMPREHENSION_THRESHOLDS);
      expect(result).toBe('Instructional');
    });

    it('should classify 59% (boundary) as Instructional', () => {
      const result = calculatePhilIRILevel(59, PHIL_IRI_COMPREHENSION_THRESHOLDS);
      expect(result).toBe('Instructional');
    });

    it('should classify 65% as Instructional', () => {
      const result = calculatePhilIRILevel(65, PHIL_IRI_COMPREHENSION_THRESHOLDS);
      expect(result).toBe('Instructional');
    });

    it('should classify 58.99% as Frustration', () => {
      const result = calculatePhilIRILevel(58.99, PHIL_IRI_COMPREHENSION_THRESHOLDS);
      expect(result).toBe('Frustration');
    });

    it('should classify 58% (boundary) as Frustration', () => {
      const result = calculatePhilIRILevel(58, PHIL_IRI_COMPREHENSION_THRESHOLDS);
      expect(result).toBe('Frustration');
    });

    it('should classify 30% as Frustration', () => {
      const result = calculatePhilIRILevel(30, PHIL_IRI_COMPREHENSION_THRESHOLDS);
      expect(result).toBe('Frustration');
    });

    it('should classify 0% as Frustration', () => {
      const result = calculatePhilIRILevel(0, PHIL_IRI_COMPREHENSION_THRESHOLDS);
      expect(result).toBe('Frustration');
    });
  });

  describe('Edge Cases - Reading Boundary Values', () => {
    it('should handle exact 97% threshold', () => {
      const result = calculatePhilIRIReadingLevel(97);
      expect(result).toBe('Independent');
    });

    it('should handle exact 90% threshold', () => {
      const result = calculatePhilIRIReadingLevel(90);
      expect(result).toBe('Instructional');
    });

    it('should handle exact 89% threshold', () => {
      const result = calculatePhilIRIReadingLevel(89);
      expect(result).toBe('Frustration');
    });

    it('should handle value just above 97%', () => {
      const result = calculatePhilIRIReadingLevel(97.01);
      expect(result).toBe('Independent');
    });

    it('should handle value just below 97%', () => {
      const result = calculatePhilIRIReadingLevel(96.99);
      expect(result).toBe('Instructional');
    });

    it('should handle value just above 90%', () => {
      const result = calculatePhilIRIReadingLevel(90.01);
      expect(result).toBe('Instructional');
    });

    it('should handle value just below 90%', () => {
      const result = calculatePhilIRIReadingLevel(89.99);
      expect(result).toBe('Frustration');
    });
  });

  describe('Edge Cases - Comprehension Boundary Values', () => {
    it('should handle exact 80% threshold', () => {
      const result = calculatePhilIRIComprehensionLevel(80);
      expect(result).toBe('Independent');
    });

    it('should handle exact 59% threshold', () => {
      const result = calculatePhilIRIComprehensionLevel(59);
      expect(result).toBe('Instructional');
    });

    it('should handle exact 58% threshold', () => {
      const result = calculatePhilIRIComprehensionLevel(58);
      expect(result).toBe('Frustration');
    });

    it('should handle value just above 80%', () => {
      const result = calculatePhilIRIComprehensionLevel(80.01);
      expect(result).toBe('Independent');
    });

    it('should handle value just below 80%', () => {
      const result = calculatePhilIRIComprehensionLevel(79.99);
      expect(result).toBe('Instructional');
    });

    it('should handle value just above 59%', () => {
      const result = calculatePhilIRIComprehensionLevel(59.01);
      expect(result).toBe('Instructional');
    });

    it('should handle value just below 59%', () => {
      const result = calculatePhilIRIComprehensionLevel(58.99);
      expect(result).toBe('Frustration');
    });
  });

  describe('Invalid Inputs - Negative Values', () => {
    it('should throw error for negative accuracy with reading thresholds', () => {
      expect(() => {
        calculatePhilIRILevel(-1, PHIL_IRI_READING_THRESHOLDS);
      }).toThrow('Accuracy out of range');
    });

    it('should throw error for negative accuracy with comprehension thresholds', () => {
      expect(() => {
        calculatePhilIRILevel(-10, PHIL_IRI_COMPREHENSION_THRESHOLDS);
      }).toThrow('Accuracy out of range');
    });

    it('should throw error for negative accuracy in reading level function', () => {
      expect(() => {
        calculatePhilIRIReadingLevel(-5);
      }).toThrow('Accuracy out of range');
    });

    it('should throw error for negative accuracy in comprehension level function', () => {
      expect(() => {
        calculatePhilIRIComprehensionLevel(-20);
      }).toThrow('Accuracy out of range');
    });

    it('should throw error for large negative value', () => {
      expect(() => {
        calculatePhilIRIReadingLevel(-999);
      }).toThrow('Accuracy out of range');
    });
  });

  describe('Invalid Inputs - Values Greater Than 100', () => {
    it('should throw error for accuracy > 100 with reading thresholds', () => {
      expect(() => {
        calculatePhilIRILevel(101, PHIL_IRI_READING_THRESHOLDS);
      }).toThrow('Accuracy out of range');
    });

    it('should throw error for accuracy > 100 with comprehension thresholds', () => {
      expect(() => {
        calculatePhilIRILevel(150, PHIL_IRI_COMPREHENSION_THRESHOLDS);
      }).toThrow('Accuracy out of range');
    });

    it('should throw error for accuracy > 100 in reading level function', () => {
      expect(() => {
        calculatePhilIRIReadingLevel(105);
      }).toThrow('Accuracy out of range');
    });

    it('should throw error for accuracy > 100 in comprehension level function', () => {
      expect(() => {
        calculatePhilIRIComprehensionLevel(200);
      }).toThrow('Accuracy out of range');
    });

    it('should throw error for very large value', () => {
      expect(() => {
        calculatePhilIRIReadingLevel(9999);
      }).toThrow('Accuracy out of range');
    });
  });

  describe('Invalid Inputs - NaN Values', () => {
    it('should throw error for NaN with reading thresholds', () => {
      expect(() => {
        calculatePhilIRILevel(NaN, PHIL_IRI_READING_THRESHOLDS);
      }).toThrow('Invalid accuracy value');
    });

    it('should throw error for NaN with comprehension thresholds', () => {
      expect(() => {
        calculatePhilIRILevel(NaN, PHIL_IRI_COMPREHENSION_THRESHOLDS);
      }).toThrow('Invalid accuracy value');
    });

    it('should throw error for NaN in reading level function', () => {
      expect(() => {
        calculatePhilIRIReadingLevel(NaN);
      }).toThrow('Invalid accuracy value');
    });

    it('should throw error for NaN in comprehension level function', () => {
      expect(() => {
        calculatePhilIRIComprehensionLevel(NaN);
      }).toThrow('Invalid accuracy value');
    });
  });

  describe('Invalid Inputs - Non-Numeric Values', () => {
    it('should throw error for string input', () => {
      expect(() => {
        calculatePhilIRILevel('50' as any, PHIL_IRI_READING_THRESHOLDS);
      }).toThrow('Invalid accuracy value');
    });

    it('should throw error for undefined input', () => {
      expect(() => {
        calculatePhilIRILevel(undefined as any, PHIL_IRI_READING_THRESHOLDS);
      }).toThrow('Invalid accuracy value');
    });

    it('should throw error for null input', () => {
      expect(() => {
        calculatePhilIRILevel(null as any, PHIL_IRI_READING_THRESHOLDS);
      }).toThrow('Invalid accuracy value');
    });

    it('should throw error for object input', () => {
      expect(() => {
        calculatePhilIRILevel({} as any, PHIL_IRI_READING_THRESHOLDS);
      }).toThrow('Invalid accuracy value');
    });

    it('should throw error for array input', () => {
      expect(() => {
        calculatePhilIRILevel([] as any, PHIL_IRI_READING_THRESHOLDS);
      }).toThrow('Invalid accuracy value');
    });
  });

  describe('Invalid Thresholds', () => {
    it('should throw error for null thresholds', () => {
      expect(() => {
        calculatePhilIRILevel(50, null as any);
      }).toThrow('Invalid thresholds object');
    });

    it('should throw error for undefined thresholds', () => {
      expect(() => {
        calculatePhilIRILevel(50, undefined as any);
      }).toThrow('Invalid thresholds object');
    });

    it('should throw error for malformed thresholds (missing independent)', () => {
      expect(() => {
        calculatePhilIRILevel(50, { instructional: 90, frustration: 89 } as any);
      }).toThrow('Thresholds object is malformed');
    });

    it('should throw error for malformed thresholds (non-numeric values)', () => {
      expect(() => {
        calculatePhilIRILevel(50, { independent: '97', instructional: 90, frustration: 89 } as any);
      }).toThrow('Thresholds object is malformed');
    });
  });

  describe('Consistency Tests', () => {
    it('should return same result for multiple calls with same input', () => {
      const accuracy = 95;
      const result1 = calculatePhilIRIReadingLevel(accuracy);
      const result2 = calculatePhilIRIReadingLevel(accuracy);
      const result3 = calculatePhilIRIReadingLevel(accuracy);
      
      expect(result1).toBe(result2);
      expect(result2).toBe(result3);
    });

    it('should be deterministic for boundary values', () => {
      const results = [];
      for (let i = 0; i < 10; i++) {
        results.push(calculatePhilIRIReadingLevel(97));
      }
      
      expect(results.every(r => r === 'Independent')).toBe(true);
    });
  });

  describe('Decimal Precision', () => {
    it('should handle high precision decimals correctly', () => {
      expect(calculatePhilIRIReadingLevel(96.999999)).toBe('Instructional');
      expect(calculatePhilIRIReadingLevel(97.000001)).toBe('Independent');
    });

    it('should handle floating point edge cases', () => {
      expect(calculatePhilIRIReadingLevel(89.9999999)).toBe('Frustration');
      expect(calculatePhilIRIReadingLevel(90.0000001)).toBe('Instructional');
    });
  });

  describe('Integration with Helper Functions', () => {
    it('calculatePhilIRIReadingLevel should use correct thresholds', () => {
      // Test that it uses reading thresholds (97, 90, 89)
      expect(calculatePhilIRIReadingLevel(97)).toBe('Independent');
      expect(calculatePhilIRIReadingLevel(96)).toBe('Instructional');
      expect(calculatePhilIRIReadingLevel(89)).toBe('Frustration');
    });

    it('calculatePhilIRIComprehensionLevel should use correct thresholds', () => {
      // Test that it uses comprehension thresholds (80, 59, 58)
      expect(calculatePhilIRIComprehensionLevel(80)).toBe('Independent');
      expect(calculatePhilIRIComprehensionLevel(70)).toBe('Instructional');
      expect(calculatePhilIRIComprehensionLevel(58)).toBe('Frustration');
    });
  });
});
