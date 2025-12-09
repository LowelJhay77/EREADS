import { validateSignUpForm, SignUpFormErrors } from '../validation';

describe('validateSignUpForm', () => {
  it('should return no errors for valid sign-up form', () => {
    const errors = validateSignUpForm(
      'teacher@school.com',
      'password123',
      'password123',
      'John Doe'
    );
    expect(Object.keys(errors).length).toBe(0);
  });

  it('should return error for invalid email', () => {
    const errors = validateSignUpForm(
      'invalid-email',
      'password123',
      'password123',
      'John Doe'
    );
    expect(errors.email).toBeDefined();
  });

  it('should return error for empty email', () => {
    const errors = validateSignUpForm(
      '',
      'password123',
      'password123',
      'John Doe'
    );
    expect(errors.email).toBe('Email is required');
  });

  it('should return error for short password', () => {
    const errors = validateSignUpForm(
      'teacher@school.com',
      '12345',
      '12345',
      'John Doe'
    );
    expect(errors.password).toBe('Password must be at least 6 characters');
  });

  it('should return error for empty password', () => {
    const errors = validateSignUpForm(
      'teacher@school.com',
      '',
      '',
      'John Doe'
    );
    expect(errors.password).toBe('Password is required');
  });

  it('should return error when passwords do not match', () => {
    const errors = validateSignUpForm(
      'teacher@school.com',
      'password123',
      'password456',
      'John Doe'
    );
    expect(errors.confirmPassword).toBe('Passwords do not match');
  });

  it('should return error for empty confirm password', () => {
    const errors = validateSignUpForm(
      'teacher@school.com',
      'password123',
      '',
      'John Doe'
    );
    expect(errors.confirmPassword).toBe('Please confirm your password');
  });

  it('should return error for empty full name', () => {
    const errors = validateSignUpForm(
      'teacher@school.com',
      'password123',
      'password123',
      ''
    );
    expect(errors.fullName).toBe('Name is required');
  });

  it('should return error for invalid full name with numbers', () => {
    const errors = validateSignUpForm(
      'teacher@school.com',
      'password123',
      'password123',
      'John123'
    );
    expect(errors.fullName).toBeDefined();
  });

  it('should accept full name with hyphens and apostrophes', () => {
    const errors = validateSignUpForm(
      'teacher@school.com',
      'password123',
      'password123',
      "Mary-Jane O'Connor"
    );
    expect(Object.keys(errors).length).toBe(0);
  });

  it('should return multiple errors for completely invalid form', () => {
    const errors = validateSignUpForm(
      'invalid',
      '123',
      '456',
      ''
    );
    expect(errors.email).toBeDefined();
    expect(errors.password).toBeDefined();
    expect(errors.confirmPassword).toBeDefined();
    expect(errors.fullName).toBeDefined();
  });
});
