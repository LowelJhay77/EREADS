/**
 * Application configuration constants
 */

/**
 * App metadata
 */
export const APP_CONFIG = {
  name: 'ERead',
  version: '1.0.0',
  description: 'Reading Assessment Mobile Application',
} as const;

/**
 * Authentication configuration
 */
export const AUTH_CONFIG = {
  sessionCheckInterval: 60000, // Check session validity every 60 seconds
  sessionRefreshThreshold: 300, // Refresh session if expiring in 5 minutes
  maxLoginAttempts: 5,
  lockoutDuration: 300000, // 5 minutes in milliseconds
} as const;

/**
 * API configuration
 */
export const API_CONFIG = {
  timeout: 30000, // 30 seconds
  retryAttempts: 3,
  retryDelay: 1000, // 1 second
} as const;

/**
 * Recording configuration
 * Azure Speech Service requires specific audio format:
 * - WAV container (not mp4)
 * - PCM encoding
 * - 16kHz sample rate (not 44100)
 * - Mono (1 channel)
 * - 16-bit depth
 */
export const RECORDING_CONFIG = {
  maxDuration: 600000, // 10 minutes in milliseconds
  sampleRate: 16000, // Azure requires 16kHz
  numberOfChannels: 1, // Mono
  bitRate: 256000, // Higher bit rate for better quality
  format: 'wav', // Azure requires WAV format
  bitDepth: 16, // 16-bit PCM
} as const;

/**
 * Assessment configuration
 */
export const ASSESSMENT_CONFIG = {
  minAccuracy: 0,
  maxAccuracy: 100,
  minWPM: 0,
  maxWPM: 300,
  defaultGradeLevel: '1',
} as const;

/**
 * UI configuration
 */
export const UI_CONFIG = {
  animationDuration: 300,
  toastDuration: 3000,
  loadingDelay: 500,
  refreshControlTintColor: '#007AFF',
} as const;

/**
 * Storage keys for AsyncStorage
 */
export const STORAGE_KEYS = {
  userProfile: '@eread:user_profile',
  lastSync: '@eread:last_sync',
  offlineQueue: '@eread:offline_queue',
  appSettings: '@eread:app_settings',
} as const;

/**
 * Navigation routes
 */
export const ROUTES = {
  Loading: 'Loading',
  Login: 'Login',
  AdminDashboard: 'AdminDashboard',
  TeacherDashboard: 'TeacherDashboard',
  StudentList: 'StudentList',
  AddStudent: 'AddStudent',
  Assessment: 'Assessment',
  AssessmentResults: 'AssessmentResults',
  Analytics: 'Analytics',
} as const;

/**
 * User roles
 */
export const USER_ROLES = {
  Admin: 'admin',
  Teacher: 'teacher',
  Student: 'student',
  Support: 'support',
} as const;

/**
 * Error messages
 */
export const ERROR_MESSAGES = {
  networkError: 'Network error. Please check your connection and try again.',
  sessionExpired: 'Your session has expired. Please log in again.',
  unauthorized: 'You are not authorized to perform this action.',
  serverError: 'Server error. Please try again later.',
  invalidCredentials: 'Invalid email or password.',
  requiredField: 'This field is required.',
  invalidEmail: 'Please enter a valid email address.',
  weakPassword: 'Password must be at least 6 characters.',
  unknownError: 'An unknown error occurred. Please try again.',
} as const;

/**
 * Success messages
 */
export const SUCCESS_MESSAGES = {
  loginSuccess: 'Login successful!',
  logoutSuccess: 'Logged out successfully.',
  studentAdded: 'Student added successfully.',
  studentUpdated: 'Student updated successfully.',
  studentDeleted: 'Student deleted successfully.',
  assessmentSaved: 'Assessment saved successfully.',
  profileUpdated: 'Profile updated successfully.',
} as const;

/**
 * Validation rules
 */
export const VALIDATION_RULES = {
  email: {
    pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    message: 'Please enter a valid email address',
  },
  password: {
    minLength: 6,
    message: 'Password must be at least 6 characters',
  },
  studentId: {
    pattern: /^[a-zA-Z0-9-_]+$/,
    message: 'Student ID can only contain letters, numbers, hyphens, and underscores',
  },
  name: {
    pattern: /^[a-zA-Z\s'-]+$/,
    message: 'Name can only contain letters, spaces, hyphens, and apostrophes',
  },
  age: {
    min: 3,
    max: 18,
    message: 'Age must be between 3 and 18',
  },
} as const;
