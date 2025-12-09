/**
 * Property-based test for 401 error handling with token refresh
 * **Feature: session-persistence, Property 28: 401 errors trigger token refresh before retry**
 * **Validates: Requirements 7.4**
 */

import fc from 'fast-check';
import { apiInterceptor } from '../apiInterceptor';
import { sessionManager } from '../sessionManager';
import { supabase } from '../../api/supabaseClient';

// Mock dependencies
jest.mock('../sessionManager');
jest.mock('../../api/supabaseClient');

const mockSessionManager = sessionManager as jest.Mocked<typeof sessionManager>;
const mockSupabase = supabase as jest.Mocked<typeof supabase>;

describe('API Interceptor 401 Error Handling', () => {
  const setupMocks = () => {
    jest.clearAllMocks();
    
    // Setup default mock implementations
    mockSessionManager.refreshSession.mockResolvedValue({
      access_token: 'new-token',
      refresh_token: 'new-refresh-token',
      expires_at: Date.now() / 1000 + 3600,
      user: { id: 'user-id' }
    } as any);
    
    mockSupabase.auth.getSession.mockResolvedValue({
      data: {
        session: {
          access_token: 'new-token',
          refresh_token: 'new-refresh-token',
          expires_at: Date.now() / 1000 + 3600,
          user: { id: 'user-id' }
        }
      },
      error: null
    });
  };

  beforeEach(() => {
    setupMocks();
  });

  /**
   * Property: For any API request that receives a 401 error, 
   * the system should trigger token refresh before retrying the request
   */
  it('should trigger token refresh on 401 error before retry', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          url: fc.webUrl(),
          method: fc.constantFrom('GET', 'POST', 'PUT', 'DELETE', 'PATCH'),
          headers: fc.dictionary(fc.string(), fc.string()),
          body: fc.option(fc.object(), { nil: undefined }),
        }),
        async (requestConfig) => {
          // Reset mocks for each property test iteration
          setupMocks();
          
          // Create a mock API function that initially returns 401, then succeeds
          let callCount = 0;
          const mockApiCall = jest.fn().mockImplementation(async () => {
            callCount++;
            if (callCount === 1) {
              // First call returns 401
              const error = new Error('Unauthorized');
              (error as any).status = 401;
              throw error;
            } else {
              // Second call succeeds
              return { data: 'success', status: 200 };
            }
          });

          // Execute the intercepted API call
          const result = await apiInterceptor(mockApiCall);

          // Verify token refresh was called exactly once
          expect(mockSessionManager.refreshSession).toHaveBeenCalledTimes(1);
          
          // Verify the API call was retried after refresh
          expect(mockApiCall).toHaveBeenCalledTimes(2);
          
          // Verify the final result is successful
          expect(result).toEqual({ data: 'success', status: 200 });
        }
      ),
      { numRuns: 10 } // Limit iterations to prevent long test runs
    );
  });

  /**
   * Property: For any API request that receives a 401 error,
   * if token refresh fails, the system should not retry and should throw the refresh error
   */
  it('should not retry if token refresh fails', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          url: fc.webUrl(),
          method: fc.constantFrom('GET', 'POST', 'PUT', 'DELETE', 'PATCH'),
        }),
        async (requestConfig) => {
          // Reset mocks for each property test iteration
          setupMocks();
          
          // Mock refresh failure
          const refreshError = new Error('Refresh failed');
          mockSessionManager.refreshSession.mockRejectedValue(refreshError);

          // Create a mock API function that returns 401
          const mockApiCall = jest.fn().mockImplementation(async () => {
            const error = new Error('Unauthorized');
            (error as any).status = 401;
            throw error;
          });

          // Execute the intercepted API call and expect it to throw
          await expect(apiInterceptor(mockApiCall)).rejects.toThrow('Refresh failed');

          // Verify token refresh was attempted
          expect(mockSessionManager.refreshSession).toHaveBeenCalledTimes(1);
          
          // Verify the API call was only made once (no retry after failed refresh)
          expect(mockApiCall).toHaveBeenCalledTimes(1);
        }
      ),
      { numRuns: 10 } // Limit iterations to prevent long test runs
    );
  });

  /**
   * Property: For any API request that does not receive a 401 error,
   * the system should not trigger token refresh
   */
  it('should not trigger refresh for non-401 errors', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          errorStatus: fc.integer({ min: 400, max: 599 }).filter(status => status !== 401),
          errorMessage: fc.string(),
        }),
        async ({ errorStatus, errorMessage }) => {
          // Reset mocks for each property test iteration
          setupMocks();
          
          // Create a mock API function that returns a non-401 error
          const mockApiCall = jest.fn().mockImplementation(async () => {
            const error = new Error(errorMessage);
            (error as any).status = errorStatus;
            throw error;
          });

          // Execute the intercepted API call and expect it to throw
          await expect(apiInterceptor(mockApiCall)).rejects.toThrow(errorMessage);

          // Verify token refresh was NOT called
          expect(mockSessionManager.refreshSession).not.toHaveBeenCalled();
          
          // Verify the API call was only made once (no retry)
          expect(mockApiCall).toHaveBeenCalledTimes(1);
        }
      ),
      { numRuns: 10 } // Limit iterations to prevent long test runs
    );
  });

  /**
   * Property: For any successful API request,
   * the system should not trigger token refresh
   */
  it('should not trigger refresh for successful requests', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          responseData: fc.object(),
          status: fc.integer({ min: 200, max: 299 }),
        }),
        async ({ responseData, status }) => {
          // Reset mocks for each property test iteration
          setupMocks();
          
          // Create a mock API function that succeeds
          const mockApiCall = jest.fn().mockResolvedValue({
            data: responseData,
            status: status,
          });

          // Execute the intercepted API call
          const result = await apiInterceptor(mockApiCall);

          // Verify token refresh was NOT called
          expect(mockSessionManager.refreshSession).not.toHaveBeenCalled();
          
          // Verify the API call was only made once
          expect(mockApiCall).toHaveBeenCalledTimes(1);
          
          // Verify the result is returned as-is
          expect(result).toEqual({ data: responseData, status: status });
        }
      ),
      { numRuns: 10 } // Limit iterations to prevent long test runs
    );
  });
});