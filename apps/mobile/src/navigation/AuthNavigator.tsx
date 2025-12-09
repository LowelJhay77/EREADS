import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';
import { useAuth } from '../contexts/AuthContext';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import OfflineIndicator from '../components/OfflineIndicator';
import { RootStackParamList } from '../types/navigation';
import AdminStack from './AdminStack';
import TeacherStack from './TeacherStack';
import LoadingScreen from '../screens/LoadingScreen';
import LoginScreen from '../screens/LoginScreen';
import EmailConfirmationScreen from '../screens/EmailConfirmationScreen';
import ForgotPasswordWizard from '../screens/ForgotPasswordWizard';

const Stack = createStackNavigator<RootStackParamList>();

/**
 * AuthNavigator component that provides auth-aware routing with network monitoring
 * **Validates: Requirements 5.2, 5.3, 9.2, 9.3, 9.4, 9.5**
 */
export default function AuthNavigator() {
  const { user, session, isLoading, isInitialized, error, refreshSession } = useAuth();
  
  // Monitor network connectivity with automatic retry on restoration
  const { isOffline, wasOffline, connectionType } = useNetworkStatus();

  // Show loading screen during session initialization
  // **Validates: Requirements 9.5**
  if (!isInitialized || isLoading) {
    return <AuthLoadingScreen />;
  }

  // Verify authentication state before rendering protected screens
  // **Validates: Requirements 9.4**
  const isAuthenticated = user && session && !error;
  
  // Get user role from user metadata (set during signup)
  const userRole = user?.user_metadata?.role;

  // Deep linking configuration
  const linking = {
    prefixes: ['eread://', 'https://eread.app'],
    config: {
      screens: {
        Loading: 'loading',
        Login: 'login',
        EmailConfirmation: 'email-confirmation',
        ForgotPasswordWizard: 'forgot-password',
        AdminApp: 'admin',
        TeacherApp: 'dashboard',
      },
    },
  };

  /**
   * Handle retry when user taps retry button on offline indicator
   * **Validates: Requirements 5.2, 5.3**
   */
  const handleRetry = async () => {
    try {
      if (isAuthenticated && session) {
        // Try to refresh session if we're authenticated
        await refreshSession();
      }
      // The network connectivity manager will automatically retry pending operations
    } catch (error) {
      console.error('[AuthNavigator] Retry failed:', error);
    }
  };

  return (
    <>
      <NavigationContainer linking={linking}>
        <Stack.Navigator
          screenOptions={{
            headerShown: false,
          }}
        >
          {isAuthenticated ? (
            // Authenticated users can access protected screens
            // **Validates: Requirements 9.2**
            <>
              {userRole === 'admin' ? (
                <Stack.Screen name="AdminApp" component={AdminStack} />
              ) : (
                <Stack.Screen name="TeacherApp" component={TeacherStack} />
              )}
            </>
          ) : (
            // Unauthenticated users redirect to login
            // **Validates: Requirements 9.3**
            <>
              <Stack.Screen name="Login" component={LoginScreen} />
              <Stack.Screen name="EmailConfirmation" component={EmailConfirmationScreen} />
              <Stack.Screen name="ForgotPasswordWizard" component={ForgotPasswordWizard} />
            </>
          )}
        </Stack.Navigator>
      </NavigationContainer>
      
      {/* Network connectivity indicator */}
      <OfflineIndicator 
        isOffline={isOffline}
        wasOffline={wasOffline}
        connectionType={connectionType}
        onRetry={handleRetry}
      />
    </>
  );
}

/**
 * Loading screen component displayed during auth initialization
 * **Validates: Requirements 9.5**
 */
function AuthLoadingScreen() {
  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color="#2563eb" />
      <Text style={styles.text}>Initializing...</Text>
      <Text style={styles.subtext}>Checking authentication status</Text>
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