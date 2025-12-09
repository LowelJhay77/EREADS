/**
 * Wizard State Management Utilities
 * 
 * Provides state management and navigation logic for the password reset wizard.
 * Enforces sequential progression through wizard steps while allowing backward navigation.
 */

/**
 * Wizard state interface
 */
export interface WizardState {
  currentStep: 1 | 2 | 3 | 4;
  email: string;
  otp: string;
  canProceedToStep2: boolean;
  canProceedToStep3: boolean;
  canProceedToStep4: boolean;
}

/**
 * Initial wizard state
 */
export const initialWizardState: WizardState = {
  currentStep: 1,
  email: '',
  otp: '',
  canProceedToStep2: false,
  canProceedToStep3: false,
  canProceedToStep4: false,
};

/**
 * Step progression guard function
 * Validates whether navigation to a target step is allowed based on current state
 * 
 * @param state - Current wizard state
 * @param targetStep - Step number to navigate to (1-4)
 * @returns true if navigation is allowed, false otherwise
 */
export const canNavigateToStep = (
  state: WizardState,
  targetStep: 1 | 2 | 3 | 4
): boolean => {
  // Always allow navigation to step 1
  if (targetStep === 1) {
    return true;
  }

  // Allow backward navigation to any previous step that has been unlocked
  if (targetStep < state.currentStep) {
    // Check if the target step was previously unlocked
    switch (targetStep) {
      case 2:
        return state.canProceedToStep2;
      case 3:
        return state.canProceedToStep3;
      case 4:
        return state.canProceedToStep4;
      default:
        return true;
    }
  }

  // For forward navigation, enforce sequential progression
  // Can only navigate to the immediately next step, and only if it's unlocked
  if (targetStep > state.currentStep) {
    // Must be navigating to the next step (no skipping)
    if (targetStep !== state.currentStep + 1) {
      return false;
    }
    
    // Check if the next step is unlocked
    switch (targetStep) {
      case 2:
        return state.canProceedToStep2;
      case 3:
        return state.canProceedToStep3;
      case 4:
        return state.canProceedToStep4;
      default:
        return false;
    }
  }

  // Same step - always allowed
  return true;
};

/**
 * Validates sequential progression
 * Ensures user cannot skip steps in the wizard
 * 
 * @param state - Current wizard state
 * @param targetStep - Step number to navigate to (1-4)
 * @returns true if the navigation follows sequential rules
 */
export const isSequentialProgression = (
  state: WizardState,
  targetStep: 1 | 2 | 3 | 4
): boolean => {
  // Backward navigation is always sequential
  if (targetStep <= state.currentStep) {
    return true;
  }

  // Forward navigation must be to the next step only
  return targetStep === state.currentStep + 1;
};

/**
 * Transition to a new step
 * Updates the wizard state to move to a new step if allowed
 * 
 * @param state - Current wizard state
 * @param targetStep - Step number to navigate to (1-4)
 * @returns Updated wizard state, or original state if navigation not allowed
 */
export const transitionToStep = (
  state: WizardState,
  targetStep: 1 | 2 | 3 | 4
): WizardState => {
  // Check if navigation is allowed
  if (!canNavigateToStep(state, targetStep)) {
    return state;
  }

  // Update the current step
  return {
    ...state,
    currentStep: targetStep,
  };
};

/**
 * Unlock step 2 (OTP Verification)
 * Called after successfully sending OTP
 * 
 * @param state - Current wizard state
 * @param email - Email address where OTP was sent
 * @returns Updated wizard state with step 2 unlocked
 */
export const unlockStep2 = (state: WizardState, email: string): WizardState => {
  return {
    ...state,
    email,
    canProceedToStep2: true,
    currentStep: 2,
  };
};

/**
 * Unlock step 3 (Reset Password)
 * Called after successfully verifying OTP
 * 
 * @param state - Current wizard state
 * @param otp - Verified OTP code
 * @returns Updated wizard state with step 3 unlocked
 */
export const unlockStep3 = (state: WizardState, otp: string): WizardState => {
  return {
    ...state,
    otp,
    canProceedToStep3: true,
    currentStep: 3,
  };
};

/**
 * Unlock step 4 (Success)
 * Called after successfully resetting password
 * 
 * @param state - Current wizard state
 * @returns Updated wizard state with step 4 unlocked
 */
export const unlockStep4 = (state: WizardState): WizardState => {
  return {
    ...state,
    canProceedToStep4: true,
    currentStep: 4,
  };
};

/**
 * Check if backward navigation is allowed
 * 
 * @param state - Current wizard state
 * @returns true if user can go back to previous step
 */
export const canGoBack = (state: WizardState): boolean => {
  return state.currentStep > 1;
};

/**
 * Check if forward navigation is allowed
 * 
 * @param state - Current wizard state
 * @returns true if user can proceed to next step
 */
export const canGoForward = (state: WizardState): boolean => {
  const nextStep = (state.currentStep + 1) as 1 | 2 | 3 | 4;
  if (nextStep > 4) {
    return false;
  }
  return canNavigateToStep(state, nextStep);
};

/**
 * Navigate to previous step
 * 
 * @param state - Current wizard state
 * @returns Updated wizard state with previous step, or original state if at step 1
 */
export const goToPreviousStep = (state: WizardState): WizardState => {
  if (!canGoBack(state)) {
    return state;
  }
  
  const previousStep = (state.currentStep - 1) as 1 | 2 | 3 | 4;
  return transitionToStep(state, previousStep);
};

/**
 * Navigate to next step
 * 
 * @param state - Current wizard state
 * @returns Updated wizard state with next step, or original state if navigation not allowed
 */
export const goToNextStep = (state: WizardState): WizardState => {
  if (!canGoForward(state)) {
    return state;
  }
  
  const nextStep = (state.currentStep + 1) as 1 | 2 | 3 | 4;
  return transitionToStep(state, nextStep);
};

/**
 * Check if on final step
 * 
 * @param state - Current wizard state
 * @returns true if on step 4 (Success)
 */
export const isOnFinalStep = (state: WizardState): boolean => {
  return state.currentStep === 4;
};

/**
 * Reset wizard to initial state
 * 
 * @returns Fresh wizard state
 */
export const resetWizard = (): WizardState => {
  return { ...initialWizardState };
};
