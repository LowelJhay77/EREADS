import * as fc from 'fast-check';
import {
  validateImageFile,
  isValidImageType,
  isValidFileSize,
  validateImageDimensions,
  getMimeTypeFromUri,
  FILE_VALIDATION_CONSTANTS,
} from '../fileValidation';

/**
 * **Feature: profile-picture-upload-fix, Property 6: File Validation Completeness**
 * *For any* selected image, the system SHALL validate file type, size, and dimensions before attempting upload.
 * **Validates: Requirements 5.1, 5.3, 5.4**
 */
describe('File Validation Completeness Property Tests', () => {
  const { MAX_FILE_SIZE, MIN_IMAGE_WIDTH, MIN_IMAGE_HEIGHT, SUPPORTED_IMAGE_TYPES } = FILE_VALIDATION_CONSTANTS;

  // Generators for test data
  const validImageExtensions = fc.constantFrom('jpg', 'jpeg', 'png', 'gif', 'webp');
  const invalidImageExtensions = fc.constantFrom('pdf', 'txt', 'doc', 'mp4', 'bmp', 'tiff', 'svg');
  
  const validFileSize = fc.integer({ min: 1, max: MAX_FILE_SIZE });
  const invalidFileSize = fc.oneof(
    fc.integer({ min: MAX_FILE_SIZE + 1, max: MAX_FILE_SIZE * 2 }), // Oversized
    fc.integer({ min: -1000, max: 0 }) // Zero or negative
  );
  
  const validDimensions = fc.record({
    width: fc.integer({ min: MIN_IMAGE_WIDTH, max: 4000 }),
    height: fc.integer({ min: MIN_IMAGE_HEIGHT, max: 4000 }),
  });
  
  const invalidDimensions = fc.oneof(
    fc.record({
      width: fc.integer({ min: 1, max: MIN_IMAGE_WIDTH - 1 }),
      height: fc.integer({ min: MIN_IMAGE_HEIGHT, max: 4000 }),
    }),
    fc.record({
      width: fc.integer({ min: MIN_IMAGE_WIDTH, max: 4000 }),
      height: fc.integer({ min: 1, max: MIN_IMAGE_HEIGHT - 1 }),
    }),
    fc.record({
      width: fc.integer({ min: 1, max: MIN_IMAGE_WIDTH - 1 }),
      height: fc.integer({ min: 1, max: MIN_IMAGE_HEIGHT - 1 }),
    })
  );

  const fileNameGenerator = (extension: string) => 
    fc.string({ minLength: 1, maxLength: 50 }).map(name => `${name}.${extension}`);

  /**
   * Property: Valid images with all valid parameters should pass validation
   */
  it('should validate that all valid images pass complete validation', () => {
    fc.assert(
      fc.property(
        validImageExtensions,
        validFileSize,
        validDimensions,
        (extension, fileSize, dimensions) => {
          const fileName = `test-image.${extension}`;
          const result = validateImageFile(fileName, fileSize, dimensions.width, dimensions.height);
          
          // Valid images should always pass validation
          expect(result.isValid).toBe(true);
          expect(result.errors).toHaveLength(0);
          
          // File info should be correctly populated
          expect(result.fileInfo?.size).toBe(fileSize);
          expect(result.fileInfo?.mimeType).toBe(getMimeTypeFromUri(fileName));
          expect(result.fileInfo?.dimensions?.width).toBe(dimensions.width);
          expect(result.fileInfo?.dimensions?.height).toBe(dimensions.height);
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Invalid file types should always fail validation with specific error
   */
  it('should validate that invalid file types always fail with type error', () => {
    fc.assert(
      fc.property(
        invalidImageExtensions,
        validFileSize,
        validDimensions,
        (extension, fileSize, dimensions) => {
          const fileName = `test-file.${extension}`;
          const result = validateImageFile(fileName, fileSize, dimensions.width, dimensions.height);
          
          // Invalid file types should always fail
          expect(result.isValid).toBe(false);
          expect(result.errors.length).toBeGreaterThan(0);
          
          // Should contain specific file type error message
          const hasFileTypeError = result.errors.some(error => 
            error.includes('Invalid file type') && 
            error.includes('Please select a JPEG, PNG, GIF, or WebP image')
          );
          expect(hasFileTypeError).toBe(true);
          
          // File info should still be populated correctly
          expect(result.fileInfo?.size).toBe(fileSize);
          expect(result.fileInfo?.mimeType).toBe(getMimeTypeFromUri(fileName));
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Invalid file sizes should always fail validation with specific error
   */
  it('should validate that invalid file sizes always fail with size error', () => {
    fc.assert(
      fc.property(
        validImageExtensions,
        invalidFileSize,
        validDimensions,
        (extension, fileSize, dimensions) => {
          const fileName = `test-image.${extension}`;
          const result = validateImageFile(fileName, fileSize, dimensions.width, dimensions.height);
          
          // Invalid file sizes should always fail
          expect(result.isValid).toBe(false);
          expect(result.errors.length).toBeGreaterThan(0);
          
          // Should contain appropriate size error message
          if (fileSize <= 0) {
            const hasEmptyFileError = result.errors.some(error => 
              error.includes('Invalid file: File appears to be empty or corrupted')
            );
            expect(hasEmptyFileError).toBe(true);
          } else {
            const hasFileSizeError = result.errors.some(error => 
              error.includes('File size exceeds 5MB limit')
            );
            expect(hasFileSizeError).toBe(true);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Invalid dimensions should always fail validation with specific error
   */
  it('should validate that invalid dimensions always fail with dimension error', () => {
    fc.assert(
      fc.property(
        validImageExtensions,
        validFileSize,
        invalidDimensions,
        (extension, fileSize, dimensions) => {
          const fileName = `test-image.${extension}`;
          const result = validateImageFile(fileName, fileSize, dimensions.width, dimensions.height);
          
          // Invalid dimensions should always fail
          expect(result.isValid).toBe(false);
          expect(result.errors.length).toBeGreaterThan(0);
          
          // Should contain specific dimension error message
          const hasDimensionError = result.errors.some(error => 
            error.includes('Image resolution too low') &&
            error.includes('Minimum required:') &&
            error.includes(`${MIN_IMAGE_WIDTH}x${MIN_IMAGE_HEIGHT}`)
          );
          expect(hasDimensionError).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Multiple validation failures should accumulate all relevant errors
   */
  it('should validate that multiple failures accumulate all relevant error messages', () => {
    fc.assert(
      fc.property(
        invalidImageExtensions,
        invalidFileSize,
        invalidDimensions,
        (extension, fileSize, dimensions) => {
          const fileName = `test-file.${extension}`;
          const result = validateImageFile(fileName, fileSize, dimensions.width, dimensions.height);
          
          // Should fail validation
          expect(result.isValid).toBe(false);
          expect(result.errors.length).toBeGreaterThanOrEqual(2); // At least type and one other error
          
          // Should contain file type error
          const hasFileTypeError = result.errors.some(error => 
            error.includes('Invalid file type')
          );
          expect(hasFileTypeError).toBe(true);
          
          // Should contain size error (empty file or oversized)
          const hasSizeError = result.errors.some(error => 
            error.includes('File size exceeds') || error.includes('File appears to be empty')
          );
          expect(hasSizeError).toBe(true);
          
          // Should contain dimension error
          const hasDimensionError = result.errors.some(error => 
            error.includes('Image resolution too low')
          );
          expect(hasDimensionError).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Validation without dimensions should only check file type and size
   */
  it('should validate that validation without dimensions only checks type and size', () => {
    fc.assert(
      fc.property(
        validImageExtensions,
        validFileSize,
        (extension, fileSize) => {
          const fileName = `test-image.${extension}`;
          const result = validateImageFile(fileName, fileSize);
          
          // Should pass validation (no dimension check)
          expect(result.isValid).toBe(true);
          expect(result.errors).toHaveLength(0);
          
          // Dimensions should be undefined
          expect(result.fileInfo?.dimensions).toBeUndefined();
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Individual validation functions should be consistent with comprehensive validation
   */
  it('should validate that individual validation functions are consistent with comprehensive validation', () => {
    fc.assert(
      fc.property(
        fc.oneof(validImageExtensions, invalidImageExtensions),
        fc.oneof(validFileSize, invalidFileSize),
        fc.option(validDimensions, { nil: undefined }),
        (extension, fileSize, dimensions) => {
          const fileName = `test-file.${extension}`;
          const mimeType = getMimeTypeFromUri(fileName);
          
          // Get results from individual validation functions
          const isValidType = isValidImageType(mimeType);
          const isValidSize = isValidFileSize(fileSize);
          const isValidDimensions = dimensions ? 
            validateImageDimensions(dimensions.width, dimensions.height) : 
            true; // No dimensions provided, so dimension validation passes
          
          // Get result from comprehensive validation
          const comprehensiveResult = validateImageFile(
            fileName, 
            fileSize, 
            dimensions?.width, 
            dimensions?.height
          );
          
          // Comprehensive validation should be consistent with individual validations
          const shouldBeValid = isValidType && isValidSize && isValidDimensions;
          expect(comprehensiveResult.isValid).toBe(shouldBeValid);
          
          // If any individual validation fails, comprehensive should fail
          if (!isValidType || !isValidSize || !isValidDimensions) {
            expect(comprehensiveResult.isValid).toBe(false);
            expect(comprehensiveResult.errors.length).toBeGreaterThan(0);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Supported image types should always be recognized as valid
   */
  it('should validate that all supported image types are recognized as valid', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...SUPPORTED_IMAGE_TYPES),
        (mimeType) => {
          expect(isValidImageType(mimeType)).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: File size validation boundaries should be exact
   */
  it('should validate exact file size boundaries', () => {
    // Exactly at the limit should be valid
    expect(isValidFileSize(MAX_FILE_SIZE)).toBe(true);
    
    // Just over the limit should be invalid
    expect(isValidFileSize(MAX_FILE_SIZE + 1)).toBe(false);
    
    // Minimum valid size should be valid
    expect(isValidFileSize(1)).toBe(true);
    
    // Zero and negative should be invalid
    expect(isValidFileSize(0)).toBe(false);
    expect(isValidFileSize(-1)).toBe(false);
  });

  /**
   * Property: Dimension validation boundaries should be exact
   */
  it('should validate exact dimension boundaries', () => {
    // Exactly at minimum should be valid
    expect(validateImageDimensions(MIN_IMAGE_WIDTH, MIN_IMAGE_HEIGHT)).toBe(true);
    
    // Just below minimum should be invalid
    expect(validateImageDimensions(MIN_IMAGE_WIDTH - 1, MIN_IMAGE_HEIGHT)).toBe(false);
    expect(validateImageDimensions(MIN_IMAGE_WIDTH, MIN_IMAGE_HEIGHT - 1)).toBe(false);
    
    // Large dimensions should be valid
    expect(validateImageDimensions(4000, 4000)).toBe(true);
  });
});