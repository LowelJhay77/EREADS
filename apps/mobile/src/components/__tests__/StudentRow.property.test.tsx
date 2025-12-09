import * as fc from 'fast-check';
import React from 'react';
import { render } from '@testing-library/react-native';
import StudentRow from '../StudentRow';
import { Student, Suffix } from '../../types/student';

/**
 * Feature: assessment-enhancements, Property 23: Done Indicator Display
 * 
 * For any student with has_completed_assessment = true, a visual Done indicator
 * SHALL be displayed in the student list.
 * 
 * Validates: Requirements 16.2, 16.4
 */
describe('Property 23: Done Indicator Display', () => {
  it('should display Done badge for students with has_completed_assessment = true', async () => {
    await fc.assert(
      fc.property(
        // Generate random student data
        fc.uuid(),
        fc.uuid(),
        fc.stringMatching(/^[A-Za-z][A-Za-z0-9]{0,19}$/),
        fc.option(fc.constantFrom('A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z'), { nil: undefined }),
        fc.stringMatching(/^[A-Za-z][A-Za-z0-9]{0,19}$/),
        fc.option(fc.constantFrom<Suffix>('Jr.', 'Sr.', 'III'), { nil: null }),
        fc.string({ minLength: 1, maxLength: 2 }),
        fc.string({ minLength: 1, maxLength: 10 }),
        fc.integer({ min: 5, max: 18 }),
        fc.constantFrom('Male', 'Female'),
        fc.string({ minLength: 1, maxLength: 10 }),
        fc.boolean(),
        (id, teacherId, firstName, middleInitial, lastName, suffix, gradeLevel, section, age, sex, externalId, isDeleted) => {
          // Create student with has_completed_assessment = true
          const student: Student = {
            id,
            teacher_id: teacherId,
            first_name: firstName,
            middle_initial: middleInitial,
            last_name: lastName,
            suffix,
            grade_level: gradeLevel,
            section,
            age,
            sex,
            external_id: externalId,
            has_completed_assessment: true, // Set to true
            created_at: new Date().toISOString(),
            is_deleted: isDeleted,
          };

          const mockOnPress = jest.fn();
          const { getByText, queryByText } = render(
            <StudentRow student={student} onPress={mockOnPress} />
          );

          // Property: Done badge should be visible
          const doneBadge = queryByText('✓ Done');
          expect(doneBadge).toBeTruthy();
          expect(doneBadge).not.toBeNull();
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should NOT display Done badge for students with has_completed_assessment = false', async () => {
    await fc.assert(
      fc.property(
        // Generate random student data
        fc.uuid(),
        fc.uuid(),
        fc.stringMatching(/^[A-Za-z][A-Za-z0-9]{0,19}$/),
        fc.option(fc.constantFrom('A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z'), { nil: undefined }),
        fc.stringMatching(/^[A-Za-z][A-Za-z0-9]{0,19}$/),
        fc.option(fc.constantFrom<Suffix>('Jr.', 'Sr.', 'III'), { nil: null }),
        fc.string({ minLength: 1, maxLength: 2 }),
        fc.string({ minLength: 1, maxLength: 10 }),
        fc.integer({ min: 5, max: 18 }),
        fc.constantFrom('Male', 'Female'),
        fc.string({ minLength: 1, maxLength: 10 }),
        fc.boolean(),
        (id, teacherId, firstName, middleInitial, lastName, suffix, gradeLevel, section, age, sex, externalId, isDeleted) => {
          // Create student with has_completed_assessment = false
          const student: Student = {
            id,
            teacher_id: teacherId,
            first_name: firstName,
            middle_initial: middleInitial,
            last_name: lastName,
            suffix,
            grade_level: gradeLevel,
            section,
            age,
            sex,
            external_id: externalId,
            has_completed_assessment: false, // Set to false
            created_at: new Date().toISOString(),
            is_deleted: isDeleted,
          };

          const mockOnPress = jest.fn();
          const { queryByText } = render(
            <StudentRow student={student} onPress={mockOnPress} />
          );

          // Property: Done badge should NOT be visible
          const doneBadge = queryByText('✓ Done');
          expect(doneBadge).toBeNull();
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should display Done badge only when has_completed_assessment is exactly true', async () => {
    await fc.assert(
      fc.property(
        // Generate random student data
        fc.uuid(),
        fc.uuid(),
        fc.stringMatching(/^[A-Za-z][A-Za-z0-9]{0,19}$/),
        fc.option(fc.constantFrom('A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z'), { nil: undefined }),
        fc.stringMatching(/^[A-Za-z][A-Za-z0-9]{0,19}$/),
        fc.option(fc.constantFrom<Suffix>('Jr.', 'Sr.', 'III'), { nil: null }),
        fc.string({ minLength: 1, maxLength: 2 }),
        fc.string({ minLength: 1, maxLength: 10 }),
        fc.integer({ min: 5, max: 18 }),
        fc.constantFrom('Male', 'Female'),
        fc.string({ minLength: 1, maxLength: 10 }),
        fc.boolean(),
        fc.boolean(), // Random has_completed_assessment value
        (id, teacherId, firstName, middleInitial, lastName, suffix, gradeLevel, section, age, sex, externalId, isDeleted, hasCompletedAssessment) => {
          // Create student with random has_completed_assessment value
          const student: Student = {
            id,
            teacher_id: teacherId,
            first_name: firstName,
            middle_initial: middleInitial,
            last_name: lastName,
            suffix,
            grade_level: gradeLevel,
            section,
            age,
            sex,
            external_id: externalId,
            has_completed_assessment: hasCompletedAssessment,
            created_at: new Date().toISOString(),
            is_deleted: isDeleted,
          };

          const mockOnPress = jest.fn();
          const { queryByText } = render(
            <StudentRow student={student} onPress={mockOnPress} />
          );

          const doneBadge = queryByText('✓ Done');

          // Property: Done badge visibility should match has_completed_assessment value
          if (hasCompletedAssessment) {
            expect(doneBadge).toBeTruthy();
            expect(doneBadge).not.toBeNull();
          } else {
            expect(doneBadge).toBeNull();
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});
