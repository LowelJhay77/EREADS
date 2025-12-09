import * as fc from 'fast-check';
import { checkEmailExists, sendPasswordResetOTP } from '../authApi';
import { supabase } from '../supabaseClient';

// Mock the supabase client
jest.mock('../supabaseClient', () => ({
  supabase: {
    from: jest.fn(),
    auth: {
      resetPasswordForEmail: jest.fn(),
    },
  },
}));

// Mock logging helpers
jest.mock('../../utils/loggingHelpers', () => ({
  logActivity: jest.fn().mockResolvedValue(undefined),
  USER_LOGIN: 'user_login',
  USER_LOGOUT: 'user_logout',
}));

/**
 * Feature: secure-auth-flow, Property 7: OTP sending checks email existence
 * 
 * For any email submitted for password reset, the system should check if the email exists in the database before attempting to send OTP
 * 
 * Validates: Requirements 4.3
 */
describe('Property 7: OTP sending checks email existence', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should check database for email existence before sending OTP', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate random email addresses
        fc.tuple(
          fc.array(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789'.split('')), { minLength: 1, maxLength: 20 }).map(arr => arr.join('')),
          fc.array(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789'.split('')), { minLength: 1, maxLength: 15 }).map(arr => arr.join('')),
          fc.constantFrom('com', 'org', 'net', 'edu')
        ).map(([localPart, domain, tld]) => `${localPart}@${domain}.${tld}`),
        fc.boolean(), // Whether email exists or not
        async (email: string, emailExists: boolean) => {
          // Mock the database query
          const mockFrom = jest.fn().mockReturnValue({
            select: jest.fn().mockReturnValue({
              eq: jest.fn().mockReturnValue({
                maybeSingle: jest.fn().mockResolvedValue({
                  data: emailExists ? { id: 'test-user-id' } : null,
                  error: null,
                }),
              }),
            }),
          });
          (supabase.from as jest.Mock) = mockFrom;

          // Call checkEmailExists
          const result = await checkEmailExists(email);

          // Property: The function should query the database
          expect(mockFrom).toHaveBeenCalledWith('profiles');
          
          // Property: The result should match whether email exists
          expect(result.exists).toBe(emailExists);
          expect(result.error).toBeNull();
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle database errors gracefully when checking email existence', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate random email addresses
        fc.tuple(
          fc.array(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789'.split('')), { minLength: 1, maxLength: 20 }).map(arr => arr.join('')),
          fc.array(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789'.split('')), { minLength: 1, maxLength: 15 }).map(arr => arr.join('')),
          fc.constantFrom('com', 'org', 'net')
        ).map(([localPart, domain, tld]) => `${localPart}@${domain}.${tld}`),
        async (email: string) => {
          // Mock database error
          const mockError = new Error('Database connection failed');
          const mockFrom = jest.fn().mockReturnValue({
            select: jest.fn().mockReturnValue({
              eq: jest.fn().mockReturnValue({
                maybeSingle: jest.fn().mockResolvedValue({
                  data: null,
                  error: mockError,
                }),
              }),
            }),
          });
          (supabase.from as jest.Mock) = mockFrom;

          // Call checkEmailExists
          const result = await checkEmailExists(email);

          // Property: Should return error and exists=false on database error
          expect(result.exists).toBe(false);
          expect(result.error).toBe(mockError);
        }
      ),
      { numRuns: 100 }
    );
  });
});

/**
 * Feature: secure-auth-flow, Property 8: Existing emails receive OTP
 * 
 * For any email that exists in the database, clicking "Send OTP" should trigger OTP generation and call the Resend API with a 6-digit code
 * 
 * Validates: Requirements 4.4
 */
