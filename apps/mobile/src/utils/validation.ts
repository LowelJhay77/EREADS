/**
 * Validation utilities for form inputs
 */

/**
 * Validate email format
 */
export const isValidEmail = (email: string): boolean => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email.trim());
};

/**
 * Validate password strength
 * Requires at least 6 characters
 */
export const isValidPassword = (password: string): boolean => {
  return password.length >= 6;
};

/**
 * Calculate password strength
 * Returns 'weak', 'average', or 'strong' based on password characteristics
 */
export const calculatePasswordStrength = (password: string): 'weak' | 'average' | 'strong' => {
  const hasLowerCase = /[a-z]/.test(password);
  const hasUpperCase = /[A-Z]/.test(password);
  const hasNumbers = /\d/.test(password);
  const hasSpecialChars = /[!@#$%^&*(),.?":{}|<>]/.test(password);
  const isLongEnough = password.length >= 8;
  const hasMixedCase = hasLowerCase && hasUpperCase;
  const hasLettersAndNumbers = (hasLowerCase || hasUpperCase) && hasNumbers;

  // Weak: < 8 characters OR only lowercase OR only numbers
  if (!isLongEnough) {
    return 'weak';
  }
  
  // Only lowercase letters (and possibly spaces/special chars but no uppercase or numbers)
  if (hasLowerCase && !hasUpperCase && !hasNumbers) {
    return 'weak';
  }
  
  // Only numbers (and possibly spaces/special chars but no letters)
  if (hasNumbers && !hasLowerCase && !hasUpperCase) {
    return 'weak';
  }

  // Strong: 8+ characters AND mixed case AND numbers AND special chars
  if (isLongEnough && hasMixedCase && hasNumbers && hasSpecialChars) {
    return 'strong';
  }

  // Average: 8+ characters AND (mixed case OR numbers + letters)
  return 'average';
};

/**
 * Validate passcode format
 * Should be exactly 4 digits
 */
export const isValidPasscode = (passcode: string): boolean => {
  return /^\d{4}$/.test(passcode);
};

/**
 * Validate required field (not empty)
 */
export const isRequired = (value: string): boolean => {
  return value.trim().length > 0;
};

/**
 * Validate student ID format
 * Should be alphanumeric and not empty
 */
export const isValidStudentId = (studentId: string): boolean => {
  const trimmed = studentId.trim();
  return trimmed.length > 0 && /^[a-zA-Z0-9-_]+$/.test(trimmed);
};

/**
 * Validate year level
 * Should be a valid grade level (e.g., "1", "2", "K", "Prep")
 */
export const isValidYearLevel = (yearLevel: string): boolean => {
  const trimmed = yearLevel.trim();
  return trimmed.length > 0;
};

/**
 * Validate age
 * Should be a positive number between 3 and 18
 */
export const isValidAge = (age: number | string): boolean => {
  const ageNum = typeof age === 'string' ? parseInt(age, 10) : age;
  return !isNaN(ageNum) && ageNum >= 3 && ageNum <= 18;
};

/**
 * Validate student name
 * Should contain only letters, spaces, hyphens, and apostrophes
 */
export const isValidName = (name: string): boolean => {
  const trimmed = name.trim();
  return trimmed.length > 0 && /^[a-zA-Z\s'-]+$/.test(trimmed);
};

/**
 * Validate middle initial
 * Should be 1-2 alphabetic characters or empty
 */
export const isValidMiddleInitial = (initial: string | undefined): boolean => {
  if (!initial || initial.trim() === '') {
    return true; // Optional field
  }
  const trimmed = initial.trim();
  return (trimmed.length === 1 || trimmed.length === 2) && /^[a-zA-Z]+$/.test(trimmed);
};

/**
 * Validate suffix
 * Should be one of the allowed values or null/undefined
 */
export const isValidSuffix = (suffix: string | null | undefined): boolean => {
  if (!suffix || suffix === 'None') {
    return true; // Optional field
  }
  return suffix === 'Jr.' || suffix === 'Sr.' || suffix === 'III';
};

/**
 * Get validation error message for email
 */
export const getEmailError = (email: string): string | null => {
  if (!isRequired(email)) {
    return 'Email is required';
  }
  if (!isValidEmail(email)) {
    return 'Please enter a valid email address';
  }
  return null;
};

/**
 * Get validation error message for password
 */
export const getPasswordError = (password: string): string | null => {
  if (!isRequired(password)) {
    return 'Password is required';
  }
  if (!isValidPassword(password)) {
    return 'Password must be at least 6 characters';
  }
  return null;
};

/**
 * Get validation error message for passcode
 */
export const getPasscodeError = (passcode: string): string | null => {
  if (!isRequired(passcode)) {
    return 'Passcode is required';
  }
  if (!isValidPasscode(passcode)) {
    return 'Passcode must be exactly 4 digits';
  }
  return null;
};

/**
 * Get validation error message for student name
 */
export const getNameError = (name: string): string | null => {
  if (!isRequired(name)) {
    return 'Name is required';
  }
  if (!isValidName(name)) {
    return 'Name can only contain letters, spaces, hyphens, and apostrophes';
  }
  return null;
};

/**
 * Get validation error message for student ID
 */
export const getStudentIdError = (studentId: string): string | null => {
  if (!isRequired(studentId)) {
    return 'Student ID is required';
  }
  if (!isValidStudentId(studentId)) {
    return 'Student ID can only contain letters, numbers, hyphens, and underscores';
  }
  return null;
};

/**
 * Get validation error message for year level
 */
export const getYearLevelError = (yearLevel: string): string | null => {
  if (!isRequired(yearLevel)) {
    return 'Year level is required';
  }
  if (!isValidYearLevel(yearLevel)) {
    return 'Please enter a valid year level';
  }
  return null;
};

/**
 * Get validation error message for age
 */
export const getAgeError = (age: number | string | null | undefined): string | null => {
  if (age === null || age === undefined || age === '') {
    return null; // Age is optional
  }
  if (!isValidAge(age)) {
    return 'Age must be between 3 and 18';
  }
  return null;
};

/**
 * Get validation error message for middle initial
 */
export const getMiddleInitialError = (initial: string | undefined): string | null => {
  if (!initial || initial.trim() === '') {
    return null; // Optional field
  }
  if (!isValidMiddleInitial(initial)) {
    return 'Middle initial must be 1-2 letters';
  }
  return null;
};

/**
 * Get validation error message for suffix
 */
export const getSuffixError = (suffix: string | null | undefined): string | null => {
  if (!suffix || suffix === 'None') {
    return null; // Optional field
  }
  if (!isValidSuffix(suffix)) {
    return 'Suffix must be Jr., Sr., or III';
  }
  return null;
};

/**
 * Validate login form
 */
export interface LoginFormErrors {
  email?: string;
  password?: string;
}

export const validateLoginForm = (email: string, password: string): LoginFormErrors => {
  const errors: LoginFormErrors = {};

  const emailError = getEmailError(email);
  if (emailError) {
    errors.email = emailError;
  }

  const passwordError = getPasswordError(password);
  if (passwordError) {
    errors.password = passwordError;
  }

  return errors;
};

/**
 * Validate sign-up form
 */
export interface SignUpFormErrors {
  email?: string;
  password?: string;
  confirmPassword?: string;
  firstName?: string;
  lastName?: string;
  middleInitial?: string;
  passcode?: string;
  /** @deprecated Use firstName, lastName, and middleInitial instead */
  fullName?: string;
}

export const validateSignUpForm = (
  email: string,
  password: string,
  confirmPassword: string,
  fullName: string
): SignUpFormErrors => {
  const errors: SignUpFormErrors = {};

  const emailError = getEmailError(email);
  if (emailError) {
    errors.email = emailError;
  }

  const passwordError = getPasswordError(password);
  if (passwordError) {
    errors.password = passwordError;
  }

  if (!isRequired(confirmPassword)) {
    errors.confirmPassword = 'Please confirm your password';
  } else if (password !== confirmPassword) {
    errors.confirmPassword = 'Passwords do not match';
  }

  const nameError = getNameError(fullName);
  if (nameError) {
    errors.fullName = nameError;
  }

  return errors;
};

/**
 * Validate sign-up form with structured name fields
 */
export const validateSignUpFormStructured = (
  email: string,
  password: string,
  confirmPassword: string,
  firstName: string,
  lastName: string,
  middleInitial: string | undefined,
  passcode: string
): SignUpFormErrors => {
  const errors: SignUpFormErrors = {};

  const emailError = getEmailError(email);
  if (emailError) {
    errors.email = emailError;
  }

  const passwordError = getPasswordError(password);
  if (passwordError) {
    errors.password = passwordError;
  }

  if (!isRequired(confirmPassword)) {
    errors.confirmPassword = 'Please confirm your password';
  } else if (password !== confirmPassword) {
    errors.confirmPassword = 'Passwords do not match';
  }

  const firstNameError = getNameError(firstName);
  if (firstNameError) {
    errors.firstName = firstNameError;
  }

  const lastNameError = getNameError(lastName);
  if (lastNameError) {
    errors.lastName = lastNameError;
  }

  const middleInitialError = getMiddleInitialError(middleInitial);
  if (middleInitialError) {
    errors.middleInitial = middleInitialError;
  }

  const passcodeError = getPasscodeError(passcode);
  if (passcodeError) {
    errors.passcode = passcodeError;
  }

  return errors;
};

/**
 * Validate student form
 */
export interface StudentFormErrors {
  first_name?: string;
  middle_initial?: string;
  last_name?: string;
  suffix?: string;
  grade_level?: string;
  section?: string;
  age?: string;
  sex?: string;
}

export const validateStudentForm = (
  firstName: string,
  lastName: string,
  gradeLevel: string,
  section: string,
  age: number | string | null | undefined,
  sex: string,
  middleInitial?: string,
  suffix?: string | null
): StudentFormErrors => {
  const errors: StudentFormErrors = {};

  const firstNameError = getNameError(firstName);
  if (firstNameError) {
    errors.first_name = firstNameError;
  }

  const middleInitialError = getMiddleInitialError(middleInitial);
  if (middleInitialError) {
    errors.middle_initial = middleInitialError;
  }

  const lastNameError = getNameError(lastName);
  if (lastNameError) {
    errors.last_name = lastNameError;
  }

  const suffixError = getSuffixError(suffix);
  if (suffixError) {
    errors.suffix = suffixError;
  }

  const gradeLevelError = getYearLevelError(gradeLevel);
  if (gradeLevelError) {
    errors.grade_level = gradeLevelError;
  }

  // Section is now required
  if (!isRequired(section)) {
    errors.section = 'Section is required';
  }

  // Age is now required
  if (age === null || age === undefined || age === '') {
    errors.age = 'Age is required';
  } else {
    const ageError = getAgeError(age);
    if (ageError) {
      errors.age = ageError;
    }
  }

  // Sex is required
  if (!isRequired(sex)) {
    errors.sex = 'Sex/Gender is required';
  } else if (sex !== 'Male' && sex !== 'Female') {
    errors.sex = 'Please select Male or Female';
  }

  return errors;
};
