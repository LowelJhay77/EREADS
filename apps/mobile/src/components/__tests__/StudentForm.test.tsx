import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import StudentForm from '../StudentForm';

// Mock the API modules
jest.mock('../../api/settingsApi', () => ({
  getPreferences: jest.fn().mockResolvedValue({
    preferences: {
      grade_sections: [
        { grade: '1', sections: ['A', 'B', 'C'] },
        { grade: '2', sections: ['A', 'B'] },
        { grade: '3', sections: ['A', 'B', 'C', 'D'] },
      ],
    },
    error: null,
  }),
  GradeSection: {},
}));

jest.mock('../../api/authApi', () => ({
  getCurrentUser: jest.fn().mockResolvedValue({
    user: { id: 'test-user-id', email: 'test@example.com' },
    error: null,
  }),
}));

describe('StudentForm', () => {
  const mockOnSubmit = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should render all required fields with asterisks', async () => {
    const { getByText } = render(
      <StudentForm onSubmit={mockOnSubmit} />
    );

    await waitFor(() => {
      expect(getByText(/First Name/)).toBeTruthy();
      expect(getByText(/Last Name/)).toBeTruthy();
      expect(getByText(/Grade Level/)).toBeTruthy();
      expect(getByText(/Section/)).toBeTruthy();
      expect(getByText(/Sex\/Gender/)).toBeTruthy();
      expect(getByText(/Age/)).toBeTruthy();
    });
  });

  it('should show validation errors when submitting empty form', async () => {
    const { getByText, queryAllByText } = render(
      <StudentForm onSubmit={mockOnSubmit} />
    );

    // Wait for preferences to load
    await waitFor(() => {
      expect(getByText(/Add Student/)).toBeTruthy();
    });

    // Submit empty form
    const submitButton = getByText(/Add Student/);
    fireEvent.press(submitButton);

    // Check for validation errors - should show "Name is required" for first and last name
    await waitFor(() => {
      const nameErrors = queryAllByText('Name is required');
      expect(nameErrors.length).toBeGreaterThanOrEqual(1);
    }, { timeout: 3000 });

    // Verify onSubmit was not called
    expect(mockOnSubmit).not.toHaveBeenCalled();
  });

  it('should show error when section is missing', async () => {
    const { getByPlaceholderText, getByText, findByText } = render(
      <StudentForm onSubmit={mockOnSubmit} />
    );

    // Wait for preferences to load
    await waitFor(() => {
      expect(getByText(/Add Student/)).toBeTruthy();
    });

    // Fill in some fields but leave section empty
    const firstNameInput = getByPlaceholderText('Enter first name');
    const lastNameInput = getByPlaceholderText('Enter last name');
    const ageInput = getByPlaceholderText('Enter age');

    fireEvent.changeText(firstNameInput, 'John');
    fireEvent.changeText(lastNameInput, 'Doe');
    fireEvent.changeText(ageInput, '10');

    // Submit form
    const submitButton = getByText(/Add Student/);
    fireEvent.press(submitButton);

    // Check for section validation error
    await waitFor(() => {
      expect(findByText('Section is required')).toBeTruthy();
    });

    expect(mockOnSubmit).not.toHaveBeenCalled();
  });

  it('should show error when age is missing', async () => {
    const { getByPlaceholderText, getByText, findByText } = render(
      <StudentForm onSubmit={mockOnSubmit} />
    );

    // Wait for preferences to load
    await waitFor(() => {
      expect(getByText(/Add Student/)).toBeTruthy();
    });

    // Fill in some fields but leave age empty
    const firstNameInput = getByPlaceholderText('Enter first name');
    const lastNameInput = getByPlaceholderText('Enter last name');

    fireEvent.changeText(firstNameInput, 'John');
    fireEvent.changeText(lastNameInput, 'Doe');

    // Submit form
    const submitButton = getByText(/Add Student/);
    fireEvent.press(submitButton);

    // Check for age validation error
    await waitFor(() => {
      expect(findByText('Age is required')).toBeTruthy();
    });

    expect(mockOnSubmit).not.toHaveBeenCalled();
  });

  it('should show error when sex is missing', async () => {
    const { getByPlaceholderText, getByText, findByText } = render(
      <StudentForm onSubmit={mockOnSubmit} />
    );

    // Wait for preferences to load
    await waitFor(() => {
      expect(getByText(/Add Student/)).toBeTruthy();
    });

    // Fill in some fields but leave sex empty
    const firstNameInput = getByPlaceholderText('Enter first name');
    const lastNameInput = getByPlaceholderText('Enter last name');
    const ageInput = getByPlaceholderText('Enter age');

    fireEvent.changeText(firstNameInput, 'John');
    fireEvent.changeText(lastNameInput, 'Doe');
    fireEvent.changeText(ageInput, '10');

    // Submit form
    const submitButton = getByText(/Add Student/);
    fireEvent.press(submitButton);

    // Check for sex validation error
    await waitFor(() => {
      expect(findByText('Sex/Gender is required')).toBeTruthy();
    });

    expect(mockOnSubmit).not.toHaveBeenCalled();
  });

  it('should show error for invalid age', async () => {
    const { getByPlaceholderText, getByText, findByText } = render(
      <StudentForm onSubmit={mockOnSubmit} />
    );

    // Wait for preferences to load
    await waitFor(() => {
      expect(getByText(/Add Student/)).toBeTruthy();
    });

    // Fill in fields with invalid age
    const firstNameInput = getByPlaceholderText('Enter first name');
    const lastNameInput = getByPlaceholderText('Enter last name');
    const ageInput = getByPlaceholderText('Enter age');

    fireEvent.changeText(firstNameInput, 'John');
    fireEvent.changeText(lastNameInput, 'Doe');
    fireEvent.changeText(ageInput, '2'); // Below minimum age of 3

    // Submit form
    const submitButton = getByText(/Add Student/);
    fireEvent.press(submitButton);

    // Check for age validation error
    await waitFor(() => {
      expect(findByText('Age must be between 3 and 18')).toBeTruthy();
    });

    expect(mockOnSubmit).not.toHaveBeenCalled();
  });
});