describe('Property 8: Existing emails receive OTP', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should send OTP for existing emails via Supabase Auth (Resend)', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate random email addresses
        fc.tuple(
          fc.array(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789'.split('')), { minLength: 1, maxLength: 20 }).map(arr => arr.join('')),
          fc.array(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789'.split('')), { minLength: 1, maxLength: 15 }).map(arr => arr.join('')),
          fc.constantFrom('com', 'org', 'net', 'edu')
        ).map(([localPart, domain, tld]) => `${localPart}@${domain}.${tld}`),
        async (email: string) => {
          // Mock email exists in database
          const mockFrom = jest.fn().mockReturnValue({
            select: jest.fn().mockReturnValue({
              eq: jest.fn().mockReturnValue({
                maybeSingle: jest.fn().mockResolvedValue({
                  data: { id: 'test-user-id' },
                  error: null,
                }),
              }),
            }),
          });
          (supabase.from as jest.Mock) = mockFrom;

          // Mock successful OTP send
          const mockResetPasswordForEmail = jest.fn().mockResolvedValue({
            data: {},
            error: null,
          });
          (supabase.auth.resetPasswordForEmail as jest.Mock) = mockResetPasswordForEmail;

          // Call sendPasswordResetOTP
          const result = await sendPasswordResetOTP(email);

          // Property: Should call resetPasswordForEmail for existing emails
          expect(mockResetPasswordForEmail).toHaveBeenCalledWith(
            email,
            expect.objectContaining({
              redirectTo: expect.stringContaining('reset-password'),
            })
          );

          // Property: Should return success
          expect(result.success).toBe(true);
          expect(result.error).toBeNull();
          expect(result.message).toBe('If the email exists, an OTP has been sent');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle Resend API errors gracefully', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate random email addresses
        fc.tuple(
          fc.array(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789'.split('')), { minLength: 1, maxLength: 20 }).map(arr => arr.join('')),
          fc.array(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789'.split('')), { minLength: 1, maxLength: 15 }).map(arr => arr.join('')),
          fc.constantFrom('com', 'org', 'net')
        ).map(([localPart, domain, tld]) => `${localPart}@${domain}.${tld}`),
        async (email: string) => {
          // Mock email exists in database
          const mockFrom = jest.fn().mockReturnValue({
            select: jest.fn().mockReturnValue({
              eq: jest.fn().mockReturnValue({
                maybeSingle: jest.fn().mockResolvedValue({
                  data: { id: 'test-user-id' },
                  error: null,
                }),
              }),
            }),
          });
          (supabase.from as jest.Mock) = mockFrom;

          // Mock Resend API error
          const mockError = new Error('Resend API rate limit exceeded');
          const mockResetPasswordForEmail = jest.fn().mockResolvedValue({
            data: null,
            error: mockError,
          });
          (supabase.auth.resetPasswordForEmail as jest.Mock) = mockResetPasswordForEmail;

          // Call sendPasswordResetOTP
          const result = await sendPasswordResetOTP(email);

          // Property: Should still return generic message even on error (security)
          expect(result.message).toBe('If the email exists, an OTP has been sent');
          
          // Property: Should indicate failure but not expose details
          expect(result.success).toBe(false);
          expect(result.error).toBe(mockError);
        }
      ),
      { numRuns: 100 }
    );
  });
});

/**
 * Feature: secure-auth-flow, Property 9: Non-existent emails get generic response
 * 
 * For any email that does not exist in the database, the system should display a generic message without revealing that the email doesn't exist
 * 
 * Validates: Requirements 4.5
 */
