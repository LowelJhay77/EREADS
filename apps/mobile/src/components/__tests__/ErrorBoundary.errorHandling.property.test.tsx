/**
 * Property-Based Tests for Error Boundary
 * 
 * **Feature: expo-go-stability-fixes, Property 7: Errors don't crash the app**
 * **Validates: Requirements 2.5**
 * 
 * Tests that errors in components are caught by ErrorBoundary and don't crash the app
 */

import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { Text, View } from 'react-native';
import fc from 'fast-check';
import ErrorBoundary from '../ErrorBoundary';

// Component that throws an error
const ThrowingComponent: React.FC<{ errorMessage: string }> = ({ errorMessage }) => {
  throw new Error(errorMessage);
};

// Component that renders successfully
const SafeComponent: React.FC<{ text: string }> = ({ text }) => {
  return <Text testID="safe-component">{text}</Text>;
};

describe('ErrorBoundary - Property 7: Errors don\'t crash the app', () => {
  // Suppress console.error for these tests since we're intentionally throwing errors
  const originalError = console.error;
  beforeAll(() => {
    console.error = jest.fn();
  });
  afterAll(() => {
    console.error = originalError;
  });

  it('should catch any error and display fallback UI without crashing', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 100 }), // Random error messages
        (errorMessage) => {
          // Render component that throws error inside ErrorBoundary
          const { getByText, queryByText } = render(
            <ErrorBoundary>
              <ThrowingComponent errorMessage={errorMessage} />
            </ErrorBoundary>
          );

          // Verify fallback UI is displayed
          expect(getByText('Something went wrong')).toBeTruthy();
          
          // Verify error message is shown (or default message)
          const displayedMessage = errorMessage || 'An unexpected error occurred';
          expect(getByText(displayedMessage)).toBeTruthy();
          
          // Verify "Try Again" button is present
          expect(getByText('Try Again')).toBeTruthy();
          
          // Most importantly: the test didn't crash!
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should not interfere with components that don\'t throw errors', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 100 }), // Random text content
        (text) => {
          // Render safe component inside ErrorBoundary
          const { getByTestId, queryByText } = render(
            <ErrorBoundary>
              <SafeComponent text={text} />
            </ErrorBoundary>
          );

          // Verify component renders normally
          expect(getByTestId('safe-component')).toBeTruthy();
          expect(getByTestId('safe-component').props.children).toBe(text);
          
          // Verify no error UI is shown
          expect(queryByText('Something went wrong')).toBeNull();
          expect(queryByText('Try Again')).toBeNull();
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle errors in nested components', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 100 }),
        fc.nat({ max: 5 }), // Nesting depth
        (errorMessage, depth) => {
          // Create nested component structure
          let NestedComponent: React.FC = () => <ThrowingComponent errorMessage={errorMessage} />;
          
          for (let i = 0; i < depth; i++) {
            const CurrentComponent = NestedComponent;
            NestedComponent = () => (
              <View>
                <CurrentComponent />
              </View>
            );
          }

          // Render nested structure inside ErrorBoundary
          const { getByText } = render(
            <ErrorBoundary>
              <NestedComponent />
            </ErrorBoundary>
          );

          // Verify error is caught regardless of nesting depth
          expect(getByText('Something went wrong')).toBeTruthy();
          expect(getByText('Try Again')).toBeTruthy();
          
          return true;
        }
      ),
      { numRuns: 50 }
    );
  });

  it('should call onError callback when error occurs', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 100 }),
        (errorMessage) => {
          const onError = jest.fn();

          // Render component that throws error
          render(
            <ErrorBoundary onError={onError}>
              <ThrowingComponent errorMessage={errorMessage} />
            </ErrorBoundary>
          );

          // Verify onError was called
          expect(onError).toHaveBeenCalledTimes(1);
          
          // Verify error object was passed
          const [error] = onError.mock.calls[0];
          expect(error).toBeInstanceOf(Error);
          expect(error.message).toBe(errorMessage);
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle multiple different error types gracefully', () => {
    fc.assert(
      fc.property(
        fc.oneof(
          fc.string().map(msg => new Error(msg)),
          fc.string().map(msg => new TypeError(msg)),
          fc.string().map(msg => new RangeError(msg)),
          fc.constant(new Error()), // Error with no message
        ),
        (error) => {
          const ThrowingWithError: React.FC = () => {
            throw error;
          };

          const { getByText } = render(
            <ErrorBoundary>
              <ThrowingWithError />
            </ErrorBoundary>
          );

          // Verify fallback UI is always displayed
          expect(getByText('Something went wrong')).toBeTruthy();
          expect(getByText('Try Again')).toBeTruthy();
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });
});
