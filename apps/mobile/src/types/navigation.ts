// Navigation-related types

export type UserRole = 'admin' | 'teacher' | 'student' | 'support';

export type RootStackParamList = {
  Loading: undefined;
  Login: undefined;
  EmailConfirmation: { email?: string };
  ForgotPasswordWizard: undefined;
  AdminApp: undefined;
  TeacherApp: undefined;
  StudentList: undefined;
  AddStudent: undefined;
  Assessment: { studentId: string; studentName: string };
  AssessmentResults: { assessmentId: string };
  Analytics: undefined;
  SettingsAnalytics: undefined;
};
