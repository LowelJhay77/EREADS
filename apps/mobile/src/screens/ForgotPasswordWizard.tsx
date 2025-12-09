import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  Alert,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from '../types/navigation';
import ForgotPasswordStep1Screen from './ForgotPasswordStep1Screen';
import ForgotPasswordStep2Screen from './ForgotPasswordStep2Screen';
import ForgotPasswordStep3Screen from './ForgotPasswordStep3Screen';
import ForgotPasswordStep4Screen from './ForgotPasswordStep4Screen';
import {
  WizardState,
  initialWizardState,
  unlockStep2,
  unlockStep3,
  unlockStep4,
  canGoBack,
  goToPreviousStep,
} from '../utils/wizardHelpers';
import {
  sendPasswordResetOTP,
  verifyPasswordResetOTP,
} from '../api/authApi';

type NavigationProp = StackNavigationProp<RootStackParamList, 'Login'>;

/**
 * Error Boundary Component
 * Catches errors in child components and displays fallback UI
 */
class ErrorBoundary extends React.Component<
  { children: React.ReactNode; onError?: (error: Error) => void },
  { hasError: boolean; error: Error | null }
> {
  constructor(props: { children: React.ReactNode; onError?: (error: Error) => void }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('Error caught by boundary:', error, errorInfo);
    if (this.props.onError) {
      this.props.onError(error);
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.errorContainer}>
          <Text style={styles.errorTitle}>Something went wrong</Text>
          <Text style={styles.errorMessage}>
            {this.state.error?.message || 'An unexpected error occurred'}
          </Text>
          <TouchableOpacity
            style={styles.errorButton}
            onPress={() => this.setState({ hasError: false, error: null })}
          >
            <Text style={styles.errorButtonText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      );
    }

    return this.props.children;
  }
}

/**
 * ForgotPasswordWizard Container Component
 * 
 * Integrates all 4 step components and manages wizard state.
 * Implements wizard state management, step transitions, navigation guards,
 * and error handling.
 * 
 * **Validates: Requirements 8.1, 8.2, 8.3, 8.4, 8.5**
 */
