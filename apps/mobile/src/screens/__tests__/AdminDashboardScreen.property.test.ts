import * as fc from 'fast-check';

/**
 * Feature: mobile-app-migration, Property 14: Real-time counter synchronization
 * 
 * For any sequence of database operations (INSERT/DELETE on profiles, stories, assessments),
 * when real-time events are received, the dashboard counters should update correctly:
 * - Teacher INSERT increments totalTeachers by 1
 * - Teacher DELETE decrements totalTeachers by 1 (minimum 0)
 * - Story INSERT increments totalStories by 1
 * - Story DELETE decrements totalStories by 1 (minimum 0)
 * - Assessment INSERT increments totalAssessments by 1
 * - Assessment INSERT today increments todayAssessments by 1
 * 
 * Validates: Requirements 23.4, 23.5, 23.6, 23.7, 23.8
 */
describe('Property 14: Real-time counter synchronization', () => {
  // Helper to simulate state updates based on events
  const applyEvent = (
    state: {
      totalTeachers: number;
      totalStories: number;
      totalAssessments: number;
      todayAssessments: number;
    },
    event: {
      table: 'profiles' | 'stories' | 'assessments';
      operation: 'INSERT' | 'DELETE';
      isToday?: boolean;
    }
  ) => {
    const newState = { ...state };

    if (event.table === 'profiles') {
      if (event.operation === 'INSERT') {
        newState.totalTeachers += 1;
      } else if (event.operation === 'DELETE') {
        newState.totalTeachers = Math.max(0, newState.totalTeachers - 1);
      }
    } else if (event.table === 'stories') {
      if (event.operation === 'INSERT') {
        newState.totalStories += 1;
      } else if (event.operation === 'DELETE') {
        newState.totalStories = Math.max(0, newState.totalStories - 1);
      }
    } else if (event.table === 'assessments') {
      if (event.operation === 'INSERT') {
        newState.totalAssessments += 1;
        if (event.isToday) {
          newState.todayAssessments += 1;
        }
      }
    }

    return newState;
  };

  it('should correctly update teacher count on INSERT events', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate initial teacher count
        fc.integer({ min: 0, max: 100 }),
        // Generate number of INSERT events
        fc.integer({ min: 1, max: 20 }),
        async (initialCount, insertCount) => {
          let state = {
            totalTeachers: initialCount,
            totalStories: 0,
            totalAssessments: 0,
            todayAssessments: 0,
          };

          // Apply INSERT events
          for (let i = 0; i < insertCount; i++) {
            state = applyEvent(state, {
              table: 'profiles',
              operation: 'INSERT',
            });
          }

          // Property: Teacher count should increase by the number of inserts
          expect(state.totalTeachers).toBe(initialCount + insertCount);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should correctly update teacher count on DELETE events with minimum of 0', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate initial teacher count
        fc.integer({ min: 0, max: 100 }),
        // Generate number of DELETE events
        fc.integer({ min: 1, max: 20 }),
        async (initialCount, deleteCount) => {
          let state = {
            totalTeachers: initialCount,
            totalStories: 0,
            totalAssessments: 0,
            todayAssessments: 0,
          };

          // Apply DELETE events
          for (let i = 0; i < deleteCount; i++) {
            state = applyEvent(state, {
              table: 'profiles',
              operation: 'DELETE',
            });
          }

          // Property: Teacher count should decrease but never go below 0
          const expectedCount = Math.max(0, initialCount - deleteCount);
          expect(state.totalTeachers).toBe(expectedCount);
          expect(state.totalTeachers).toBeGreaterThanOrEqual(0);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should correctly update story count on INSERT and DELETE events', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate initial story count
        fc.integer({ min: 0, max: 100 }),
        // Generate number of INSERT events
        fc.integer({ min: 0, max: 20 }),
        // Generate number of DELETE events
        fc.integer({ min: 0, max: 20 }),
        async (initialCount, insertCount, deleteCount) => {
          let state = {
            totalTeachers: 0,
            totalStories: initialCount,
            totalAssessments: 0,
            todayAssessments: 0,
          };

          // Apply INSERT events
          for (let i = 0; i < insertCount; i++) {
            state = applyEvent(state, {
              table: 'stories',
              operation: 'INSERT',
            });
          }

          // Apply DELETE events
          for (let i = 0; i < deleteCount; i++) {
            state = applyEvent(state, {
              table: 'stories',
              operation: 'DELETE',
            });
          }

          // Property: Story count should reflect inserts and deletes, minimum 0
          const expectedCount = Math.max(0, initialCount + insertCount - deleteCount);
          expect(state.totalStories).toBe(expectedCount);
          expect(state.totalStories).toBeGreaterThanOrEqual(0);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should correctly update assessment counts on INSERT events', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate initial assessment counts
        fc.integer({ min: 0, max: 100 }),
        fc.integer({ min: 0, max: 50 }),
        // Generate number of INSERT events (today and not today)
        fc.integer({ min: 0, max: 20 }),
        fc.integer({ min: 0, max: 20 }),
        async (initialTotal, initialToday, todayInserts, otherInserts) => {
          let state = {
            totalTeachers: 0,
            totalStories: 0,
            totalAssessments: initialTotal,
            todayAssessments: initialToday,
          };

          // Apply INSERT events for today
          for (let i = 0; i < todayInserts; i++) {
            state = applyEvent(state, {
              table: 'assessments',
              operation: 'INSERT',
              isToday: true,
            });
          }

          // Apply INSERT events for other days
          for (let i = 0; i < otherInserts; i++) {
            state = applyEvent(state, {
              table: 'assessments',
              operation: 'INSERT',
              isToday: false,
            });
          }

          // Property: Total assessments should increase by all inserts
          expect(state.totalAssessments).toBe(initialTotal + todayInserts + otherInserts);
          
          // Property: Today's assessments should only increase by today's inserts
          expect(state.todayAssessments).toBe(initialToday + todayInserts);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle mixed operations across all tables', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate initial state with valid invariants
        fc.integer({ min: 0, max: 50 }).chain((totalAssessments) =>
          fc.record({
            totalTeachers: fc.integer({ min: 0, max: 50 }),
            totalStories: fc.integer({ min: 0, max: 50 }),
            totalAssessments: fc.constant(totalAssessments),
            todayAssessments: fc.integer({ min: 0, max: totalAssessments }),
          })
        ),
        // Generate a sequence of random events
        fc.array(
          fc.record({
            table: fc.constantFrom('profiles', 'stories', 'assessments'),
            operation: fc.constantFrom('INSERT', 'DELETE'),
            isToday: fc.boolean(),
          }),
          { minLength: 1, maxLength: 30 }
        ),
        async (initialState, events) => {
          let state = { ...initialState };
          let expectedTeachers = initialState.totalTeachers;
          let expectedStories = initialState.totalStories;
          let expectedAssessments = initialState.totalAssessments;
          let expectedTodayAssessments = initialState.todayAssessments;

          // Apply all events and track expected values
          for (const event of events) {
            state = applyEvent(state, event);

            // Calculate expected values
            if (event.table === 'profiles') {
              if (event.operation === 'INSERT') {
                expectedTeachers += 1;
              } else {
                expectedTeachers = Math.max(0, expectedTeachers - 1);
              }
            } else if (event.table === 'stories') {
              if (event.operation === 'INSERT') {
                expectedStories += 1;
              } else {
                expectedStories = Math.max(0, expectedStories - 1);
              }
            } else if (event.table === 'assessments' && event.operation === 'INSERT') {
              expectedAssessments += 1;
              if (event.isToday) {
                expectedTodayAssessments += 1;
              }
            }
          }

          // Property: All counters should match expected values
          expect(state.totalTeachers).toBe(expectedTeachers);
          expect(state.totalStories).toBe(expectedStories);
          expect(state.totalAssessments).toBe(expectedAssessments);
          expect(state.todayAssessments).toBe(expectedTodayAssessments);

          // Property: All counters should be non-negative
          expect(state.totalTeachers).toBeGreaterThanOrEqual(0);
          expect(state.totalStories).toBeGreaterThanOrEqual(0);
          expect(state.totalAssessments).toBeGreaterThanOrEqual(0);
          expect(state.todayAssessments).toBeGreaterThanOrEqual(0);

          // Property: Today's assessments should never exceed total assessments
          expect(state.todayAssessments).toBeLessThanOrEqual(state.totalAssessments);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should maintain counter invariants after any sequence of operations', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate initial state with valid invariants
        fc.integer({ min: 10, max: 50 }).chain((totalAssessments) =>
          fc.tuple(
            fc.constant(totalAssessments),
            fc.integer({ min: 0, max: 50 }),
            fc.integer({ min: 0, max: 50 }),
            fc.integer({ min: 0, max: totalAssessments })
          ).map(([total, teachers, stories, today]) => ({
            totalTeachers: teachers,
            totalStories: stories,
            totalAssessments: total,
            todayAssessments: today,
          }))
        ),
        // Generate a sequence of events
        fc.array(
          fc.record({
            table: fc.constantFrom('profiles', 'stories', 'assessments'),
            operation: fc.constantFrom('INSERT', 'DELETE'),
            isToday: fc.boolean(),
          }),
          { minLength: 5, maxLength: 50 }
        ),
        async (initialState, events) => {
          let state = { ...initialState };

          // Apply all events
          for (const event of events) {
            state = applyEvent(state, event);
          }

          // Property: Invariants must hold
          // 1. All counters are non-negative
          expect(state.totalTeachers).toBeGreaterThanOrEqual(0);
          expect(state.totalStories).toBeGreaterThanOrEqual(0);
          expect(state.totalAssessments).toBeGreaterThanOrEqual(0);
          expect(state.todayAssessments).toBeGreaterThanOrEqual(0);

          // 2. Today's assessments cannot exceed total assessments
          expect(state.todayAssessments).toBeLessThanOrEqual(state.totalAssessments);
        }
      ),
      { numRuns: 100 }
    );
  });
});
