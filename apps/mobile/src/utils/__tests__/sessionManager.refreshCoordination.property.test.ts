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
 * Feature: session-persistence, Property 7: Multiple simultaneous refreshes result in single operation
 * Validates: Requirements 2.5, 7.5
 */
describe('Property 7: Refresh coordination', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('coordinates concurrent refreshes into single operation', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 2, max: 5 }),
        fc.string({ minLength: 10 }),
        async (numCalls, token) => {
          jest.clearAllMocks();
          const session = { access_token: token, expires_at: Date.now() + 3600 };
          (supabase.auth.refreshSession as jest.Mock).mockResolvedValue({ data: { session }, error: null });

          const results = await Promise.all(Array(numCalls).fill(0).map(() => sessionManager.refreshSession()));

          expect(supabase.auth.refreshSession).toHaveBeenCalledTimes(1);
          results.forEach(r => expect(r).toEqual(session));
        }
      ),
      { numRuns: 10 }
    );
  });
});
