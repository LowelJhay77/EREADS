import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from '../types/navigation';
import { login, signUp } from '../api/authApi';
import { useAuth } from '../contexts/AuthContext';
import { validateLoginForm, LoginFormErrors, validateSignUpFormStructured, SignUpFormErrors, calculatePasswordStrength } from '../utils/validation';
import { analyzeError } from '../utils/networkHelpers';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import PasswordStrengthIndicator from '../components/PasswordStrengthIndicator';

type LoginScreenNavigationProp = StackNavigationProp<RootStackParamList, 'Login'>;

export default function LoginScreen() {
  const navigation = useNavigation<LoginScreenNavigationProp>();
  const { isOffline } = useNetworkStatus();
  const { userFriendlyError, clearError } = useAuth();
  
  const [isSignUpMode, setIsSignUpMode] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [middleInitial, setMiddleInitial] = useState('');
  const [passcode, setPasscode] = useState('');
  const [errors, setErrors] = useState<LoginFormErrors | SignUpFormErrors>({});
  const [isLoading, setIsLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const handleLogin = async () => {
    // Clear previous errors
    setErrors({});
    setAuthError(null);
    clearError(); // Clear AuthContext errors

    // Validate form
    const validationErrors = validateLoginForm(email, password);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setIsLoading(true);

    try {
      // Attempt to sign in with Supabase
      // AuthContext will automatically handle the SIGNED_IN event and navigation
      const { data, error } = await login(email, password);

      if (error) {
        // Check for unverified email error
        if (error.message && error.message.toLowerCase().includes('email not confirmed')) {
          setAuthError('Please verify your email address before signing in.');
          setIsLoading(false);
          return;
        }
        
        // Use network helper to analyze error
        const { userMessage } = analyzeError(error);
        setAuthError(userMessage);
        setIsLoading(false);
        return;
      }

      if (!data || !data.user) {
        setAuthError('Authentication failed. Please try again.');
        setIsLoading(false);
        return;
      }

      // Login successful - AuthContext will handle navigation automatically
      // The SIGNED_IN event will be triggered and AuthContext will update state
      console.log('Login successful, AuthContext will handle navigation');
      setIsLoading(false);
    } catch (error) {
      console.error('Login error:', error);
      setAuthError('An unexpected error occurred. Please try again.');
      setIsLoading(false);
    }
  };

  const handleSignUp = async () => {
    // Clear previous errors
    setErrors({});
    setAuthError(null);

    // Validate form
    const validationErrors = validateSignUpFormStructured(
      email, 
      password, 
      confirmPassword, 
      firstName, 
      lastName, 
      middleInitial, 
      passcode
    );
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setIsLoading(true);

    try {
      // Attempt to sign up with Supabase
      const { data, error } = await signUp(
        email, 
        password, 
        firstName, 
        lastName, 
        middleInitial, 
        passcode,
        'Pasonanca Elementary School'
      );

      if (error) {
        // Use network helper to analyze error
        const { userMessage } = analyzeError(error);
        setAuthError(userMessage);
        setIsLoading(false);
        return;
      }

      if (!data || !data.user) {
        setAuthError('Account creation failed. Please try again.');
        setIsLoading(false);
        return;
      }

      // Redirect to EmailConfirmationPage with email
      // Do NOT automatically log in the user
      navigation.navigate('EmailConfirmation', { email });
      setIsLoading(false);
    } catch (error) {
      console.error('Sign up error:', error);
      setAuthError('An unexpected error occurred. Please try again.');
      setIsLoading(false);
    }
  };

  const toggleMode = () => {
    setIsSignUpMode(!isSignUpMode);
    setErrors({});
    setAuthError(null);
    clearError(); // Clear AuthContext errors
    setPassword('');
    setConfirmPassword('');
    setFirstName('');
    setLastName('');
    setMiddleInitial('');
    setPasscode('');
  };

  const handleForgotPassword = () => {
    navigation.navigate('ForgotPasswordWizard');
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {/* <OfflineIndicator isOffline={isOffline} /> */}
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.content}>
          {/* Logo/Header */}
          <View style={styles.header}>
            <Text style={styles.title}>ERead</Text>
            <Text style={styles.subtitle}>Reading Assessment Platform</Text>
          </View>

          {/* Form */}
          <View style={styles.form}>
            {/* First Name Input (Sign Up Only) */}
            {isSignUpMode && (
              <View style={styles.inputContainer}>
                <Text style={styles.label}>First Name</Text>
                <TextInput
                  style={[styles.input, (errors as SignUpFormErrors).firstName ? styles.inputError : null]}
                  placeholder="Enter your first name"
                  placeholderTextColor="#9ca3af"
                  value={firstName}
                  onChangeText={(text) => {
                    setFirstName(text);
                    if ((errors as SignUpFormErrors).firstName) {
                      setErrors({ ...errors, firstName: undefined });
                    }
                    if (authError) {
                      setAuthError(null);
                    }
                  }}
                  autoCapitalize="words"
                  autoCorrect={false}
                  editable={!isLoading}
                />
                {(errors as SignUpFormErrors).firstName && (
                  <Text style={styles.errorText}>{(errors as SignUpFormErrors).firstName}</Text>
                )}
              </View>
            )}

            {/* Last Name Input (Sign Up Only) */}
            {isSignUpMode && (
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Last Name</Text>
                <TextInput
                  style={[styles.input, (errors as SignUpFormErrors).lastName ? styles.inputError : null]}
                  placeholder="Enter your last name"
                  placeholderTextColor="#9ca3af"
                  value={lastName}
                  onChangeText={(text) => {
                    setLastName(text);
                    if ((errors as SignUpFormErrors).lastName) {
                      setErrors({ ...errors, lastName: undefined });
                    }
                    if (authError) {
                      setAuthError(null);
                    }
                  }}
                  autoCapitalize="words"
                  autoCorrect={false}
                  editable={!isLoading}
                />
                {(errors as SignUpFormErrors).lastName && (
                  <Text style={styles.errorText}>{(errors as SignUpFormErrors).lastName}</Text>
                )}
              </View>
            )}

            {/* Middle Initial Input (Sign Up Only) */}
            {isSignUpMode && (
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Middle Initial (Optional)</Text>
                <TextInput
                  style={[styles.input, (errors as SignUpFormErrors).middleInitial ? styles.inputError : null]}
                  placeholder="Enter middle initial"
                  placeholderTextColor="#9ca3af"
                  value={middleInitial}
                  onChangeText={(text) => {
                    setMiddleInitial(text);
                    if ((errors as SignUpFormErrors).middleInitial) {
                      setErrors({ ...errors, middleInitial: undefined });
                    }
                    if (authError) {
                      setAuthError(null);
                    }
                  }}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  maxLength={2}
                  editable={!isLoading}
                />
                {(errors as SignUpFormErrors).middleInitial && (
                  <Text style={styles.errorText}>{(errors as SignUpFormErrors).middleInitial}</Text>
                )}
              </View>
            )}

            {/* Email Input */}
            <View style={styles.inputContainer}>
              <Text style={styles.label}>Email</Text>
              <TextInput
                style={[styles.input, errors.email ? styles.inputError : null]}
                placeholder="Enter your email"
                placeholderTextColor="#9ca3af"
                value={email}
                onChangeText={(text) => {
                  setEmail(text);
                  if (errors.email) {
                    setErrors({ ...errors, email: undefined });
                  }
                  if (authError) {
                    setAuthError(null);
                  }
                }}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                editable={!isLoading}
              />
              {errors.email && (
                <Text style={styles.errorText}>{errors.email}</Text>
              )}
            </View>

            {/* School Name Input (Sign Up Only, Read-only) */}
            {isSignUpMode && (
              <View style={styles.inputContainer}>
                <Text style={styles.label}>School Name</Text>
                <TextInput
                  style={[styles.input, styles.inputReadOnly]}
                  value="Pasonanca Elementary School"
                  editable={false}
                />
              </View>
            )}

            {/* Password Input */}
            <View style={styles.inputContainer}>
              <Text style={styles.label}>Password</Text>
              <TextInput
                style={[styles.input, errors.password ? styles.inputError : null]}
                placeholder="Enter your password"
                placeholderTextColor="#9ca3af"
                value={password}
                onChangeText={(text) => {
                  setPassword(text);
                  if (errors.password) {
                    setErrors({ ...errors, password: undefined });
                  }
                  if (authError) {
                    setAuthError(null);
                  }
                }}
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
                editable={!isLoading}
              />
              {errors.password && (
                <Text style={styles.errorText}>{errors.password}</Text>
              )}
              {/* Password Strength Indicator (Sign Up Only) */}
              {isSignUpMode && <PasswordStrengthIndicator password={password} />}
            </View>

            {/* Confirm Password Input (Sign Up Only) */}
            {isSignUpMode && (
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Confirm Password</Text>
                <TextInput
                  style={[styles.input, (errors as SignUpFormErrors).confirmPassword ? styles.inputError : null]}
                  placeholder="Confirm your password"
                  placeholderTextColor="#9ca3af"
                  value={confirmPassword}
                  onChangeText={(text) => {
                    setConfirmPassword(text);
                    if ((errors as SignUpFormErrors).confirmPassword) {
                      setErrors({ ...errors, confirmPassword: undefined });
                    }
                    if (authError) {
                      setAuthError(null);
                    }
                  }}
                  secureTextEntry
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!isLoading}
                />
                {(errors as SignUpFormErrors).confirmPassword && (
                  <Text style={styles.errorText}>{(errors as SignUpFormErrors).confirmPassword}</Text>
                )}
              </View>
            )}

            {/* Passcode Input (Sign Up Only) */}
            {isSignUpMode && (
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Passcode (4 digits)</Text>
                <TextInput
                  style={[styles.input, (errors as SignUpFormErrors).passcode ? styles.inputError : null]}
                  placeholder="Enter 4-digit passcode"
                  placeholderTextColor="#9ca3af"
                  value={passcode}
                  onChangeText={(text) => {
                    // Only allow digits
                    const digitsOnly = text.replace(/[^0-9]/g, '');
                    setPasscode(digitsOnly);
                    if ((errors as SignUpFormErrors).passcode) {
                      setErrors({ ...errors, passcode: undefined });
                    }
                    if (authError) {
                      setAuthError(null);
                    }
                  }}
                  keyboardType="numeric"
                  maxLength={4}
                  secureTextEntry
                  editable={!isLoading}
                />
                {(errors as SignUpFormErrors).passcode && (
                  <Text style={styles.errorText}>{(errors as SignUpFormErrors).passcode}</Text>
                )}
              </View>
            )}

            {/* Authentication Error */}
            {(authError || userFriendlyError) && (
              <View style={styles.authErrorContainer}>
                <Text style={styles.authErrorText}>
                  {authError || userFriendlyError}
                </Text>
              </View>
            )}

            {/* Primary Button (Sign In / Create Account) */}
            <TouchableOpacity
              style={[
                styles.button, 
                (isLoading || (isSignUpMode && calculatePasswordStrength(password) === 'weak')) && styles.buttonDisabled
              ]}
              onPress={isSignUpMode ? handleSignUp : handleLogin}
              disabled={isLoading || (isSignUpMode && calculatePasswordStrength(password) === 'weak')}
            >
              {isLoading ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text style={styles.buttonText}>
                  {isSignUpMode ? 'Create Account' : 'Sign In'}
                </Text>
              )}
            </TouchableOpacity>

            {/* Forgot Password Button (Login Only) */}
            {!isSignUpMode && (
              <TouchableOpacity
                style={styles.secondaryButton}
                onPress={handleForgotPassword}
                disabled={isLoading}
              >
                <Text style={styles.secondaryButtonText}>Forgot Password?</Text>
              </TouchableOpacity>
            )}

            {/* Toggle Mode Button */}
            <TouchableOpacity
              style={styles.toggleButton}
              onPress={toggleMode}
              disabled={isLoading}
            >
              <Text style={styles.toggleButtonText}>
                {isSignUpMode
                  ? 'Already have an account? Sign In'
                  : "Don't have an account? Create Account"}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f3f4f6',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 32,
  },
  header: {
    alignItems: 'center',
    marginBottom: 48,
  },
  title: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#2563eb',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#6b7280',
    textAlign: 'center',
  },
  form: {
    width: '100%',
  },
  inputContainer: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    color: '#1f2937',
  },
  inputError: {
    borderColor: '#ef4444',
  },
  inputReadOnly: {
    backgroundColor: '#f3f4f6',
    color: '#6b7280',
  },
  errorText: {
    fontSize: 12,
    color: '#ef4444',
    marginTop: 4,
  },
  authErrorContainer: {
    backgroundColor: '#fee2e2',
    borderWidth: 1,
    borderColor: '#ef4444',
    borderRadius: 8,
    padding: 12,
    marginBottom: 20,
  },
  authErrorText: {
    fontSize: 14,
    color: '#dc2626',
    textAlign: 'center',
  },
  button: {
    backgroundColor: '#2563eb',
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  buttonDisabled: {
    backgroundColor: '#93c5fd',
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
  },
  secondaryButton: {
    marginTop: 12,
    paddingVertical: 8,
    alignItems: 'center',
  },
  secondaryButtonText: {
    fontSize: 14,
    color: '#2563eb',
    fontWeight: '500',
  },
  toggleButton: {
    marginTop: 24,
    paddingVertical: 8,
    alignItems: 'center',
  },
  toggleButtonText: {
    fontSize: 14,
    color: '#6b7280',
    fontWeight: '500',
  },
});
