// Export all API functions for easy importing
export * from './supabaseClient';
export * from './authApi';
export * from './studentApi';
export * from './assessmentApi';
export * from './adminApi';
export * from './settingsApi';

// Export API interceptor utilities
export { 
  apiInterceptor, 
  withApiInterceptor, 
  withSupabaseInterceptor,
  setNavigationHandler
} from '../utils/apiInterceptor';
