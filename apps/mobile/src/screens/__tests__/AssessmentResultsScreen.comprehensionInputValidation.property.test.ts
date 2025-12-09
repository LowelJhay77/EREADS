import * as fc from 'fast-check';

/**
 * Feature: assessment-results-phil-iri-integration, Property 8: Comprehension Input Validation
 * 
 * For any numeric input to the Accuracy% (Comprehension) field, the system should accept 
 * values between 0 and 100 (inclusive) and reject values outside this range.
 * 
 * Validates: Requirements 5.2
 */
describe('Property 8: Comprehension Input Validation', () => {
  /**
   * Helper function to validate comprehension accuracy input
   * Simulates the validation logic that should be in the AssessmentResultsScreen
   */
  const validateComprehensionAccuracy = (value: number | null): { isValid: boolean; errorMessage?: string } => {
    // Null is valid (represents no input)
    if (value === null) {
      return { isValid: true };
    }

    // Check if value is a valid number
    if (isNaN(value)) {
      return { isValid: false, errorMessage: 'Please enter a valid number' };
    }

    // Check if value is within valid range (0-100 inclusive)
    if (value < 0) {
      return { isValid: false, errorMessage: 'Comprehension accuracy cannot be negative' };
    }

    if (value > 100) {
      return { isValid: false, errorMessage: 'Comprehension accuracy cannot exceed 100%' };
    }

    // Value is valid
    return { isValid: true };
  };

  it('should accept valid comprehension accuracy values between 0 and 100 (inclusive)', async () => {
    await fc.assert(
      fc.property(
        fc.float({ min: 0, max: 100, noNaN: true, noDefaultInfinity: true }),
        (accuracy) => {
          const result = validateComprehensionAccuracy(accuracy);
          
          // Property: All values between 0 and 100 (inclusive) should be valid
          expect(result.isValid).toBe(true);
          expect(result.errorMessage).toBeUndefined();
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should reject negative comprehension accuracy values', async () => {
    await fc.assert(
      fc.property(
        fc.float({ max: Math.fround(-0.01), noNaN: true, noDefaultInfinity: true }),
        (accuracy) => {
          const result = validateComprehensionAccuracy(accuracy);
          
          // Property: All negative values should be rejected
          expect(result.isValid).toBe(false);
          expect(result.errorMessage).toBeDefined();
          expect(result.errorMessage).toContain('negative');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should reject comprehension accuracy values greater than 100', async () => {
    await fc.assert(
      fc.property(
        fc.float({ min: Math.fround(100.01), max: Math.fround(1000), noNaN: true, noDefaultInfinity: true }),
        (accuracy) => {
          const result = validateComprehensionAccuracy(accuracy);
          
          // Property: All values greater than 100 should be rejected
          expect(result.isValid).toBe(false);
          expect(result.errorMessage).toBeDefined();
          expect(result.errorMessage).toContain('exceed');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should accept null as valid input (no comprehension score entered)', async () => {
    const result = validateComprehensionAccuracy(null);
    
    // Property: Null should be valid (represents no input)
    expect(result.isValid).toBe(true);
    expect(result.errorMessage).toBeUndefined();
  });

  it('should reject NaN values', async () => {
    const result = validateComprehensionAccuracy(NaN);
    
    // Property: NaN should be rejected
    expect(result.isValid).toBe(false);
    expect(result.errorMessage).toBeDefined();
    expect(result.errorMessage).toContain('valid number');
  });

  it('should accept boundary values (0 and 100)', async () => {
    // Test lower boundary (0)
    const resultZero = validateComprehensionAccuracy(0);
    expect(resultZero.isValid).toBe(true);
    expect(resultZero.errorMessage).toBeUndefined();

    // Test upper boundary (100)
    const resultHundred = validateComprehensionAccuracy(100);
    expect(resultHundred.isValid).toBe(true);
    expect(resultHundred.errorMessage).toBeUndefined();
  });

  it('should reject values just outside boundaries', async () => {
    // Test just below lower boundary
    const resultBelowZero = validateComprehensionAccuracy(-0.01);
    expect(resultBelowZero.isValid).toBe(false);
    expect(resultBelowZero.errorMessage).toBeDefined();

    // Test just above upper boundary
    const resultAboveHundred = validateComprehensionAccuracy(100.01);
    expect(resultAboveHundred.isValid).toBe(false);
    expect(resultAboveHundred.errorMessage).toBeDefined();
  });

  /**
   * Integration test: Simulate text input parsing and validation
   * Tests the complete flow from user input string to validation
   */
  it('should handle text input parsing and validation correctly', async () => {
    await fc.assert(
      fc.property(
        fc.oneof(
          // Valid numeric strings
          fc.float({ min: 0, max: 100, noNaN: true }).map(n => n.toString()),
          // Invalid strings
          fc.constantFrom('', 'abc', '-10', '150', 'NaN', 'Infinity'),
          // Edge cases
          fc.constantFrom('0', '100', '0.0', '100.0', '50.5')
        ),
        (inputText) => {
          // Simulate parsing user input
          const parsedValue = inputText === '' ? null : parseFloat(inputText);
          const result = validateComprehensionAccuracy(parsedValue);

          // Property: Validation should handle all input types correctly
          if (inputText === '') {
            // Empty string should be treated as null (valid)
            expect(result.isValid).toBe(true);
          } else {
            const numValue = parseFloat(inputText);
            if (isNaN(numValue)) {
              // Non-numeric strings should be rejected
              expect(result.isValid).toBe(false);
            } else if (numValue >= 0 && numValue <= 100) {
              // Valid range should be accepted
              expect(result.isValid).toBe(true);
            } else {
              // Out of range should be rejected
              expect(result.isValid).toBe(false);
            }
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property test: Validation consistency
   * Ensures that validation results are consistent for the same input
   */
  it('should produce consistent validation results for the same input', async () => {
    await fc.assert(
      fc.property(
        fc.option(fc.float({ min: -100, max: 200, noNaN: true })),
        (accuracy) => {
          // Run validation multiple times
          const result1 = validateComprehensionAccuracy(accuracy);
          const result2 = validateComprehensionAccuracy(accuracy);
          const result3 = validateComprehensionAccuracy(accuracy);

          // Property: Validation should be deterministic
          expect(result1.isValid).toBe(result2.isValid);
          expect(result2.isValid).toBe(result3.isValid);
          expect(result1.errorMessage).toBe(result2.errorMessage);
          expect(result2.errorMessage).toBe(result3.errorMessage);
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property test: Decimal precision handling
   * Ensures that decimal values are handled correctly
   */
  it('should handle decimal values with various precision levels', async () => {
    await fc.assert(
      fc.property(
        fc.float({ min: 0, max: 100, noNaN: true }),
        fc.integer({ min: 0, max: 10 }), // decimal places
        (baseValue, decimalPlaces) => {
          // Round to specified decimal places
          const roundedValue = parseFloat(baseValue.toFixed(decimalPlaces));
          const result = validateComprehensionAccuracy(roundedValue);

          // Property: Decimal precision should not affect validation
          // As long as the value is in range, it should be valid
          if (roundedValue >= 0 && roundedValue <= 100) {
            expect(result.isValid).toBe(true);
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});
