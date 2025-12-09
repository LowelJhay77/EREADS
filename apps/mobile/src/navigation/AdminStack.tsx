import React from 'react';
import { createStackNavigator } from '@react-navigation/stack';
import AdminDashboardScreen from '../screens/AdminDashboardScreen';
import UserManagementScreen from '../screens/UserManagementScreen';
import SystemLogsScreen from '../screens/SystemLogsScreen';
import ContentManagementScreen from '../screens/ContentManagementScreen';

// Define admin-specific navigation param list
export type AdminStackParamList = {
  AdminDashboard: undefined;
  UserManagement: undefined;
  SystemLogs: undefined;
  ContentManagement: undefined;
};

const Stack = createStackNavigator<AdminStackParamList>();

export default function AdminStack() {
  return (
    <Stack.Navigator
      initialRouteName="AdminDashboard"
      screenOptions={{
        headerStyle: {
          backgroundColor: '#2563eb',
        },
        headerTintColor: '#fff',
        headerTitleStyle: {
          fontWeight: 'bold',
        },
      }}
    >
      <Stack.Screen 
        name="AdminDashboard" 
        component={AdminDashboardScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen 
        name="UserManagement" 
        component={UserManagementScreen}
        options={{ title: 'User Management' }}
      />
      <Stack.Screen 
        name="SystemLogs" 
        component={SystemLogsScreen}
        options={{ title: 'System Logs' }}
      />
      <Stack.Screen 
        name="ContentManagement" 
        component={ContentManagementScreen}
        options={{ title: 'Content Management' }}
      />
    </Stack.Navigator>
  );
}
