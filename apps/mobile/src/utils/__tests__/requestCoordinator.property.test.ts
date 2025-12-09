import * as fc from 'fast-check';
import { RequestCoordinator } from '../requestCoordinator';

/**
 * Feature: expo-go-stability-fixes, Property 5: Concurrent requests are coordinated
 * Validates: Requirements 1.5
 */
describe('Property 5: Concurrent requests are coordinated', () => {
  let coordinator: RequestCoordinator;

  beforeEach(() => {
    coordinator = new RequestCoordinator({
      maxConcurrent: 3,
      batchDelay: 10,
      enableDeduplication: true,
    });
  });

  afterEach(() => {
    coordinator.clearQueue();
  });

  it('limits concurrent requests to maxConcurrent', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 5, max: 20 }),
        fc.integer({ min: 10, max: 50 }),
        async (numRequests, duration) => {
          const maxConcurrent = 3;
          coordinator.updateConfig({ maxConcurrent });

          let currentConcurrent = 0;
          let maxObservedConcurrent = 0;

          const requests = Array.from({ length: numRequests }, (_, i) => {
            return coordinator.queueRequest(`request-${i}`, async () => {
              currentConcurrent++;
              maxObservedConcurrent = Math.max(maxObservedConcurrent, currentConcurrent);
              await new Promise<void>(resolve => setTimeout(resolve, duration));
              currentConcurrent--;
              return `result-${i}`;
            });
          });

          await Promise.all(requests);
          expect(maxObservedConcurrent).toBeLessThanOrEqual(maxConcurrent);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('deduplicates identical concurrent requests', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 1, maxLength: 10 }),
        fc.integer({ min: 2, max: 10 }),
        async (requestId, numDuplicates) => {
          coordinator.updateConfig({ enableDeduplication: true });
          let executionCount = 0;

          const requests = Array.from({ length: numDuplicates }, () => {
            return coordinator.queueRequest(requestId, async () => {
              executionCount++;
              await new Promise<void>(resolve => setTimeout(resolve, 10));
              return 'result';
            });
          });

          await Promise.all(requests);
          expect(executionCount).toBe(1);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('processes requests in batches', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 10, max: 30 }),
        async (numRequests) => {
          const maxConcurrent = 5;
          coordinator.updateConfig({ maxConcurrent, batchDelay: 20 });
          const executionOrder: number[] = [];

          const requests = Array.from({ length: numRequests }, (_, i) => {
            return coordinator.queueRequest(`request-${i}`, async () => {
              executionOrder.push(i);
              await new Promise<void>(resolve => setTimeout(resolve, 5));
              return i;
            });
          });

          await Promise.all(requests);
          expect(executionOrder.length).toBe(numRequests);
          const uniqueExecutions = new Set(executionOrder);
          expect(uniqueExecutions.size).toBe(numRequests);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('handles request failures without affecting other requests', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 5, max: 15 }),
        fc.integer({ min: 0, max: 10 }),
        async (numRequests, failIndex) => {
          const actualFailIndex = failIndex % numRequests;
          const results: Array<{ success: boolean; value?: any; error?: any }> = [];

          const requests = Array.from({ length: numRequests }, (_, i) => {
            return coordinator.queueRequest(`request-${i}`, async () => {
              if (i === actualFailIndex) {
                throw new Error(`Request ${i} failed`);
              }
              await new Promise<void>(resolve => setTimeout(resolve, 10));
              return `result-${i}`;
            })
              .then(value => results.push({ success: true, value }))
              .catch(error => results.push({ success: false, error }));
          });

          await Promise.all(requests);
          expect(results.length).toBe(numRequests);
          const failures = results.filter(r => !r.success);
          expect(failures.length).toBe(1);
          const successes = results.filter(r => r.success);
          expect(successes.length).toBe(numRequests - 1);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('queues requests when max concurrent limit is reached', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 10, max: 20 }),
        async (numRequests) => {
          const maxConcurrent = 2;
          coordinator.updateConfig({ maxConcurrent, batchDelay: 5 });
          let maxQueueSize = 0;

          const requests = Array.from({ length: numRequests }, (_, i) => {
            const promise = coordinator.queueRequest(`request-${i}`, async () => {
              await new Promise<void>(resolve => setTimeout(resolve, 20));
              return i;
            });
            const queueSize = coordinator.getQueueSize();
            maxQueueSize = Math.max(maxQueueSize, queueSize);
            return promise;
          });

          await Promise.all(requests);
          expect(maxQueueSize).toBeGreaterThan(0);
        }
      ),
      { numRuns: 100 }
    );
  });
});
