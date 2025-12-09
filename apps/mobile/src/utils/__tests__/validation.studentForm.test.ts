import { validateStudentForm, StudentFormErrors } from '../validation';

describe('validateStudentForm', () => {
  describe('Valid form submissions', () => {
    it('should return no errors for valid student form with all required fields', () => {
      const errors = validateStudentForm(
        'John',
        'Doe',
        '5',
        'A',
        10,
        'Male'
      );
      expect(Object.keys(errors).length).toBe(0);
    });

    it('should accept Female as sex value', () => {
      const errors = validateStudentForm(
        'Jane',
        'Smith',
        '3',
        'B',
        8,
        'Female'
      );
      expect(Object.keys(errors).length).toBe(0);
    });

    it('should accept age as string', () => {
      const errors = validateStudentForm(
        'John',
        'Doe',
        '5',
        'A',
        '10',
        'Male'
      );
      expect(Object.keys(errors).length).toBe(0);
    });

    it('should accept names with hyphens and apostrophes', () => {
      const errors = validateStudentForm(
        "Mary-Jane",
        "O'Connor",
        '4',
        'C',
        9,
        'Female'
      );
      expect(Object.keys(errors).length).toBe(0);
    });
  });

  describe('First name validation', () => {
    it('should return error for empty first name', () => {
      const errors = validateStudentForm(
        '',
        'Doe',
        '5',
        'A',
        10,
        'Male'
      );
      expect(errors.first_name).toBe('Name is required');
    });

    it('should return error for first name with numbers', () => {
      const errors = validateStudentForm(
        'John123',
        'Doe',
        '5',
        'A',
        10,
        'Male'
      );
      expect(errors.first_name).toBeDefined();
    });

    it('should return error for first name with special characters', () => {
      const errors = validateStudentForm(
        'John@',
        'Doe',
        '5',
        'A',
        10,
        'Male'
      );
      expect(errors.first_name).toBeDefined();
    });
  });

  describe('Last name validation', () => {
    it('should return error for empty last name', () => {
      const errors = validateStudentForm(
        'John',
        '',
        '5',
        'A',
        10,
        'Male'
      );
      expect(errors.last_name).toBe('Name is required');
    });

    it('should return error for last name with numbers', () => {
      const errors = validateStudentForm(
        'John',
        'Doe123',
        '5',
        'A',
        10,
        'Male'
      );
      expect(errors.last_name).toBeDefined();
    });
  });

  describe('Grade level validation', () => {
    it('should return error for empty grade level', () => {
      const errors = validateStudentForm(
        'John',
        'Doe',
        '',
        'A',
        10,
        'Male'
      );
      expect(errors.grade_level).toBe('Year level is required');
    });

    it('should return error for whitespace-only grade level', () => {
      const errors = validateStudentForm(
        'John',
        'Doe',
        '   ',
        'A',
        10,
        'Male'
      );
      expect(errors.grade_level).toBe('Year level is required');
    });
  });

  describe('Section validation (now required)', () => {
    it('should return error for empty section', () => {
      const errors = validateStudentForm(
        'John',
        'Doe',
        '5',
        '',
        10,
        'Male'
      );
      expect(errors.section).toBe('Section is required');
    });

    it('should return error for whitespace-only section', () => {
      const errors = validateStudentForm(
        'John',
        'Doe',
        '5',
        '   ',
        10,
        'Male'
      );
      expect(errors.section).toBe('Section is required');
    });

    it('should accept valid section', () => {
      const errors = validateStudentForm(
        'John',
        'Doe',
        '5',
        'A',
        10,
        'Male'
      );
      expect(errors.section).toBeUndefined();
    });
  });

  describe('Age validation (now required)', () => {
    it('should return error for null age', () => {
      const errors = validateStudentForm(
        'John',
        'Doe',
        '5',
        'A',
        null,
        'Male'
      );
      expect(errors.age).toBe('Age is required');
    });

    it('should return error for undefined age', () => {
      const errors = validateStudentForm(
        'John',
        'Doe',
        '5',
        'A',
        undefined,
        'Male'
      );
      expect(errors.age).toBe('Age is required');
    });

    it('should return error for empty string age', () => {
      const errors = validateStudentForm(
        'John',
        'Doe',
        '5',
        'A',
        '',
        'Male'
      );
      expect(errors.age).toBe('Age is required');
    });

    it('should return error for age below minimum (3)', () => {
      const errors = validateStudentForm(
        'John',
        'Doe',
        '5',
        'A',
        2,
        'Male'
      );
      expect(errors.age).toBe('Age must be between 3 and 18');
    });

    it('should return error for age above maximum (18)', () => {
      const errors = validateStudentForm(
        'John',
        'Doe',
        '5',
        'A',
        19,
        'Male'
      );
      expect(errors.age).toBe('Age must be between 3 and 18');
    });

    it('should accept minimum valid age (3)', () => {
      const errors = validateStudentForm(
        'John',
        'Doe',
        'K',
        'A',
        3,
        'Male'
      );
      expect(errors.age).toBeUndefined();
    });

    it('should accept maximum valid age (18)', () => {
      const errors = validateStudentForm(
        'John',
        'Doe',
        '12',
        'A',
        18,
        'Male'
      );
      expect(errors.age).toBeUndefined();
    });

    it('should accept age as string number', () => {
      const errors = validateStudentForm(
        'John',
        'Doe',
        '5',
        'A',
        '10',
        'Male'
      );
      expect(errors.age).toBeUndefined();
    });
  });

  describe('Sex validation (now required)', () => {
    it('should return error for empty sex', () => {
      const errors = validateStudentForm(
        'John',
        'Doe',
        '5',
        'A',
        10,
        ''
      );
      expect(errors.sex).toBe('Sex/Gender is required');
    });

    it('should return error for whitespace-only sex', () => {
      const errors = validateStudentForm(
        'John',
        'Doe',
        '5',
        'A',
        10,
        '   '
      );
      expect(errors.sex).toBe('Sex/Gender is required');
    });

    it('should return error for invalid sex value', () => {
      const errors = validateStudentForm(
        'John',
        'Doe',
        '5',
        'A',
        10,
        'Other'
      );
      expect(errors.sex).toBe('Please select Male or Female');
    });

    it('should accept Male as valid sex', () => {
      const errors = validateStudentForm(
        'John',
        'Doe',
        '5',
        'A',
        10,
        'Male'
      );
      expect(errors.sex).toBeUndefined();
    });

    it('should accept Female as valid sex', () => {
      const errors = validateStudentForm(
        'Jane',
        'Doe',
        '5',
        'A',
        10,
        'Female'
      );
      expect(errors.sex).toBeUndefined();
    });
  });

  describe('Multiple validation errors', () => {
    it('should return all errors for completely invalid form', () => {
      const errors = validateStudentForm(
        '',
        '',
        '',
        '',
        null,
        ''
      );
      expect(errors.first_name).toBe('Name is required');
      expect(errors.last_name).toBe('Name is required');
      expect(errors.grade_level).toBe('Year level is required');
      expect(errors.section).toBe('Section is required');
      expect(errors.age).toBe('Age is required');
      expect(errors.sex).toBe('Sex/Gender is required');
    });

    it('should return multiple specific errors', () => {
      const errors = validateStudentForm(
        'John123',
        'Doe',
        '',
        '',
        2,
        'Invalid'
      );
      expect(errors.first_name).toBeDefined();
      expect(errors.grade_level).toBe('Year level is required');
      expect(errors.section).toBe('Section is required');
      expect(errors.age).toBe('Age must be between 3 and 18');
      expect(errors.sex).toBe('Please select Male or Female');
    });
  });
});
