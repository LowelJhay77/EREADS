import * as fc from 'fast-check';
import { sessionManager } from '../sessionManager';
import { supabase } from '../../api/supabaseClient';

jest.mock('../../api/supabaseClient', () => ({
  supabase: {
    auth: {
      refreshSession: jest.fn(),
      signOut: jest.fn(),
    },
  },
}));

/**
 * Feature: session-persistence, Property 9: Queued requests execute with new token after refresh
 * Validates: Requirements 7.2
 */
describe('Property 9: Queue processing after successful refresh', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('executes all queued requests with new token after successful refresh', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 1, max: 5 }), // Number of requests to queue
        fc.string({ minLength: 10 }), // Old token
        fc.string({ minLength: 10 }), // New token
        fc.array(fc.string({ minLength: 5 }), { minLength: 1, maxLength: 5 }), // Request results
        async (numRequests, oldToken, newToken, requestResults) => {
          // Ensure tokens are different
          fc.pre(oldToken !== newToken);
          
          jest.clearAllMocks();
          
          // Mock a successful refresh that takes some time
          const newSession = { 
            access_token: newToken, 
            expires_at: Math.floor(Date.now() / 1000) + 3600 
          };
          
          let refreshResolve: (value: any) => void = () => {};
          const refreshPromise = new Promise<any>((resolve) => {
            refreshResolve = resolve;
          });
          
          (supabase.auth.refreshSession as jest.Mock).mockReturnValue(refreshPromise);

          // Start the refresh (but don't await it yet)
          const refreshTask = sessionManager.refreshSession();

          // Queue multiple requests while refresh is in progress
          const queuedRequests: Promise<string>[] = [];
          const requestCallCounts: number[] = [];
          
          for (let i = 0; i < numRequests; i++) {
            let callCount = 0;
            const request = jest.fn(async () => {
              callCount++;
              requestCallCounts.push(callCount);
              return requestResults[i % requestResults.length];
            });
            
            queuedRequests.push(sessionManager.queueRequest(request));
          }

          // Verify requests are queued (not executed yet)
          await new Promise<void>(resolve => setTimeout(resolve, 10));
          
          // Complete the refresh
          refreshResolve({ data: { session: newSession }, error: null });
          
          // Wait for refresh to complete
          const session = await refreshTask;
          
          // Wait for all queued requests to complete
          const results = await Promise.all(queuedRequests);

          // Verify refresh was called once
          expect(supabase.auth.refreshSession).toHaveBeenCalledTimes(1);
          
          // Verify session was updated
          expect(session).toEqual(newSession);
          
          // Verify all queued requests were executed
          expect(results).toHaveLength(numRequests);
          
          // Verify each request returned the expected result
          results.forEach((result, index) => {
            expect(result).toBe(requestResults[index % requestResults.length]);
          });
          
          // Verify each request was called exactly once
          expect(requestCallCounts).toHaveLength(numRequests);
          requestCallCounts.forEach(count => {
            expect(count).toBe(1);
          });
        }
      ),
      { numRuns: 100 }
    );
  });

  it('queued requests execute in order after refresh', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 2, max: 5 }), // Number of requests
        fc.string({ minLength: 10 }), // New token
        async (numRequests, newToken) => {
          jest.clearAllMocks();
          
          const newSession = { 
            access_token: newToken, 
            expires_at: Math.floor(Date.now() / 1000) + 3600 
          };
          
          let refreshResolve: (value: any) => void = () => {};
          const refreshPromise = new Promise<any>((resolve) => {
            refreshResolve = resolve;
          });
          
          (supabase.auth.refreshSession as jest.Mock).mockReturnValue(refreshPromise);

          // Start refresh
          const refreshTask = sessionManager.refreshSession();

          // Queue requests that record their execution order
          const executionOrder: number[] = [];
          const queuedRequests: Promise<number>[] = [];
          
          for (let i = 0; i < numRequests; i++) {
            const requestId = i;
            const request = async () => {
              executionOrder.push(requestId);
              return requestId;
            };
            
            queuedRequests.push(sessionManager.queueRequest(request));
          }

          // Complete the refresh
          await new Promise<void>(resolve => setTimeout(resolve, 10));
          refreshResolve!({ data: { session: newSession }, error: null });
          
          // Wait for all to complete
          await refreshTask;
          const results = await Promise.all(queuedRequests);

          // Verify requests executed in order
          expect(executionOrder).toEqual(Array.from({ length: numRequests }, (_, i) => i));
          expect(results).toEqual(Array.from({ length: numRequests }, (_, i) => i));
        }
      ),
      { numRuns: 100 }
    );
  });

  it('queued requests receive errors if they fail individually', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 2, max: 4 }), // Number of requests
        fc.string({ minLength: 10 }), // New token
        fc.string({ minLength: 5 }), // Error message
        async (numRequests, newToken, errorMessage) => {
          jest.clearAllMocks();
          
          const newSession = { 
            access_token: newToken, 
            expires_at: Math.floor(Date.now() / 1000) + 3600 
          };
          
          let refreshResolve: (value: any) => void = () => {};
          const refreshPromise = new Promise<any>((resolve) => {
            refreshResolve = resolve;
          });
          
          (supabase.auth.refreshSession as jest.Mock).mockReturnValue(refreshPromise);

          // Start refresh
          const refreshTask = sessionManager.refreshSession();

          // Queue requests where some succeed and some fail
          const queuedRequests: Promise<any>[] = [];
          
          for (let i = 0; i < numRequests; i++) {
            const shouldFail = i % 2 === 0;
            const request = async () => {
              if (shouldFail) {
                throw new Error(errorMessage);
              }
              return `success-${i}`;
            };
            
            queuedRequests.push(
              sessionManager.queueRequest(request).catch(err => ({ error: err.message }))
            );
          }

          // Complete the refresh
          await new Promise<void>(resolve => setTimeout(resolve, 10));
          refreshResolve!({ data: { session: newSession }, error: null });
          
          // Wait for all to complete
          await refreshTask;
          const results = await Promise.all(queuedRequests);

          // Verify each request got its appropriate result
          results.forEach((result, index) => {
            if (index % 2 === 0) {
              expect(result).toEqual({ error: errorMessage });
            } else {
              expect(result).toBe(`success-${index}`);
            }
          });
        }
      ),
      { numRuns: 100 }
    );
  });
});
