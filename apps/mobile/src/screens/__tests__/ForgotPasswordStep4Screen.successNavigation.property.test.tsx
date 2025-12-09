/**
 * **Feature: secure-auth-flow, Property 16: Success step navigates to login**
 * **Validates: Requirements 7.4**
 * 
 * Property: For any user on Step 4, clicking "Back to Sign In" should navigate to the login page
 */

import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import fc from 'fast-check';
import ForgotPasswordStep4Screen from '../ForgotPasswordStep4Screen';

describe('Property: Success step navigates to login', () => {
  it('should always call onBackToSignIn when button is pressed', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 100 }), // Number of times to test
        (testIteration) => {
          // Create a mock navigation handler
          const mockOnBackToSignIn = jest.fn();

          // Render the component
          const { getByText } = render(
            <ForgotPasswordStep4Screen onBackToSignIn={mockOnBackToSignIn} />
          );

          // Find and press the "Back to Sign In" button
          const backButton = getByText('Back to Sign In');
          fireEvent.press(backButton);

          // Verify navigation was called
          expect(mockOnBackToSignIn).toHaveBeenCalledTimes(1);

          // Clean up
          jest.clearAllMocks();

          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should display success message and icon for all renders', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 100 }), // Number of times to test
        (testIteration) => {
          const mockOnBackToSignIn = jest.fn();

          // Render the component
          const { getByText } = render(
            <ForgotPasswordStep4Screen onBackToSignIn={mockOnBackToSignIn} />
          );

          // Verify success message is displayed
          expect(getByText('Password successfully changed!')).toBeTruthy();
          expect(getByText('You can now sign in with your new password')).toBeTruthy();
          expect(getByText('Back to Sign In')).toBeTruthy();

          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should only allow navigation to login page (no other navigation options)', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 100 }), // Number of times to test
        (testIteration) => {
          const mockOnBackToSignIn = jest.fn();

          // Render the component
          const { queryByText } = render(
            <ForgotPasswordStep4Screen onBackToSignIn={mockOnBackToSignIn} />
          );

          // Verify there are no other navigation options
          // (e.g., no "Next", "Continue", "Skip", etc.)
          expect(queryByText('Next')).toBeFalsy();
          expect(queryByText('Continue')).toBeFalsy();
          expect(queryByText('Skip')).toBeFalsy();
          expect(queryByText('Back')).toBeFalsy();
          expect(queryByText('Previous')).toBeFalsy();

          // Only "Back to Sign In" should be present
          expect(queryByText('Back to Sign In')).toBeTruthy();

          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle multiple button presses correctly', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 10 }), // Number of button presses
        (numPresses) => {
          const mockOnBackToSignIn = jest.fn();

          // Render the component
          const { getByText } = render(
            <ForgotPasswordStep4Screen onBackToSignIn={mockOnBackToSignIn} />
          );

          const backButton = getByText('Back to Sign In');

          // Press the button multiple times
          for (let i = 0; i < numPresses; i++) {
            fireEvent.press(backButton);
          }

          // Verify navigation was called the correct number of times
          expect(mockOnBackToSignIn).toHaveBeenCalledTimes(numPresses);

          // Clean up
          jest.clearAllMocks();

          return true;
        }
      ),
      { numRuns: 100 }
    );
  });
});