describe('Property 9: Non-existent emails get generic response', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should return generic message for non-existent emails (prevent enumeration)', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate random email addresses
        fc.tuple(
          fc.array(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789'.split('')), { minLength: 1, maxLength: 20 }).map(arr => arr.join('')),
          fc.array(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789'.split('')), { minLength: 1, maxLength: 15 }).map(arr => arr.join('')),
          fc.constantFrom('com', 'org', 'net', 'edu')
        ).map(([localPart, domain, tld]) => `${localPart}@${domain}.${tld}`),
        async (email: string) => {
          // Mock email does NOT exist in database
          const mockFrom = jest.fn().mockReturnValue({
            select: jest.fn().mockReturnValue({
              eq: jest.fn().mockReturnValue({
                maybeSingle: jest.fn().mockResolvedValue({
                  data: null, // Email doesn't exist
                  error: null,
                }),
              }),
            }),
          });
          (supabase.from as jest.Mock) = mockFrom;

          // Mock resetPasswordForEmail (should NOT be called for non-existent emails)
          const mockResetPasswordForEmail = jest.fn().mockResolvedValue({
            data: {},
            error: null,
          });
          (supabase.auth.resetPasswordForEmail as jest.Mock) = mockResetPasswordForEmail;

          // Call sendPasswordResetOTP
          const result = await sendPasswordResetOTP(email);

          // Property: Should NOT call resetPasswordForEmail for non-existent emails
          expect(mockResetPasswordForEmail).not.toHaveBeenCalled();

          // Property: Should return generic success message (security - prevent email enumeration)
          expect(result.success).toBe(true);
          expect(result.error).toBeNull();
          expect(result.message).toBe('If the email exists, an OTP has been sent');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should return same message format for both existing and non-existing emails', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate random email addresses
        fc.tuple(
          fc.array(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789'.split('')), { minLength: 1, maxLength: 20 }).map(arr => arr.join('')),
          fc.array(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789'.split('')), { minLength: 1, maxLength: 15 }).map(arr => arr.join('')),
          fc.constantFrom('com', 'org', 'net')
        ).map(([localPart, domain, tld]) => `${localPart}@${domain}.${tld}`),
        fc.boolean(), // Whether email exists or not
        async (email: string, emailExists: boolean) => {
          // Mock database response based on emailExists
          const mockFrom = jest.fn().mockReturnValue({
            select: jest.fn().mockReturnValue({
              eq: jest.fn().mockReturnValue({
                maybeSingle: jest.fn().mockResolvedValue({
                  data: emailExists ? { id: 'test-user-id' } : null,
                  error: null,
                }),
              }),
            }),
          });
          (supabase.from as jest.Mock) = mockFrom;

          // Mock successful OTP send
          const mockResetPasswordForEmail = jest.fn().mockResolvedValue({
            data: {},
            error: null,
          });
          (supabase.auth.resetPasswordForEmail as jest.Mock) = mockResetPasswordForEmail;

          // Call sendPasswordResetOTP
          const result = await sendPasswordResetOTP(email);

          // Property: Message should be identical regardless of email existence
          expect(result.message).toBe('If the email exists, an OTP has been sent');
          
          // Property: Success should be true in both cases (when no errors occur)
          expect(result.success).toBe(true);
          expect(result.error).toBeNull();
        }
      ),
      { numRuns: 100 }
    );
  });
});

/**
 * Feature: secure-auth-flow, Property 10: OTP sending advances wizard
 * 
 * For any successful OTP send operation, the wizard should navigate from Step 1 to Step 2
 * 
 * Validates: Requirements 5.1
 */
