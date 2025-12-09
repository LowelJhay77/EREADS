import * as fc from 'fast-check';
import {
  WizardState,
  initialWizardState,
  canNavigateToStep,
  transitionToStep,
  unlockStep2,
  unlockStep3,
  unlockStep4,
} from '../wizardHelpers';

/**
 * Feature: secure-auth-flow, Property 17: Wizard enforces sequential progression
 * 
 * For any wizard step N, the system should not allow navigation to step N+1 
 * without completing the required action for step N (sending OTP, verifying OTP, 
 * or resetting password)
 * 
 * Validates: Requirements 8.1, 8.2, 8.3
 */
describe('Property 17: Wizard enforces sequential progression', () => {
  // Generator for 6-digit OTP
  const otpGen = fc.integer({ min: 0, max: 999999 }).map(n => n.toString().padStart(6, '0'));

  it('should not allow navigation from step 1 to step 2 without unlocking', () => {
    fc.assert(
      fc.property(
        fc.constant(initialWizardState),
        (state: WizardState) => {
          // Property: Cannot navigate to step 2 without sending OTP
          expect(state.canProceedToStep2).toBe(false);
          expect(canNavigateToStep(state, 2)).toBe(false);
          
          // Attempting to transition should not change state
          const newState = transitionToStep(state, 2);
          expect(newState.currentStep).toBe(1);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should not allow navigation from step 2 to step 3 without unlocking', () => {
    fc.assert(
      fc.property(
        fc.emailAddress(),
        (email: string) => {
          // Create state at step 2 but without step 3 unlocked
          const state: WizardState = {
            ...initialWizardState,
            currentStep: 2,
            email,
            canProceedToStep2: true,
            canProceedToStep3: false,
          };

          // Property: Cannot navigate to step 3 without verifying OTP
          expect(canNavigateToStep(state, 3)).toBe(false);
          
          // Attempting to transition should not change state
          const newState = transitionToStep(state, 3);
          expect(newState.currentStep).toBe(2);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should not allow navigation from step 3 to step 4 without unlocking', () => {
    fc.assert(
      fc.property(
        fc.emailAddress(),
        otpGen,
        (email: string, otp: string) => {
          // Create state at step 3 but without step 4 unlocked
          const state: WizardState = {
            ...initialWizardState,
            currentStep: 3,
            email,
            otp,
            canProceedToStep2: true,
            canProceedToStep3: true,
            canProceedToStep4: false,
          };

          // Property: Cannot navigate to step 4 without resetting password
          expect(canNavigateToStep(state, 4)).toBe(false);
          
          // Attempting to transition should not change state
          const newState = transitionToStep(state, 4);
          expect(newState.currentStep).toBe(3);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should allow navigation to step 2 after unlocking', () => {
    fc.assert(
      fc.property(
        fc.emailAddress(),
        (email: string) => {
          // Start at step 1
          const state = initialWizardState;
          
          // Unlock step 2 (simulating OTP sent)
          const unlockedState = unlockStep2(state, email);

          // Property: After unlocking, can navigate to step 2
          expect(unlockedState.canProceedToStep2).toBe(true);
          expect(unlockedState.currentStep).toBe(2);
          expect(unlockedState.email).toBe(email);
          expect(canNavigateToStep(unlockedState, 2)).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should allow navigation to step 3 after unlocking', () => {
    fc.assert(
      fc.property(
        fc.emailAddress(),
        otpGen,
        (email: string, otp: string) => {
          // Start at step 2 with step 2 unlocked
          const state: WizardState = {
            ...initialWizardState,
            currentStep: 2,
            email,
            canProceedToStep2: true,
          };
          
          // Unlock step 3 (simulating OTP verified)
          const unlockedState = unlockStep3(state, otp);

          // Property: After unlocking, can navigate to step 3
          expect(unlockedState.canProceedToStep3).toBe(true);
          expect(unlockedState.currentStep).toBe(3);
          expect(unlockedState.otp).toBe(otp);
          expect(canNavigateToStep(unlockedState, 3)).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should allow navigation to step 4 after unlocking', () => {
    fc.assert(
      fc.property(
        fc.emailAddress(),
        otpGen,
        (email: string, otp: string) => {
          // Start at step 3 with steps 2 and 3 unlocked
          const state: WizardState = {
            ...initialWizardState,
            currentStep: 3,
            email,
            otp,
            canProceedToStep2: true,
            canProceedToStep3: true,
          };
          
          // Unlock step 4 (simulating password reset)
          const unlockedState = unlockStep4(state);

          // Property: After unlocking, can navigate to step 4
          expect(unlockedState.canProceedToStep4).toBe(true);
          expect(unlockedState.currentStep).toBe(4);
          expect(canNavigateToStep(unlockedState, 4)).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should not allow skipping steps even with multiple unlocks', () => {
    fc.assert(
      fc.property(
        fc.constant(initialWizardState),
        (state: WizardState) => {
          // Property: Cannot jump from step 1 to step 3 or 4
          expect(canNavigateToStep(state, 3)).toBe(false);
          expect(canNavigateToStep(state, 4)).toBe(false);
          
          // Even if we manually set canProceedToStep3, we still can't navigate
          // because we're not on step 2
          const manualState: WizardState = {
            ...state,
            canProceedToStep3: true,
          };
          expect(canNavigateToStep(manualState, 3)).toBe(false);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should enforce sequential progression through all steps', () => {
    fc.assert(
      fc.property(
        fc.emailAddress(),
        otpGen,
        (email: string, otp: string) => {
          // Start at step 1
          let state = initialWizardState;
          expect(state.currentStep).toBe(1);

          // Cannot go to step 2 yet
          expect(canNavigateToStep(state, 2)).toBe(false);

          // Unlock and go to step 2
          state = unlockStep2(state, email);
          expect(state.currentStep).toBe(2);
          expect(canNavigateToStep(state, 2)).toBe(true);

          // Cannot go to step 3 yet
          expect(canNavigateToStep(state, 3)).toBe(false);

          // Unlock and go to step 3
          state = unlockStep3(state, otp);
          expect(state.currentStep).toBe(3);
          expect(canNavigateToStep(state, 3)).toBe(true);

          // Cannot go to step 4 yet
          expect(canNavigateToStep(state, 4)).toBe(false);

          // Unlock and go to step 4
          state = unlockStep4(state);
          expect(state.currentStep).toBe(4);
          expect(canNavigateToStep(state, 4)).toBe(true);

          // Property: Sequential progression enforced at each step
          expect(state.canProceedToStep2).toBe(true);
          expect(state.canProceedToStep3).toBe(true);
          expect(state.canProceedToStep4).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });
});
