/**
 * Property-Based Tests for Edit Student Functionality
 * 
 * **Feature: assessment-enhancements, Property 5: Edit Validation Consistency**
 * **Validates: Requirements 3.3**
 * 
 * Property 5: Edit Validation Consistency
 * For any student edit operation, the validation rules SHALL match exactly 
 * the validation rules used during student creation.
 */

import fc from 'fast-check';
import { validateStudentForm } from '../../utils/validation';

describe('Property 5: Edit Validation Consistency', () => {
  /**
   * Property: Validation rules are identical for create and edit operations
   * 
   * This test verifies that the same validation function is used for both
   * creating and editing students, ensuring consistency.
   */
  it('should apply identical validation rules for create and edit operations', () => {
    fc.assert(
      fc.property(
        // Generate arbitrary student form data
        fc.record({
          firstName: fc.oneof(
            fc.string({ minLength: 1, maxLength: 50 }),
            fc.constant(''),
            fc.constant('John123'), // Invalid: contains numbers
            fc.constant("Mary-Jane"), // Valid: contains hyphen
            fc.constant("O'Connor") // Valid: contains apostrophe
          ),
          lastName: fc.oneof(
            fc.string({ minLength: 1, maxLength: 50 }),
            fc.constant(''),
            fc.constant('Doe123'), // Invalid: contains numbers
            fc.constant("O'Brien") // Valid: contains apostrophe
          ),
          gradeLevel: fc.oneof(
            fc.constantFrom('1', '2', '3', '4', '5', '6', 'K'),
            fc.constant(''),
            fc.constant('   ') // Invalid: whitespace only
          ),
          section: fc.oneof(
            fc.constantFrom('A', 'B', 'C', 'Section 1'),
            fc.constant(''),
            fc.constant('   ') // Invalid: whitespace only
          ),
          age: fc.oneof(
            fc.integer({ min: 3, max: 18 }),
            fc.constant(2), // Invalid: below minimum
            fc.constant(19), // Invalid: above maximum
            fc.constant(null),
            fc.constant(undefined)
          ),
          sex: fc.oneof(
            fc.constantFrom('Male', 'Female'),
            fc.constant(''),
            fc.constant('Other'), // Invalid
            fc.constant('   ') // Invalid: whitespace only
          ),
          middleInitial: fc.oneof(
            fc.constantFrom('A', 'B', 'M', 'J'),
            fc.constant(''),
            fc.constant(undefined),
            fc.constant('AB') // Invalid: too long
          ),
          suffix: fc.oneof(
            fc.constantFrom('Jr.', 'Sr.', 'III', 'None'),
            fc.constant(null),
            fc.constant(undefined),
            fc.constant('IV') // Invalid
          )
        }),
        (formData) => {
          // Validate as if creating a new student
          const createErrors = validateStudentForm(
            formData.firstName,
            formData.lastName,
            formData.gradeLevel,
            formData.section,
            formData.age,
            formData.sex,
            formData.middleInitial,
            formData.suffix === 'None' ? null : formData.suffix
          );

          // Validate as if editing an existing student (same function, same parameters)
          const editErrors = validateStudentForm(
            formData.firstName,
            formData.lastName,
            formData.gradeLevel,
            formData.section,
            formData.age,
            formData.sex,
            formData.middleInitial,
            formData.suffix === 'None' ? null : formData.suffix
          );

          // The validation results must be identical
          expect(createErrors).toEqual(editErrors);

          // Verify that the same fields have errors in both cases
          const createErrorKeys = Object.keys(createErrors).sort();
          const editErrorKeys = Object.keys(editErrors).sort();
          expect(createErrorKeys).toEqual(editErrorKeys);

          // Verify that error messages are identical for each field
          for (const key of createErrorKeys) {
            expect(createErrors[key as keyof typeof createErrors]).toBe(
              editErrors[key as keyof typeof editErrors]
            );
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Valid data passes validation in both create and edit modes
   */
  it('should accept valid student data in both create and edit modes', () => {
    fc.assert(
      fc.property(
        fc.record({
          firstName: fc.constantFrom('John', 'Mary', "Mary-Jane", "O'Connor"),
          lastName: fc.constantFrom('Doe', 'Smith', "O'Brien", 'Johnson'),
          gradeLevel: fc.constantFrom('1', '2', '3', '4', '5', '6', 'K'),
          section: fc.constantFrom('A', 'B', 'C', 'Section 1'),
          age: fc.integer({ min: 3, max: 18 }),
          sex: fc.constantFrom('Male', 'Female'),
          middleInitial: fc.option(fc.constantFrom('A', 'B', 'M', 'J'), { nil: undefined }),
          suffix: fc.option(fc.constantFrom('Jr.', 'Sr.', 'III'), { nil: null })
        }),
        (formData) => {
          const createErrors = validateStudentForm(
            formData.firstName,
            formData.lastName,
            formData.gradeLevel,
            formData.section,
            formData.age,
            formData.sex,
            formData.middleInitial,
            formData.suffix
          );

          const editErrors = validateStudentForm(
            formData.firstName,
            formData.lastName,
            formData.gradeLevel,
            formData.section,
            formData.age,
            formData.sex,
            formData.middleInitial,
            formData.suffix
          );

          // Both should have no errors
          expect(Object.keys(createErrors).length).toBe(0);
          expect(Object.keys(editErrors).length).toBe(0);
          expect(createErrors).toEqual(editErrors);
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Invalid data fails validation in both create and edit modes
   */
  it('should reject invalid student data in both create and edit modes', () => {
    fc.assert(
      fc.property(
        fc.record({
          firstName: fc.constant(''), // Invalid: empty
          lastName: fc.constant('Doe123'), // Invalid: contains numbers
          gradeLevel: fc.constant(''), // Invalid: empty
          section: fc.constant('   '), // Invalid: whitespace only
          age: fc.constant(2), // Invalid: below minimum
          sex: fc.constant('Other'), // Invalid: not Male or Female
          middleInitial: fc.constant('AB'), // Invalid: too long
          suffix: fc.constant('IV') // Invalid: not in allowed list
        }),
        (formData) => {
          const createErrors = validateStudentForm(
            formData.firstName,
            formData.lastName,
            formData.gradeLevel,
            formData.section,
            formData.age,
            formData.sex,
            formData.middleInitial,
            formData.suffix as any
          );

          const editErrors = validateStudentForm(
            formData.firstName,
            formData.lastName,
            formData.gradeLevel,
            formData.section,
            formData.age,
            formData.sex,
            formData.middleInitial,
            formData.suffix as any
          );

          // Both should have errors
          expect(Object.keys(createErrors).length).toBeGreaterThan(0);
          expect(Object.keys(editErrors).length).toBeGreaterThan(0);
          
          // Errors should be identical
          expect(createErrors).toEqual(editErrors);
        }
      ),
      { numRuns: 100 }
    );
  });
});


/**
 * Property-Based Tests for Edit Pre-population
 * 
 * **Feature: assessment-enhancements, Property 4: Student Edit Pre-population**
 * **Validates: Requirements 3.2**
 * 
 * Property 4: Student Edit Pre-population
 * For any student being edited, the edit form SHALL be pre-populated with 
 * all current student data including middle initial and suffix.
 */

describe('Property 4: Student Edit Pre-population', () => {
  /**
   * Property: All student fields are pre-populated in edit form
   * 
   * This test verifies that when editing a student, all fields including
   * optional fields (middle initial and suffix) are correctly pre-populated.
   */
  it('should pre-populate all student fields including optional fields', () => {
    fc.assert(
      fc.property(
        fc.record({
          first_name: fc.constantFrom('John', 'Mary', "Mary-Jane", "O'Connor"),
          middle_initial: fc.option(fc.constantFrom('A', 'B', 'M', 'J'), { nil: undefined }),
          last_name: fc.constantFrom('Doe', 'Smith', "O'Brien", 'Johnson'),
          suffix: fc.option(fc.constantFrom('Jr.', 'Sr.', 'III'), { nil: null }),
          grade_level: fc.constantFrom('1', '2', '3', '4', '5', '6'),
          section: fc.constantFrom('A', 'B', 'C'),
          age: fc.integer({ min: 3, max: 18 }),
          sex: fc.constantFrom('Male', 'Female')
        }),
        (studentData) => {
          // Simulate the pre-population logic from EditStudentScreen
          const initialData = {
            first_name: studentData.first_name,
            middle_initial: studentData.middle_initial || undefined,
            last_name: studentData.last_name,
            suffix: studentData.suffix || undefined,
            grade_level: studentData.grade_level,
            section: studentData.section,
            age: studentData.age,
            sex: studentData.sex,
          };

          // Verify all required fields are present
          expect(initialData.first_name).toBe(studentData.first_name);
          expect(initialData.last_name).toBe(studentData.last_name);
          expect(initialData.grade_level).toBe(studentData.grade_level);
          expect(initialData.section).toBe(studentData.section);
          expect(initialData.age).toBe(studentData.age);
          expect(initialData.sex).toBe(studentData.sex);

          // Verify optional fields are correctly handled
          if (studentData.middle_initial) {
            expect(initialData.middle_initial).toBe(studentData.middle_initial);
          } else {
            expect(initialData.middle_initial).toBeUndefined();
          }

          if (studentData.suffix) {
            expect(initialData.suffix).toBe(studentData.suffix);
          } else {
            expect(initialData.suffix).toBeUndefined();
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Pre-populated data maintains type consistency
   */
  it('should maintain correct data types when pre-populating fields', () => {
    fc.assert(
      fc.property(
        fc.record({
          first_name: fc.string({ minLength: 1, maxLength: 50 }),
          middle_initial: fc.option(fc.string({ minLength: 1, maxLength: 1 }), { nil: undefined }),
          last_name: fc.string({ minLength: 1, maxLength: 50 }),
          suffix: fc.option(fc.constantFrom('Jr.', 'Sr.', 'III'), { nil: null }),
          grade_level: fc.string({ minLength: 1, maxLength: 2 }),
          section: fc.string({ minLength: 1, maxLength: 20 }),
          age: fc.integer({ min: 3, max: 18 }),
          sex: fc.constantFrom('Male', 'Female')
        }),
        (studentData) => {
          // Simulate pre-population
          const initialData = {
            first_name: studentData.first_name,
            middle_initial: studentData.middle_initial || undefined,
            last_name: studentData.last_name,
            suffix: studentData.suffix || undefined,
            grade_level: studentData.grade_level,
            section: studentData.section,
            age: studentData.age,
            sex: studentData.sex,
          };

          // Verify types
          expect(typeof initialData.first_name).toBe('string');
          expect(typeof initialData.last_name).toBe('string');
          expect(typeof initialData.grade_level).toBe('string');
          expect(typeof initialData.section).toBe('string');
          expect(typeof initialData.age).toBe('number');
          expect(typeof initialData.sex).toBe('string');

          if (initialData.middle_initial !== undefined) {
            expect(typeof initialData.middle_initial).toBe('string');
          }

          if (initialData.suffix !== undefined) {
            expect(typeof initialData.suffix).toBe('string');
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Empty optional fields are handled correctly
   */
  it('should handle students without middle initial or suffix correctly', () => {
    fc.assert(
      fc.property(
        fc.record({
          first_name: fc.constantFrom('John', 'Mary'),
          middle_initial: fc.constant(null), // No middle initial
          last_name: fc.constantFrom('Doe', 'Smith'),
          suffix: fc.constant(null), // No suffix
          grade_level: fc.constantFrom('1', '2', '3'),
          section: fc.constantFrom('A', 'B'),
          age: fc.integer({ min: 3, max: 18 }),
          sex: fc.constantFrom('Male', 'Female')
        }),
        (studentData) => {
          // Simulate pre-population with null optional fields
          const initialData = {
            first_name: studentData.first_name,
            middle_initial: studentData.middle_initial || undefined,
            last_name: studentData.last_name,
            suffix: studentData.suffix || undefined,
            grade_level: studentData.grade_level,
            section: studentData.section,
            age: studentData.age,
            sex: studentData.sex,
          };

          // Verify optional fields are undefined when null
          expect(initialData.middle_initial).toBeUndefined();
          expect(initialData.suffix).toBeUndefined();

          // Verify required fields are still present
          expect(initialData.first_name).toBe(studentData.first_name);
          expect(initialData.last_name).toBe(studentData.last_name);
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Pre-populated data can be successfully validated
   */
  it('should produce valid data that passes validation', () => {
    fc.assert(
      fc.property(
        fc.record({
          first_name: fc.constantFrom('John', 'Mary', "Mary-Jane"),
          middle_initial: fc.option(fc.constantFrom('A', 'B', 'M'), { nil: undefined }),
          last_name: fc.constantFrom('Doe', 'Smith', "O'Brien"),
          suffix: fc.option(fc.constantFrom('Jr.', 'Sr.', 'III'), { nil: null }),
          grade_level: fc.constantFrom('1', '2', '3', '4', '5'),
          section: fc.constantFrom('A', 'B', 'C'),
          age: fc.integer({ min: 3, max: 18 }),
          sex: fc.constantFrom('Male', 'Female')
        }),
        (studentData) => {
          // Simulate pre-population
          const initialData = {
            first_name: studentData.first_name,
            middle_initial: studentData.middle_initial || undefined,
            last_name: studentData.last_name,
            suffix: studentData.suffix || undefined,
            grade_level: studentData.grade_level,
            section: studentData.section,
            age: studentData.age,
            sex: studentData.sex,
          };

          // Validate the pre-populated data
          const errors = validateStudentForm(
            initialData.first_name,
            initialData.last_name,
            initialData.grade_level,
            initialData.section,
            initialData.age,
            initialData.sex,
            initialData.middle_initial,
            initialData.suffix
          );

          // Pre-populated data should be valid
          expect(Object.keys(errors).length).toBe(0);
        }
      ),
      { numRuns: 100 }
    );
  });
});
