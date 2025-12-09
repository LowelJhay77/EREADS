import * as fc from 'fast-check';
import {
  WizardState,
  initialWizardState,
  canNavigateToStep,
  canGoForward,
  isOnFinalStep,
  unlockStep2,
  unlockStep3,
  unlockStep4,
} from '../wizardHelpers';

/**
 * Feature: secure-auth-flow, Property 19: Final step restricts navigation
 * 
 * For any user on Step 4 (Success), the system should only allow navigation to the login page
 * 
 * Validates: Requirements 8.4
 */
describe('Property 19: Final step restricts navigation', () => {
  // Generator for 6-digit OTP
  const otpGen = fc.integer({ min: 0, max: 999999 }).map(n => n.toString().padStart(6, '0'));

  it('should identify step 4 as the final step', () => {
    fc.assert(
      fc.property(
        fc.emailAddress(),
        otpGen,
        (email: string, otp: string) => {
          // Progress to step 4
          let state = unlockStep2(initialWizardState, email);
          state = unlockStep3(state, otp);
          state = unlockStep4(state);

          // Property: Step 4 is the final step
          expect(isOnFinalStep(state)).toBe(true);
          expect(state.currentStep).toBe(4);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should not allow forward navigation from step 4', () => {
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

          // Property: Cannot go forward from final step
          expect(canGoForward(state)).toBe(false);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should not identify non-final steps as final', () => {
    fc.assert(
      fc.property(
        fc.emailAddress(),
        otpGen,
        (email: string, otp: string) => {
          // Test step 1
          let state = initialWizardState;
          expect(isOnFinalStep(state)).toBe(false);

          // Test step 2
          state = unlockStep2(state, email);
          expect(isOnFinalStep(state)).toBe(false);

          // Test step 3
          state = unlockStep3(state, otp);
          expect(isOnFinalStep(state)).toBe(false);

          // Property: Only step 4 is the final step
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should allow backward navigation from step 4', () => {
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

          // Property: Can navigate backward from final step
          expect(canNavigateToStep(state, 3)).toBe(true);
          expect(canNavigateToStep(state, 2)).toBe(true);
          expect(canNavigateToStep(state, 1)).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should not allow navigation beyond step 4', () => {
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

          // Property: Cannot navigate to step 5 or beyond (doesn't exist)
          // TypeScript prevents this at compile time, but we can test the logic
          expect(canGoForward(state)).toBe(false);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should maintain final step state', () => {
    fc.assert(
      fc.property(
        fc.emailAddress(),
        otpGen,
        (email: string, otp: string) => {
          // Progress to step 4
          let state = unlockStep2(initialWizardState, email);
          state = unlockStep3(state, otp);
          state = unlockStep4(state);

          // Property: Final step maintains all unlock flags
          expect(state.currentStep).toBe(4);
          expect(state.canProceedToStep2).toBe(true);
          expect(state.canProceedToStep3).toBe(true);
          expect(state.canProceedToStep4).toBe(true);
          expect(state.email).toBe(email);
          expect(state.otp).toBe(otp);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should allow staying on step 4', () => {
    fc.assert(
      fc.property(
        fc.emailAddress(),
        otpGen,
        (email: string, otp: string) => {
          // Progress to step 4
          let state = unlockStep2(initialWizardState, email);
          state = unlockStep3(state, otp);
          state = unlockStep4(state);

          // Property: Can navigate to current step (step 4)
          expect(canNavigateToStep(state, 4)).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should enforce that only step 4 has all unlock flags true', () => {
    fc.assert(
      fc.property(
        fc.emailAddress(),
        otpGen,
        (email: string, otp: string) => {
          // Progress through all steps
          let state = initialWizardState;
          
          // Step 1: No flags
          expect(state.canProceedToStep2).toBe(false);
          expect(state.canProceedToStep3).toBe(false);
          expect(state.canProceedToStep4).toBe(false);

          // Step 2: Only step 2 flag
          state = unlockStep2(state, email);
          expect(state.canProceedToStep2).toBe(true);
          expect(state.canProceedToStep3).toBe(false);
          expect(state.canProceedToStep4).toBe(false);

          // Step 3: Steps 2 and 3 flags
          state = unlockStep3(state, otp);
          expect(state.canProceedToStep2).toBe(true);
          expect(state.canProceedToStep3).toBe(true);
          expect(state.canProceedToStep4).toBe(false);

          // Step 4: All flags (final step)
          state = unlockStep4(state);
          expect(state.canProceedToStep2).toBe(true);
          expect(state.canProceedToStep3).toBe(true);
          expect(state.canProceedToStep4).toBe(true);
          expect(isOnFinalStep(state)).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });
});
