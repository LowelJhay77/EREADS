import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { View, Text, StyleSheet } from 'react-native';
import { RootStackParamList } from '../types/navigation';
import AdminStack from './AdminStack';
import TeacherStack from './TeacherStack';
import LoadingScreen from '../screens/LoadingScreen';
import LoginScreen from '../screens/LoginScreen';
import EmailConfirmationScreen from '../screens/EmailConfirmationScreen';
import ForgotPasswordWizard from '../screens/ForgotPasswordWizard';

const Stack = createStackNavigator<RootStackParamList>();

export default function RootNavigator() {
  // Note: Auth state management is now handled by AuthContext
  // This component only provides the navigation structure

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

  return (
    <NavigationContainer linking={linking}>
      <Stack.Navigator
        initialRouteName="Loading"
        screenOptions={{
          headerShown: false,
        }}
      >
        {/* Loading and Login screens */}
        <Stack.Screen name="Loading" component={LoadingScreen} />
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="EmailConfirmation" component={EmailConfirmationScreen} />
        <Stack.Screen name="ForgotPasswordWizard" component={ForgotPasswordWizard} />
        
        {/* Role-based navigation stacks */}
        <Stack.Screen name="AdminApp" component={AdminStack} />
        <Stack.Screen name="TeacherApp" component={TeacherStack} />
        
        {/* These screens are part of TeacherStack but defined here for type compatibility */}
        <Stack.Screen name="StudentList" component={PlaceholderScreen} />
        <Stack.Screen name="AddStudent" component={PlaceholderScreen} />
        <Stack.Screen name="Assessment" component={PlaceholderScreen} />
        <Stack.Screen name="AssessmentResults" component={PlaceholderScreen} />
        <Stack.Screen name="Analytics" component={PlaceholderScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

// Placeholder components - will be replaced with actual screens in later tasks
function PlaceholderScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.text}>Screen Placeholder</Text>
      <Text style={styles.subtext}>Will be implemented in later tasks</Text>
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
    marginBottom: 8,
  },
  subtext: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
    paddingHorizontal: 20,
  },
});
