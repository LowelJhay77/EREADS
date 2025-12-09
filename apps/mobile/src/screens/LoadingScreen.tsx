import React, { useEffect, useState } from 'react';
import { View, Text, ActivityIndicator, StyleSheet, Alert } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from '../types/navigation';
import { checkSession, verifyEmailConfirmation } from '../api/authApi';
import * as Linking from 'expo-linking';

type LoadingScreenNavigationProp = StackNavigationProp<RootStackParamList, 'Loading'>;

export default function LoadingScreen() {
  const navigation = useNavigation<LoadingScreenNavigationProp>();
  const [statusMessage, setStatusMessage] = useState('Checking your session');

  useEffect(() => {
    handleInitialLoad();
  }, []);

  const handleInitialLoad = async () => {
    try {
      // Check if app was opened via deep link (email confirmation)
      const url = await Linking.getInitialURL();
      
      if (url) {
        console.log('App opened with URL:', url);
        const handled = await handleEmailConfirmation(url);
        
        // If we handled email confirmation, return early
        if (handled) {
          return;
        }
      }

      // Otherwise, check for existing session
      await checkSessionAndNavigate();
    } catch (error) {
      console.error('Error during initial load:', error);
      navigation.replace('Login');
    }
  };

  const handleEmailConfirmation = async (url: string): Promise<boolean> => {
    try {
      // Parse the URL to extract token
      const parsed = Linking.parse(url);
      
      // Check if this is an email confirmation link
      // Supabase sends tokens as hash fragments or query params
      const token = parsed.queryParams?.token as string || 
                   parsed.queryParams?.token_hash as string;
      const type = parsed.queryParams?.type as string;

      if (token && (type === 'signup' || type === 'email_change')) {
        setStatusMessage('Verifying your email...');
        console.log('Email confirmation token detected, verifying...');

        // Verify the email confirmation token
        const { user, error, isVerified } = await verifyEmailConfirmation(token, type as 'signup' | 'email_change');

        if (error || !isVerified || !user) {
          // Show error message for invalid/expired token
          console.error('Email confirmation failed:', error);
          Alert.alert(
            'Verification Failed',
            error?.message || 'Invalid or expired confirmation link. Please try signing up again or request a new confirmation email.',
            [
              {
                text: 'OK',
                onPress: () => navigation.replace('Login'),
              },
            ]
          );
          return true; // We handled the URL
        }

        // Email verified successfully, navigate to appropriate dashboard
        console.log('Email verified successfully, navigating to dashboard');
        
        if (user.role === 'admin') {
          navigation.replace('AdminApp');
        } else if (user.role === 'teacher') {
          navigation.replace('TeacherApp');
        } else {
          navigation.replace('Login');
        }

        return true; // We handled the URL
      }

      return false; // Not an email confirmation URL
    } catch (error) {
      console.error('Error handling email confirmation:', error);
      Alert.alert(
        'Error',
        'An error occurred while verifying your email. Please try again.',
        [
          {
            text: 'OK',
            onPress: () => navigation.replace('Login'),
          },
        ]
      );
      return true; // We attempted to handle the URL
    }
  };

  const checkSessionAndNavigate = async () => {
    try {
      // Check for existing session and get user with role
      const { user, error } = await checkSession();

      // If there's an error or no user, navigate to login
      if (error || !user) {
        console.log('No valid session found, navigating to login');
        navigation.replace('Login');
        return;
      }

      // Navigate to appropriate dashboard based on user role
      if (user.role === 'admin') {
        console.log('Admin user detected, navigating to admin dashboard');
        navigation.replace('AdminApp');
      } else if (user.role === 'teacher') {
        console.log('Teacher user detected, navigating to teacher dashboard');
        navigation.replace('TeacherApp');
      } else {
        // For other roles (student, support), default to login for now
        console.log(`Unsupported role: ${user.role}, navigating to login`);
        navigation.replace('Login');
      }
    } catch (error) {
      // Handle any unexpected errors by navigating to login
      console.error('Error checking session:', error);
      navigation.replace('Login');
    }
  };

  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color="#2563eb" />
      <Text style={styles.text}>Loading...</Text>
      <Text style={styles.subtext}>{statusMessage}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
  },
  text: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1f2937',
    marginTop: 16,
    marginBottom: 8,
  },
  subtext: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
    paddingHorizontal: 20,
  },
});