export default function ForgotPasswordWizard() {
  const navigation = useNavigation<NavigationProp>();
  const [wizardState, setWizardState] = useState<WizardState>(initialWizardState);
  const [error, setError] = useState<string | null>(null);

  // Handle errors from error boundary
  const handleError = (error: Error) => {
    console.error('Wizard error:', error);
    setError(error.message);
    Alert.alert(
      'Error',
      'An unexpected error occurred. Please try again.',
      [{ text: 'OK', onPress: () => setError(null) }]
    );
  };

  // Step 1: Send OTP
  const handleSendOTP = async (email: string) => {
    try {
      const result = await sendPasswordResetOTP(email);
      
      if (result.success) {
        // Unlock step 2 and navigate to it
        setWizardState((prev) => unlockStep2(prev, email));
      } else {
        throw result.error || new Error('Failed to send OTP');
      }
    } catch (err) {
      console.error('Error sending OTP:', err);
      throw err;
    }
  };

  // Step 2: Verify OTP
  const handleVerifyOTP = async (otp: string) => {
    try {
      const result = await verifyPasswordResetOTP(wizardState.email, otp);
      
      if (result.success) {
        // Unlock step 3 and navigate to it
        setWizardState((prev) => unlockStep3(prev, otp));
      } else {
        throw result.error || new Error('Invalid code');
      }
    } catch (err) {
      console.error('Error verifying OTP:', err);
      throw err;
    }
  };

  // Step 2: Resend OTP
  const handleResendOTP = async () => {
    try {
      const result = await sendPasswordResetOTP(wizardState.email);
      
      if (!result.success && result.error) {
        throw result.error;
      }
    } catch (err) {
      console.error('Error resending OTP:', err);
      throw err;
    }
  };

  // Step 3: Reset Password Success
  const handlePasswordResetSuccess = () => {
    // Unlock step 4 and navigate to it
    setWizardState((prev) => unlockStep4(prev));
  };

  // Step 4: Back to Sign In
  const handleBackToSignIn = () => {
    // Navigate to login page
    navigation.navigate('Login');
  };

  // Handle back button press
  const handleBackPress = () => {
    if (canGoBack(wizardState)) {
      setWizardState((prev) => goToPreviousStep(prev));
    } else {
      // If on step 1, go back to login
      navigation.goBack();
    }
  };

  // Render current step
  const renderStep = () => {
    switch (wizardState.currentStep) {
      case 1:
        return (
          <ForgotPasswordStep1Screen
            onSendOTP={handleSendOTP}
            initialEmail={wizardState.email}
          />
        );
      case 2:
        return (
          <ForgotPasswordStep2Screen
            email={wizardState.email}
            onVerifyOTP={handleVerifyOTP}
            onResendOTP={handleResendOTP}
          />
        );
      case 3:
        return (
          <ForgotPasswordStep3Screen
            onSuccess={handlePasswordResetSuccess}
          />
        );
      case 4:
        return (
          <ForgotPasswordStep4Screen
            onBackToSignIn={handleBackToSignIn}
          />
        );
      default:
        return null;
    }
  };

  return (
    <ErrorBoundary onError={handleError}>
      <SafeAreaView style={styles.container}>
        {/* Step Indicator / Progress Bar */}
        <View style={styles.progressContainer}>
          <View style={styles.progressBar}>
            {[1, 2, 3, 4].map((step) => (
              <View
                key={step}
                style={[
                  styles.progressStep,
                  step <= wizardState.currentStep && styles.progressStepActive,
                  step < wizardState.currentStep && styles.progressStepCompleted,
                ]}
              >
                <Text
                  style={[
                    styles.progressStepText,
                    step <= wizardState.currentStep && styles.progressStepTextActive,
                  ]}
                >
                  {step}
                </Text>
              </View>
            ))}
          </View>
          <View style={styles.progressLabels}>
            <Text style={styles.progressLabel}>Email</Text>
            <Text style={styles.progressLabel}>Verify</Text>
            <Text style={styles.progressLabel}>Reset</Text>
            <Text style={styles.progressLabel}>Done</Text>
          </View>
        </View>

        {/* Back Button (only show if not on final step) */}
        {wizardState.currentStep !== 4 && (
          <View style={styles.backButtonContainer}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={handleBackPress}
            >
              <Text style={styles.backButtonText}>← Back</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Current Step Content */}
        <View style={styles.stepContainer}>
          {renderStep()}
        </View>
      </SafeAreaView>
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f3f4f6',
  },
  progressContainer: {
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 8,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  progressBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  progressStep: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#e5e7eb',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#d1d5db',
  },
  progressStepActive: {
    backgroundColor: '#2563eb',
    borderColor: '#2563eb',
  },
  progressStepCompleted: {
    backgroundColor: '#10b981',
    borderColor: '#10b981',
  },
  progressStepText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#6b7280',
  },
  progressStepTextActive: {
    color: '#ffffff',
  },
  progressLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  progressLabel: {
    fontSize: 12,
    color: '#6b7280',
    width: 40,
    textAlign: 'center',
  },
  backButtonContainer: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    backgroundColor: '#ffffff',
  },
  backButton: {
    paddingVertical: 8,
  },
  backButtonText: {
    fontSize: 16,
    color: '#2563eb',
    fontWeight: '600',
  },
  stepContainer: {
    flex: 1,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
    backgroundColor: '#f3f4f6',
  },
  errorTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 12,
  },
  errorMessage: {
    fontSize: 16,
    color: '#6b7280',
    textAlign: 'center',
    marginBottom: 24,
  },
  errorButton: {
    backgroundColor: '#2563eb',
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 24,
  },
  errorButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
  },
});
