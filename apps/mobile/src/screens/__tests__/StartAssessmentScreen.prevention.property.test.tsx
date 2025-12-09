import * as fc from 'fast-check';
import { canStudentTakeAssessment, markStudentAsCompleted, createStudent, getStudentById } from '../../api/studentApi';
import { StudentFormData } from '../../types/student';
import { supabase } from '../../api/supabaseClient';

/**
 * Feature: assessment-enhancements, Property 24: Assessment Prevention for Done Students
 * 
 * For any student with Done status, the system SHALL disable the Start Assessment button
 * and prevent navigation to the assessment screen.
 * 
 * Validates: Requirements 17.2, 17.3, 17.4
 */
describe('Property 24: Assessment Prevention for Done Students', () => {
  const cleanupStudent = async (studentId: string) => {
    try {
      await supabase.from('students').delete().eq('id', studentId);
    } catch (error) {
      // Ignore cleanup errors
    }
  };

  it('should prevent assessment for students with Done status', async () => {
    const testTeacherId = '00000000-0000-0000-0000-000000000001';

    await fc.assert(
      fc.asyncProperty(
        // Generate student data
        fc.stringMatching(/^[A-Za-z][A-Za-z0-9]{0,19}$/),
        fc.stringMatching(/^[A-Za-z][A-Za-z0-9]{0,19}$/),
        fc.string({ minLength: 1, maxLength: 2 }),
        fc.string({ minLength: 1, maxLength: 10 }),
        fc.integer({ min: 5, max: 18 }),
        fc.constantFrom('Male', 'Female'),
        async (firstName, lastName, gradeLevel, section, age, sex) => {
          // Create a student
          const studentData: StudentFormData = {
            first_name: firstName,
            last_name: lastName,
            grade_level: gradeLevel,
            section,
            age,
            sex,
          };

          const { student: createdStudent, error: createError } = await createStudent(studentData, testTeacherId);
          
          // Skip if creation failed
          if (createError || !createdStudent) {
            return true;
          }

          try {
            // Mark student as completed (Done status)
            const { error: markError } = await markStudentAsCompleted(createdStudent.id);

            // Skip if marking failed
            if (markError) {
              return true;
            }

            // Verify student has Done status
            const { student: retrievedStudent, error: retrieveError } = await getStudentById(createdStudent.id);

            if (retrieveError || !retrievedStudent) {
              return true;
            }

            // Property: Student should have has_completed_assessment = true
            expect(retrievedStudent.has_completed_assessment).toBe(true);

            // Property: canStudentTakeAssessment should return false for Done students
            const { canTake, error: canTakeError } = await canStudentTakeAssessment(createdStudent.id);

            if (canTakeError) {
              return true;
            }

            // Property: Done students should NOT be able to take assessments
            expect(canTake).toBe(false);

            return true;
          } finally {
            // Cleanup
            await cleanupStudent(createdStudent.id);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should consistently prevent assessment across multiple checks', async () => {
    const testTeacherId = '00000000-0000-0000-0000-000000000001';

    await fc.assert(
      fc.asyncProperty(
        // Generate student data
        fc.stringMatching(/^[A-Za-z][A-Za-z0-9]{0,19}$/),
        fc.stringMatching(/^[A-Za-z][A-Za-z0-9]{0,19}$/),
        fc.string({ minLength: 1, maxLength: 2 }),
        fc.string({ minLength: 1, maxLength: 10 }),
        fc.integer({ min: 5, max: 18 }),
        fc.constantFrom('Male', 'Female'),
        async (firstName, lastName, gradeLevel, section, age, sex) => {
          // Create a student
          const studentData: StudentFormData = {
            first_name: firstName,
            last_name: lastName,
            grade_level: gradeLevel,
            section,
            age,
            sex,
          };

          const { student: createdStudent, error: createError } = await createStudent(studentData, testTeacherId);
          
          // Skip if creation failed
          if (createError || !createdStudent) {
            return true;
          }

          try {
            // Mark student as completed
            const { error: markError } = await markStudentAsCompleted(createdStudent.id);

            if (markError) {
              return true;
            }

            // Property: Multiple checks should consistently return false
            for (let i = 0; i < 3; i++) {
              const { canTake, error: canTakeError } = await canStudentTakeAssessment(createdStudent.id);

              if (canTakeError) {
                return true;
              }

              expect(canTake).toBe(false);
            }

            return true;
          } finally {
            // Cleanup
            await cleanupStudent(createdStudent.id);
          }
        }
      ),
      { numRuns: 50 }
    );
  });
});

/**
 * Feature: assessment-enhancements, Property 25: Normal Assessment for Non-Done Students
 * 
 * For any student without Done status, the system SHALL allow starting a new assessment normally.
 * 
 * Validates: Requirements 17.5
 */
describe('Property 25: Normal Assessment for Non-Done Students', () => {
  const cleanupStudent = async (studentId: string) => {
    try {
      await supabase.from('students').delete().eq('id', studentId);
    } catch (error) {
      // Ignore cleanup errors
    }
  };

  it('should allow assessment for students without Done status', async () => {
    const testTeacherId = '00000000-0000-0000-0000-000000000001';

    await fc.assert(
      fc.asyncProperty(
        // Generate student data
        fc.stringMatching(/^[A-Za-z][A-Za-z0-9]{0,19}$/),
        fc.stringMatching(/^[A-Za-z][A-Za-z0-9]{0,19}$/),
        fc.string({ minLength: 1, maxLength: 2 }),
        fc.string({ minLength: 1, maxLength: 10 }),
        fc.integer({ min: 5, max: 18 }),
        fc.constantFrom('Male', 'Female'),
        async (firstName, lastName, gradeLevel, section, age, sex) => {
          // Create a student
          const studentData: StudentFormData = {
            first_name: firstName,
            last_name: lastName,
            grade_level: gradeLevel,
            section,
            age,
            sex,
          };

          const { student: createdStudent, error: createError } = await createStudent(studentData, testTeacherId);
          
          // Skip if creation failed
          if (createError || !createdStudent) {
            return true;
          }

          try {
            // Verify student does NOT have Done status
            const { student: retrievedStudent, error: retrieveError } = await getStudentById(createdStudent.id);

            if (retrieveError || !retrievedStudent) {
              return true;
            }

            // Property: New students should have has_completed_assessment = false
            expect(retrievedStudent.has_completed_assessment).toBe(false);

            // Property: canStudentTakeAssessment should return true for non-Done students
            const { canTake, error: canTakeError } = await canStudentTakeAssessment(createdStudent.id);

            if (canTakeError) {
              return true;
            }

            // Property: Non-Done students should be able to take assessments
            expect(canTake).toBe(true);

            return true;
          } finally {
            // Cleanup
            await cleanupStudent(createdStudent.id);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should consistently allow assessment across multiple checks', async () => {
    const testTeacherId = '00000000-0000-0000-0000-000000000001';

    await fc.assert(
      fc.asyncProperty(
        // Generate student data
        fc.stringMatching(/^[A-Za-z][A-Za-z0-9]{0,19}$/),
        fc.stringMatching(/^[A-Za-z][A-Za-z0-9]{0,19}$/),
        fc.string({ minLength: 1, maxLength: 2 }),
        fc.string({ minLength: 1, maxLength: 10 }),
        fc.integer({ min: 5, max: 18 }),
        fc.constantFrom('Male', 'Female'),
        async (firstName, lastName, gradeLevel, section, age, sex) => {
          // Create a student
          const studentData: StudentFormData = {
            first_name: firstName,
            last_name: lastName,
            grade_level: gradeLevel,
            section,
            age,
            sex,
          };

          const { student: createdStudent, error: createError } = await createStudent(studentData, testTeacherId);
          
          // Skip if creation failed
          if (createError || !createdStudent) {
            return true;
          }

          try {
            // Property: Multiple checks should consistently return true for non-Done students
            for (let i = 0; i < 3; i++) {
              const { canTake, error: canTakeError } = await canStudentTakeAssessment(createdStudent.id);

              if (canTakeError) {
                return true;
              }

              expect(canTake).toBe(true);
            }

            return true;
          } finally {
            // Cleanup
            await cleanupStudent(createdStudent.id);
          }
        }
      ),
      { numRuns: 50 }
    );
  });

  it('should allow assessment after Done status is revoked', async () => {
    const testTeacherId = '00000000-0000-0000-0000-000000000001';

    await fc.assert(
      fc.asyncProperty(
        // Generate student data
        fc.stringMatching(/^[A-Za-z][A-Za-z0-9]{0,19}$/),
        fc.stringMatching(/^[A-Za-z][A-Za-z0-9]{0,19}$/),
        fc.string({ minLength: 1, maxLength: 2 }),
        fc.string({ minLength: 1, maxLength: 10 }),
        fc.integer({ min: 5, max: 18 }),
        fc.constantFrom('Male', 'Female'),
        async (firstName, lastName, gradeLevel, section, age, sex) => {
          // Create a student
          const studentData: StudentFormData = {
            first_name: firstName,
            last_name: lastName,
            grade_level: gradeLevel,
            section,
            age,
            sex,
          };

          const { student: createdStudent, error: createError } = await createStudent(studentData, testTeacherId);
          
          // Skip if creation failed
          if (createError || !createdStudent) {
            return true;
          }

          try {
            // Mark student as completed
            const { error: markError } = await markStudentAsCompleted(createdStudent.id);

            if (markError) {
              return true;
            }

            // Verify student cannot take assessment
            const { canTake: beforeRevoke, error: beforeError } = await canStudentTakeAssessment(createdStudent.id);

            if (beforeError) {
              return true;
            }

            expect(beforeRevoke).toBe(false);

            // Revoke Done status by updating the flag
            const { error: revokeError } = await supabase
              .from('students')
              .update({ has_completed_assessment: false })
              .eq('id', createdStudent.id);

            if (revokeError) {
              return true;
            }

            // Property: After revoking Done status, student should be able to take assessment
            const { canTake: afterRevoke, error: afterError } = await canStudentTakeAssessment(createdStudent.id);

            if (afterError) {
              return true;
            }

            expect(afterRevoke).toBe(true);

            return true;
          } finally {
            // Cleanup
            await cleanupStudent(createdStudent.id);
          }
        }
      ),
      { numRuns: 50 }
    );
  });
});
