import * as fc from 'fast-check';
import { getEventBadgeColor } from '../SystemLogsScreen';

/**
 * Feature: mobile-app-migration, Property 13: Log event type badge mapping
 * 
 * For any event type string, the badge color mapping should consistently return:
 * - Green (#10b981) for event types containing 'login'
 * - Red (#ef4444) for event types containing 'logout'
 * - Blue (#3b82f6) for event types containing 'created'
 * - Yellow (#eab308) for event types containing 'updated'
 * - Orange (#f97316) for event types containing 'deleted'
 * - Gray (#6b7280) for all other event types
 * 
 * The mapping should be case-insensitive and work for any string containing these keywords.
 * 
 * Validates: Requirements 22.3, 22.4, 22.5, 22.6, 22.7
 */
describe('Property 13: Log event type badge mapping', () => {
  it('should return green for event types containing "login"', () => {
    fc.assert(
      fc.property(
        // Generate strings that contain 'login' in various positions and cases
        fc.tuple(
          fc.string(),
          fc.constantFrom('login', 'LOGIN', 'Login', 'LoGiN'),
          fc.string()
        ).map(([prefix, keyword, suffix]) => `${prefix}${keyword}${suffix}`),
        (eventType) => {
          const color = getEventBadgeColor(eventType);
          expect(color).toBe('#10b981'); // green
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should return red for event types containing "logout"', () => {
    fc.assert(
      fc.property(
        // Generate strings that contain 'logout' in various positions and cases
        fc.tuple(
          fc.string(),
          fc.constantFrom('logout', 'LOGOUT', 'Logout', 'LogOut'),
          fc.string()
        ).map(([prefix, keyword, suffix]) => `${prefix}${keyword}${suffix}`),
        (eventType) => {
          const color = getEventBadgeColor(eventType);
          expect(color).toBe('#ef4444'); // red
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should return blue for event types containing "created"', () => {
    fc.assert(
      fc.property(
        // Generate strings that contain 'created' in various positions and cases
        fc.tuple(
          fc.string(),
          fc.constantFrom('created', 'CREATED', 'Created', 'CrEaTeD'),
          fc.string()
        ).map(([prefix, keyword, suffix]) => `${prefix}${keyword}${suffix}`),
        (eventType) => {
          const color = getEventBadgeColor(eventType);
          expect(color).toBe('#3b82f6'); // blue
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should return yellow for event types containing "updated"', () => {
    fc.assert(
      fc.property(
        // Generate strings that contain 'updated' in various positions and cases
        fc.tuple(
          fc.string(),
          fc.constantFrom('updated', 'UPDATED', 'Updated', 'UpDaTeD'),
          fc.string()
        ).map(([prefix, keyword, suffix]) => `${prefix}${keyword}${suffix}`),
        (eventType) => {
          const color = getEventBadgeColor(eventType);
          expect(color).toBe('#eab308'); // yellow
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should return orange for event types containing "deleted"', () => {
    fc.assert(
      fc.property(
        // Generate strings that contain 'deleted' in various positions and cases
        fc.tuple(
          fc.string(),
          fc.constantFrom('deleted', 'DELETED', 'Deleted', 'DeLeTed'),
          fc.string()
        ).map(([prefix, keyword, suffix]) => `${prefix}${keyword}${suffix}`),
        (eventType) => {
          const color = getEventBadgeColor(eventType);
          expect(color).toBe('#f97316'); // orange
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should return gray for event types not containing any known keywords', () => {
    fc.assert(
      fc.property(
        // Generate strings that don't contain any of the known keywords
        fc.string().filter(s => {
          const lower = s.toLowerCase();
          return !lower.includes('login') &&
                 !lower.includes('logout') &&
                 !lower.includes('created') &&
                 !lower.includes('updated') &&
                 !lower.includes('deleted');
        }),
        (eventType) => {
          const color = getEventBadgeColor(eventType);
          expect(color).toBe('#6b7280'); // gray
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should prioritize login over other keywords when multiple are present', () => {
    fc.assert(
      fc.property(
        // Generate strings with 'login' and other keywords
        fc.tuple(
          fc.constantFrom('login', 'LOGIN'),
          fc.constantFrom('_created', '_deleted', '_updated', '_logout')
        ).map(([login, other]) => `${login}${other}`),
        (eventType) => {
          const color = getEventBadgeColor(eventType);
          // Since 'login' is checked first, it should return green
          expect(color).toBe('#10b981'); // green
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should be case-insensitive for all event types', () => {
    fc.assert(
      fc.property(
        // Generate event types with mixed case
        fc.constantFrom(
          'user_login', 'USER_LOGIN', 'User_Login',
          'user_logout', 'USER_LOGOUT', 'User_Logout',
          'student_created', 'STUDENT_CREATED', 'Student_Created',
          'profile_updated', 'PROFILE_UPDATED', 'Profile_Updated',
          'teacher_deleted', 'TEACHER_DELETED', 'Teacher_Deleted'
        ),
        (eventType) => {
          const color = getEventBadgeColor(eventType);
          const lowerType = eventType.toLowerCase();
          
          // Verify the color matches the expected keyword
          if (lowerType.includes('login')) {
            expect(color).toBe('#10b981');
          } else if (lowerType.includes('logout')) {
            expect(color).toBe('#ef4444');
          } else if (lowerType.includes('created')) {
            expect(color).toBe('#3b82f6');
          } else if (lowerType.includes('updated')) {
            expect(color).toBe('#eab308');
          } else if (lowerType.includes('deleted')) {
            expect(color).toBe('#f97316');
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle empty strings and return gray', () => {
    const color = getEventBadgeColor('');
    expect(color).toBe('#6b7280'); // gray
  });

  it('should handle real-world event type examples correctly', () => {
    // Test specific real-world examples
    const testCases = [
      { eventType: 'user_login', expectedColor: '#10b981' },
      { eventType: 'user_logout', expectedColor: '#ef4444' },
      { eventType: 'student_created', expectedColor: '#3b82f6' },
      { eventType: 'student_updated', expectedColor: '#eab308' },
      { eventType: 'student_deleted', expectedColor: '#f97316' },
      { eventType: 'teacher_deleted', expectedColor: '#f97316' },
      { eventType: 'story_created', expectedColor: '#3b82f6' },
      { eventType: 'story_updated', expectedColor: '#eab308' },
      { eventType: 'assessment_completed', expectedColor: '#6b7280' },
      { eventType: 'system_error', expectedColor: '#6b7280' },
    ];

    testCases.forEach(({ eventType, expectedColor }) => {
      const color = getEventBadgeColor(eventType);
      expect(color).toBe(expectedColor);
    });
  });
});
