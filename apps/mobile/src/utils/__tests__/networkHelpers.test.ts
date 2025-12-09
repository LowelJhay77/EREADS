import { analyzeError } from '../networkHelpers';

describe('networkHelpers', () => {
  describe('analyzeError', () => {
    it('should identify network errors', () => {
      const networkError = new Error('fetch failed');
      const result = analyzeError(networkError);

      expect(result.isNetworkError).toBe(true);
      expect(result.isServerError).toBe(false);
      expect(result.isAuthError).toBe(false);
      expect(result.userMessage).toContain('Network error');
    });

    it('should identify authentication errors', () => {
      const authError = new Error('Invalid login credentials');
      const result = analyzeError(authError);

      expect(result.isNetworkError).toBe(false);
      expect(result.isServerError).toBe(false);
      expect(result.isAuthError).toBe(true);
      expect(result.userMessage).toContain('Invalid email or password');
    });

    it('should handle generic errors', () => {
      const genericError = new Error('Something went wrong');
      const result = analyzeError(genericError);

      expect(result.isNetworkError).toBe(false);
      expect(result.isServerError).toBe(false);
      expect(result.isAuthError).toBe(false);
      expect(result.userMessage).toBe('Something went wrong');
    });

    it('should detect network timeout errors', () => {
      const timeoutError = new Error('Request timeout');
      const result = analyzeError(timeoutError);

      expect(result.isNetworkError).toBe(true);
      expect(result.isServerError).toBe(false);
      expect(result.userMessage).toContain('Network error');
    });

    it('should detect connection errors', () => {
      const connectionError = new Error('connection refused');
      const result = analyzeError(connectionError);

      expect(result.isNetworkError).toBe(true);
      expect(result.isServerError).toBe(false);
      expect(result.userMessage).toContain('Network error');
    });

    it('should identify PGRST204 errors as server errors, not network errors', () => {
      const pgrst204Error = new Error('PGRST204: No rows found');
      const result = analyzeError(pgrst204Error);

      expect(result.isServerError).toBe(true);
      expect(result.isNetworkError).toBe(false);
      expect(result.isAuthError).toBe(false);
      expect(result.userMessage).toContain('Server error');
    });

    it('should identify column errors as server errors', () => {
      const columnError = new Error('column "invalid_column" does not exist');
      const result = analyzeError(columnError);

      expect(result.isServerError).toBe(true);
      expect(result.isNetworkError).toBe(false);
      expect(result.userMessage).toContain('Server error');
    });

    it('should identify schema errors as server errors', () => {
      const schemaError = new Error('relation "public.invalid_table" does not exist');
      const result = analyzeError(schemaError);

      expect(result.isServerError).toBe(true);
      expect(result.isNetworkError).toBe(false);
      expect(result.userMessage).toContain('Server error');
    });

    it('should identify PGRST errors with error code', () => {
      const pgrstError = Object.assign(new Error('Database error'), { code: 'PGRST116' });
      const result = analyzeError(pgrstError);

      expect(result.isServerError).toBe(true);
      expect(result.isNetworkError).toBe(false);
      expect(result.userMessage).toContain('Server error');
    });

    it('should prioritize server errors over network patterns', () => {
      // Even if error message contains "fetch", if it has PGRST code, it's a server error
      const mixedError = new Error('Failed to fetch: PGRST204');
      const result = analyzeError(mixedError);

      expect(result.isServerError).toBe(true);
      expect(result.isNetworkError).toBe(false);
      expect(result.userMessage).toContain('Server error');
    });
  });
});
