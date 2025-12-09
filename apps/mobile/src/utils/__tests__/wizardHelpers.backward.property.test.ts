import * as fc from 'fast-check';
import {
  WizardState,
  initialWizardState,
  canNavigateToStep,
  canGoBack,
  goToPreviousStep,
  unlockStep2,
  unlockStep3,
  unlockStep4,
} from '../wizardHelpers';

/**
 * Feature: secure-auth-flow, Property 18: Wizard allows backward navigation
 * 
 * For any wizard step N where N > 1, the system should allow navigation back to step N-1
 * 
 * Validates: Requirements 8.5
 */
describe('Property 18: Wizard allows backward navigation', () => {
  // Generator for 6-digit OTP
  const otpGen = fc.integer({ min: 0, max: 999999 }).map(n => n.toString().padStart(6, '0'));

  it('should allow backward navigation from step 2 to step 1', () => {
    fc.assert(
      fc.property(
        fc.emailAddress(),
        (email: string) => {
          // Create state at step 2
          const state = unlockStep2(initialWizardState, email);
          expect(state.currentStep).toBe(2);

          // Property: Can navigate back to step 1
          expect(canGoBack(state)).toBe(true);
          expect(canNavigateToStep(state, 1)).toBe(true);

          // Navigate back
          const previousState = goToPreviousStep(state);
          expect(previousState.currentStep).toBe(1);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should allow backward navigation from step 3 to step 2', () => {
    fc.assert(
      fc.property(
        fc.emailAddress(),
        otpGen,
        (email: string, otp: string) => {
          // Create state at step 3
          let state = unlockStep2(initialWizardState, email);
          state = unlockStep3(state, otp);
          expect(state.currentStep).toBe(3);

          // Property: Can navigate back to step 2
          expect(canGoBack(state)).toBe(true);
          expect(canNavigateToStep(state, 2)).toBe(true);

          // Navigate back
          const previousState = goToPreviousStep(state);
          expect(previousState.currentStep).toBe(2);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should allow backward navigation from step 4 to step 3', () => {
    fc.assert(
      fc.property(
        fc.emailAddress(),
        otpGen,
        (email: string, otp: string) => {
          // Create state at step 4
          let state = unlockStep2(initialWizardState, email);
          state = unlockStep3(state, otp);
          state = unlockStep4(state);
          expect(state.currentStep).toBe(4);

          // Property: Can navigate back to step 3
          expect(canGoBack(state)).toBe(true);
          expect(canNavigateToStep(state, 3)).toBe(true);

          // Navigate back
          const previousState = goToPreviousStep(state);
          expect(previousState.currentStep).toBe(3);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should not allow backward navigation from step 1', () => {
    fc.assert(
      fc.property(
        fc.constant(initialWizardState),
        (state: WizardState) => {
          // Property: Cannot go back from step 1
          expect(state.currentStep).toBe(1);
          expect(canGoBack(state)).toBe(false);

          // Attempting to go back should not change state
          const previousState = goToPreviousStep(state);
          expect(previousState.currentStep).toBe(1);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should allow navigation to any previously visited step', () => {
    fc.assert(
      fc.property(
        fc.emailAddress(),
        otpGen,
        (email: string, otp: string) => {
          // Progress through all steps
          let state = unlockStep2(initialWizardState, email);
          state = unlockStep3(state, otp);
          state = unlockStep4(state);
          expect(state.currentStep).toBe(4);

          // Property: Can navigate back to any previous step
          expect(canNavigateToStep(state, 3)).toBe(true);
          expect(canNavigateToStep(state, 2)).toBe(true);
          expect(canNavigateToStep(state, 1)).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should preserve state when navigating backward', () => {
    fc.assert(
      fc.property(
        fc.emailAddress(),
        otpGen,
        (email: string, otp: string) => {
          // Progress to step 3
          let state = unlockStep2(initialWizardState, email);
          state = unlockStep3(state, otp);
          expect(state.currentStep).toBe(3);

          // Navigate back to step 2
          const backState = goToPreviousStep(state);
          expect(backState.currentStep).toBe(2);

          // Property: Email and OTP should be preserved
          expect(backState.email).toBe(email);
          expect(backState.otp).toBe(otp);
          expect(backState.canProceedToStep2).toBe(true);
          expect(backState.canProceedToStep3).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should allow multiple backward navigations', () => {
    fc.assert(
      fc.property(
        fc.emailAddress(),
        otpGen,
        (email: string, otp: string) => {
          // Progress to step 4
          let state = unlockStep2(initialWizardState, email);
          state = unlockStep3(state, otp);
          state = unlockStep4(state);
          expect(state.currentStep).toBe(4);

          // Navigate back multiple times
          state = goToPreviousStep(state); // 4 -> 3
          expect(state.currentStep).toBe(3);

          state = goToPreviousStep(state); // 3 -> 2
          expect(state.currentStep).toBe(2);

          state = goToPreviousStep(state); // 2 -> 1
          expect(state.currentStep).toBe(1);

          // Property: Should end up at step 1
          expect(state.currentStep).toBe(1);
          expect(canGoBack(state)).toBe(false);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should not allow backward navigation to steps that were never unlocked', () => {
    fc.assert(
      fc.property(
        fc.emailAddress(),
        (email: string) => {
          // Only unlock step 2, stay at step 2
          const state = unlockStep2(initialWizardState, email);
          expect(state.currentStep).toBe(2);

          // Property: Cannot navigate to step 3 (not unlocked)
          expect(canNavigateToStep(state, 3)).toBe(false);

          // But can navigate back to step 1
          expect(canNavigateToStep(state, 1)).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });
});
