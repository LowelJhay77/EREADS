import React from 'react';
import { createStackNavigator } from '@react-navigation/stack';
import TeacherDashboardScreen from '../screens/TeacherDashboardScreen';
import StudentListScreen from '../screens/StudentListScreen';
import AddStudentScreen from '../screens/AddStudentScreen';
import EditStudentScreen from '../screens/EditStudentScreen';
import StudentDetailScreen from '../screens/StudentDetailScreen';
import StartAssessmentScreen from '../screens/StartAssessmentScreen';
import AssessmentScreen from '../screens/AssessmentScreen';
import AssessmentResultsScreen from '../screens/AssessmentResultsScreen';
import RecordsScreen from '../screens/RecordsScreen';
import AnalyticsScreen from '../screens/AnalyticsScreen';
import SettingsAccessScreen from '../screens/SettingsAccessScreen';
import SettingsScreen from '../screens/SettingsScreen';
import ProfileScreen from '../screens/ProfileScreen';
import PreferencesScreen from '../screens/PreferencesScreen';
import ManageStoriesScreen from '../screens/ManageStoriesScreen';
import SettingsAnalyticsScreen from '../screens/SettingsAnalyticsScreen';
import ChangePasscodeScreen from '../screens/ChangePasscodeScreen';
import TrashScreen from '../screens/TrashScreen';
import { Story } from '../api/storiesApi';

// Define teacher-specific navigation param list
export type TeacherStackParamList = {
  TeacherDashboard: undefined;
  StudentList: undefined;
  AddStudent: undefined;
  EditStudent: { studentId: string };
  StudentDetail: { studentId: string };
  StartAssessment: { studentId?: string; studentName?: string } | undefined;
  Assessment: {
    studentId: string;
    studentName: string;
    story: Story;
  };
  AssessmentResults: { assessmentId: string };
  Records: { studentId?: string } | undefined;
  Analytics: undefined;
  SettingsAccess: undefined;
  Settings: undefined;
  Profile: undefined;
  Preferences: undefined;
  ManageStories: undefined;
  SettingsAnalytics: undefined;
  ChangePasscode: undefined;
  Trash: undefined;
};

const Stack = createStackNavigator<TeacherStackParamList>();

export default function TeacherStack() {
  return (
    <Stack.Navigator
      initialRouteName="TeacherDashboard"
      screenOptions={{
        headerStyle: {
          backgroundColor: '#059669',
        },
        headerTintColor: '#fff',
        headerTitleStyle: {
          fontWeight: 'bold',
        },
      }}
    >
      <Stack.Screen 
        name="TeacherDashboard" 
        component={TeacherDashboardScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen 
        name="StudentList" 
        component={StudentListScreen}
        options={{ title: 'My Students' }}
      />
      <Stack.Screen 
        name="AddStudent" 
        component={AddStudentScreen}
        options={{ title: 'Add Student' }}
      />
      <Stack.Screen 
        name="EditStudent" 
        component={EditStudentScreen}
        options={{ title: 'Edit Student' }}
      />
      <Stack.Screen 
        name="StudentDetail" 
        component={StudentDetailScreen}
        options={{ title: 'Student Details' }}
      />
      <Stack.Screen 
        name="StartAssessment" 
        component={StartAssessmentScreen}
        options={{ title: 'Start Assessment' }}
      />
      <Stack.Screen 
        name="Assessment" 
        component={AssessmentScreen}
        options={{ title: 'Reading Assessment' }}
      />
      <Stack.Screen 
        name="AssessmentResults" 
        component={AssessmentResultsScreen}
        options={{ title: 'Assessment Results' }}
      />
      <Stack.Screen 
        name="Records" 
        component={RecordsScreen}
        options={{ title: 'Records & Export' }}
      />
      <Stack.Screen 
        name="Analytics" 
        component={AnalyticsScreen}
        options={{ title: 'Analytics' }}
      />
      <Stack.Screen 
        name="SettingsAccess" 
        component={SettingsAccessScreen}
        options={{ title: 'Settings Access' }}
      />
      <Stack.Screen 
        name="Settings" 
        component={SettingsScreen}
        options={{ title: 'Settings' }}
      />
      <Stack.Screen 
        name="Profile" 
        component={ProfileScreen}
        options={{ title: 'Profile' }}
      />
      <Stack.Screen 
        name="Preferences" 
        component={PreferencesScreen}
        options={{ title: 'Preferences' }}
      />
      <Stack.Screen 
        name="ManageStories" 
        component={ManageStoriesScreen}
        options={{ title: 'Manage Stories' }}
      />
      <Stack.Screen 
        name="SettingsAnalytics" 
        component={SettingsAnalyticsScreen}
        options={{ title: 'Analytics' }}
      />
      <Stack.Screen 
        name="ChangePasscode" 
        component={ChangePasscodeScreen}
        options={{ title: 'Change Passcode' }}
      />
      <Stack.Screen 
        name="Trash" 
        component={TrashScreen}
        options={{ title: 'Trash' }}
      />
    </Stack.Navigator>
  );
}