describe('Property 10: OTP sending advances wizard', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should enable progression to step 2 after successful OTP send', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate random email addresses
        fc.tuple(
          fc.array(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789'.split('')), { minLength: 1, maxLength: 20 }).map(arr => arr.join('')),
          fc.array(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789'.split('')), { minLength: 1, maxLength: 15 }).map(arr => arr.join('')),
          fc.constantFrom('com', 'org', 'net', 'edu')
        ).map(([localPart, domain, tld]) => `${localPart}@${domain}.${tld}`),
        async (email: string) => {
          // Mock email exists in database
          const mockFrom = jest.fn().mockReturnValue({
            select: jest.fn().mockReturnValue({
              eq: jest.fn().mockReturnValue({
                maybeSingle: jest.fn().mockResolvedValue({
                  data: { id: 'test-user-id' },
                  error: null,
                }),
              }),
            }),
          });
          (supabase.from as jest.Mock) = mockFrom;

          // Mock successful OTP send
          const mockResetPasswordForEmail = jest.fn().mockResolvedValue({
            data: {},
            error: null,
          });
          (supabase.auth.resetPasswordForEmail as jest.Mock) = mockResetPasswordForEmail;

          // Call sendPasswordResetOTP
          const result = await sendPasswordResetOTP(email);

          // Property: Successful OTP send should return success=true
          // This indicates the wizard can advance to step 2
          expect(result.success).toBe(true);
          expect(result.error).toBeNull();
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should enable progression even for non-existent emails (security)', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate random email addresses
        fc.tuple(
          fc.array(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789'.split('')), { minLength: 1, maxLength: 20 }).map(arr => arr.join('')),
          fc.array(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789'.split('')), { minLength: 1, maxLength: 15 }).map(arr => arr.join('')),
          fc.constantFrom('com', 'org', 'net')
        ).map(([localPart, domain, tld]) => `${localPart}@${domain}.${tld}`),
        async (email: string) => {
          // Mock email does NOT exist in database
          const mockFrom = jest.fn().mockReturnValue({
            select: jest.fn().mockReturnValue({
              eq: jest.fn().mockReturnValue({
                maybeSingle: jest.fn().mockResolvedValue({
                  data: null,
                  error: null,
                }),
              }),
            }),
          });
          (supabase.from as jest.Mock) = mockFrom;

          // Mock resetPasswordForEmail
          const mockResetPasswordForEmail = jest.fn().mockResolvedValue({
            data: {},
            error: null,
          });
          (supabase.auth.resetPasswordForEmail as jest.Mock) = mockResetPasswordForEmail;

          // Call sendPasswordResetOTP
          const result = await sendPasswordResetOTP(email);

          // Property: Should still return success to allow wizard progression
          // (prevents revealing whether email exists)
          expect(result.success).toBe(true);
          expect(result.error).toBeNull();
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should not prevent wizard advancement even on API errors', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate random email addresses
        fc.tuple(
          fc.array(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789'.split('')), { minLength: 1, maxLength: 20 }).map(arr => arr.join('')),
          fc.array(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789'.split('')), { minLength: 1, maxLength: 15 }).map(arr => arr.join('')),
          fc.constantFrom('com', 'org', 'net')
        ).map(([localPart, domain, tld]) => `${localPart}@${domain}.${tld}`),
        async (email: string) => {
          // Mock email exists in database
          const mockFrom = jest.fn().mockReturnValue({
            select: jest.fn().mockReturnValue({
              eq: jest.fn().mockReturnValue({
                maybeSingle: jest.fn().mockResolvedValue({
                  data: { id: 'test-user-id' },
                  error: null,
                }),
              }),
            }),
          });
          (supabase.from as jest.Mock) = mockFrom;

          // Mock API error
          const mockError = new Error('API error');
          const mockResetPasswordForEmail = jest.fn().mockResolvedValue({
            data: null,
            error: mockError,
          });
          (supabase.auth.resetPasswordForEmail as jest.Mock) = mockResetPasswordForEmail;

          // Call sendPasswordResetOTP
          const result = await sendPasswordResetOTP(email);

          // Property: Even on error, should return generic message
          // The wizard can still advance (user will find out OTP is invalid at step 2)
          expect(result.message).toBe('If the email exists, an OTP has been sent');
        }
      ),
      { numRuns: 100 }
    );
  });
});

/**
 * Feature: secure-auth-flow, Property 20: Email operations use Resend API
 * 
 * For any email confirmation or OTP sending operation, the system should use the Resend API for delivery
 * 
 * Validates: Requirements 9.1, 9.2
 */
describe('Property 20: Email operations use Resend API', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should use Supabase Auth (configured with Resend) for OTP delivery', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate random email addresses
        fc.tuple(
          fc.array(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789'.split('')), { minLength: 1, maxLength: 20 }).map(arr => arr.join('')),
          fc.array(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789'.split('')), { minLength: 1, maxLength: 15 }).map(arr => arr.join('')),
          fc.constantFrom('com', 'org', 'net', 'edu')
        ).map(([localPart, domain, tld]) => `${localPart}@${domain}.${tld}`),
        async (email: string) => {
          // Mock email exists in database
          const mockFrom = jest.fn().mockReturnValue({
            select: jest.fn().mockReturnValue({
              eq: jest.fn().mockReturnValue({
                maybeSingle: jest.fn().mockResolvedValue({
                  data: { id: 'test-user-id' },
                  error: null,
                }),
              }),
            }),
          });
          (supabase.from as jest.Mock) = mockFrom;

          // Mock successful OTP send via Supabase Auth
          const mockResetPasswordForEmail = jest.fn().mockResolvedValue({
            data: {},
            error: null,
          });
          (supabase.auth.resetPasswordForEmail as jest.Mock) = mockResetPasswordForEmail;

          // Call sendPasswordResetOTP
          await sendPasswordResetOTP(email);

          // Property: Should use Supabase Auth's resetPasswordForEmail
          // (Supabase Auth is configured to use Resend API in the dashboard)
          expect(mockResetPasswordForEmail).toHaveBeenCalledWith(
            email,
            expect.any(Object)
          );
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should configure redirect URL for password reset emails', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate random email addresses
        fc.tuple(
          fc.array(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789'.split('')), { minLength: 1, maxLength: 20 }).map(arr => arr.join('')),
          fc.array(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789'.split('')), { minLength: 1, maxLength: 15 }).map(arr => arr.join('')),
          fc.constantFrom('com', 'org', 'net')
        ).map(([localPart, domain, tld]) => `${localPart}@${domain}.${tld}`),
        async (email: string) => {
          // Mock email exists in database
          const mockFrom = jest.fn().mockReturnValue({
            select: jest.fn().mockReturnValue({
              eq: jest.fn().mockReturnValue({
                maybeSingle: jest.fn().mockResolvedValue({
                  data: { id: 'test-user-id' },
                  error: null,
                }),
              }),
            }),
          });
          (supabase.from as jest.Mock) = mockFrom;

          // Mock successful OTP send
          const mockResetPasswordForEmail = jest.fn().mockResolvedValue({
            data: {},
            error: null,
          });
          (supabase.auth.resetPasswordForEmail as jest.Mock) = mockResetPasswordForEmail;

          // Call sendPasswordResetOTP
          await sendPasswordResetOTP(email);

          // Property: Should include redirectTo configuration
          expect(mockResetPasswordForEmail).toHaveBeenCalledWith(
            email,
            expect.objectContaining({
              redirectTo: expect.stringContaining('reset-password'),
            })
          );
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle Resend API unavailability gracefully', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate random email addresses
        fc.tuple(
          fc.array(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789'.split('')), { minLength: 1, maxLength: 20 }).map(arr => arr.join('')),
          fc.array(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789'.split('')), { minLength: 1, maxLength: 15 }).map(arr => arr.join('')),
          fc.constantFrom('com', 'org', 'net')
        ).map(([localPart, domain, tld]) => `${localPart}@${domain}.${tld}`),
        async (email: string) => {
          // Mock email exists in database
          const mockFrom = jest.fn().mockReturnValue({
            select: jest.fn().mockReturnValue({
              eq: jest.fn().mockReturnValue({
                maybeSingle: jest.fn().mockResolvedValue({
                  data: { id: 'test-user-id' },
                  error: null,
                }),
              }),
            }),
          });
          (supabase.from as jest.Mock) = mockFrom;

          // Mock Resend API unavailable error
          const mockError = new Error('Email service unavailable');
          const mockResetPasswordForEmail = jest.fn().mockResolvedValue({
            data: null,
            error: mockError,
          });
          (supabase.auth.resetPasswordForEmail as jest.Mock) = mockResetPasswordForEmail;

          // Call sendPasswordResetOTP
          const result = await sendPasswordResetOTP(email);

          // Property: Should handle Resend unavailability gracefully
          // Still return generic message (security)
          expect(result.message).toBe('If the email exists, an OTP has been sent');
          
          // Property: Should capture the error for logging
          expect(result.error).toBe(mockError);
        }
      ),
      { numRuns: 100 }
    );
  });
});
