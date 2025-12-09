/**
 * Integration test for network error detection and offline indicator
 * 
 * This test verifies that:
 * 1. Network errors are correctly classified by analyzeError
 * 2. Server errors (PGRST) are NOT classified as network errors
 * 3. The offline indicator only shows for true network failures
 */

import { analyzeError } from '../utils/networkHelpers';

describe('Network Error Detection Integration', () => {
  describe('Server Error Classification', () => {
    it('should classify PGRST204 as server error, not network error', () => {
      const error = new Error('PGRST204: No rows found');
      const result = analyzeError(error);
      
      expect(result.isServerError).toBe(true);
      expect(result.isNetworkError).toBe(false);
      expect(result.userMessage).toContain('Server error');
    });

    it('should classify column errors as server error', () => {
      const error = new Error('column "invalid_column" does not exist');
      const result = analyzeError(error);
      
      expect(result.isServerError).toBe(true);
      expect(result.isNetworkError).toBe(false);
    });

    it('should classify schema errors as server error', () => {
      const error = new Error('relation "public.invalid_table" does not exist');
      const result = analyzeError(error);
      
      expect(result.isServerError).toBe(true);
      expect(result.isNetworkError).toBe(false);
    });

    it('should classify constraint errors as server error', () => {
      const error = new Error('duplicate key value violates unique constraint');
      const result = analyzeError(error);
      
      expect(result.isServerError).toBe(true);
      expect(result.isNetworkError).toBe(false);
    });
  });

  describe('Network Error Classification', () => {
    it('should classify fetch failed as network error', () => {
      const error = new Error('fetch failed');
      const result = analyzeError(error);
      
      expect(result.isNetworkError).toBe(true);
      expect(result.isServerError).toBe(false);
      expect(result.userMessage).toContain('Network error');
    });

    it('should classify timeout as network error', () => {
      const error = new Error('Request timeout');
      const result = analyzeError(error);
      
      expect(result.isNetworkError).toBe(true);
      expect(result.isServerError).toBe(false);
    });

    it('should classify connection refused as network error', () => {
      const error = new Error('ECONNREFUSED: Connection refused');
      const result = analyzeError(error);
      
      expect(result.isNetworkError).toBe(true);
      expect(result.isServerError).toBe(false);
    });

    it('should classify network request failed as network error', () => {
      const error = new Error('Network request failed');
      const result = analyzeError(error);
      
      expect(result.isNetworkError).toBe(true);
      expect(result.isServerError).toBe(false);
    });
  });

  describe('Authentication Error Classification', () => {
    it('should classify invalid credentials as auth error', () => {
      const error = new Error('Invalid login credentials');
      const result = analyzeError(error);
      
      expect(result.isAuthError).toBe(true);
      expect(result.isNetworkError).toBe(false);
      expect(result.isServerError).toBe(false);
    });

    it('should classify email not confirmed as auth error', () => {
      const error = new Error('Email not confirmed');
      const result = analyzeError(error);
      
      expect(result.isAuthError).toBe(true);
      expect(result.isNetworkError).toBe(false);
    });
  });

  describe('Error Priority', () => {
    it('should prioritize server error over network patterns', () => {
      // An error that contains both PGRST and network-like words
      const error = new Error('PGRST204: Network timeout while fetching');
      const result = analyzeError(error);
      
      // Server error should take precedence
      expect(result.isServerError).toBe(true);
      expect(result.isNetworkError).toBe(false);
    });
  });

  describe('User Messages', () => {
    it('should provide appropriate message for network errors', () => {
      const error = new Error('fetch failed');
      const result = analyzeError(error);
      
      expect(result.userMessage).toContain('Network error');
      expect(result.userMessage).toContain('internet connection');
    });

    it('should provide appropriate message for server errors', () => {
      const error = new Error('PGRST204');
      const result = analyzeError(error);
      
      expect(result.userMessage).toContain('Server error');
      expect(result.userMessage).toContain('try again later');
    });

    it('should provide appropriate message for auth errors', () => {
      const error = new Error('Invalid login credentials');
      const result = analyzeError(error);
      
      expect(result.userMessage).toContain('Invalid email or password');
    });
  });
});
