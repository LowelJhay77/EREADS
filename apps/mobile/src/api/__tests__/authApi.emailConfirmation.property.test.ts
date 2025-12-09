import * as fc from 'fast-check';
import { verifyEmailConfirmation } from '../authApi';
import { supabase } from '../supabaseClient';

// Mock the supabase client
jest.mock('../supabaseClient', () => ({
  supabase: {
    auth: {
      verifyOtp: jest.fn(),
    },
    from: jest.fn(),
  },
}));

// Helper to generate hex strings
const hexStringArb = (minLength: number, maxLength: number) =>
  fc.array(fc.constantFrom('0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'a', 'b', 'c', 'd', 'e', 'f'), {
    minLength,
    maxLength,
  }).map(arr => arr.join(''));

/**
 * Feature: secure-auth-flow, Property 4: Valid email confirmation creates session and redirects
 * 
 * For any valid confirmation token, verification should mark the email as verified,
 * create an authenticated session, and redirect to the dashboard.
 * 
 * Validates: Requirements 3.2, 3.3, 3.4
 */
describe('Property 4: Valid email confirmation creates session and redirects', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should verify email and create session for any valid token', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate random token (hex string)
        hexStringArb(32, 64),
        // Generate random email
        fc.emailAddress(),
        // Generate random user data
        fc.stringMatching(/^[A-Za-z]{1,50}$/),
        fc.stringMatching(/^[A-Za-z]{1,50}$/),
        fc.oneof(fc.constant('teacher'), fc.constant('admin')),
        async (token, email, firstName, lastName, role) => {
          // Clear mocks before each property test run
          jest.clearAllMocks();
          
          const mockUserId = 'verified-user-id';
          
          // Mock successful OTP verification
          (supabase.auth.verifyOtp as jest.Mock).mockResolvedValue({
            data: {
              user: {
                id: mockUserId,
                email,
                email_confirmed_at: new Date().toISOString(), // Email is now confirmed
              },
              session: {
                access_token: 'mock-access-token',
                refresh_token: 'mock-refresh-token',
              },
            },
            error: null,
          });

          // Mock getUserProfile to return profile
          const mockFrom = jest.fn().mockReturnValue({
            select: jest.fn().mockReturnValue({
              eq: jest.fn().mockReturnValue({
                single: jest.fn().mockResolvedValue({
                  data: {
                    id: mockUserId,
                    email,
                    role,
                    first_name: firstName,
                    last_name: lastName,
                    middle_initial: null,
                    passcode: '1234',
                    full_name: `${firstName} ${lastName}`,
                    school_name: 'Test School',
                    profile_picture_url: null,
                  },
                  error: null,
                }),
              }),
            }),
          });
          (supabase.from as jest.Mock).mockImplementation(mockFrom);

          // Call verifyEmailConfirmation
          const result = await verifyEmailConfirmation(token, 'signup');

          // Property 1: Verification should succeed
          expect(result.error).toBeNull();
          expect(result.isVerified).toBe(true);

          // Property 2: User should be returned with profile data
          expect(result.user).toBeDefined();
          expect(result.user?.id).toBe(mockUserId);
          expect(result.user?.email).toBe(email);
          expect(result.user?.role).toBe(role);

          // Property 3: verifyOtp should be called with correct parameters
          expect(supabase.auth.verifyOtp).toHaveBeenCalledWith({
            token_hash: token,
            type: 'signup',
          });

          // Property 4: User profile should be fetched
          expect(supabase.from).toHaveBeenCalledWith('profiles');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should create authenticated session for any valid confirmation', async () => {
    await fc.assert(
      fc.asyncProperty(
        hexStringArb(32, 64),
        fc.emailAddress(),
        fc.stringMatching(/^[A-Za-z]{1,50}$/),
        fc.stringMatching(/^[A-Za-z]{1,50}$/),
        async (token, email, firstName, lastName) => {
          // Clear mocks before each property test run
          jest.clearAllMocks();
          
          const mockUserId = 'verified-user-id';
          
          // Mock successful verification with session
          (supabase.auth.verifyOtp as jest.Mock).mockResolvedValue({
            data: {
              user: {
                id: mockUserId,
                email,
                email_confirmed_at: new Date().toISOString(),
              },
              session: {
                access_token: 'mock-token',
                refresh_token: 'mock-refresh',
              },
            },
            error: null,
          });

          // Mock profile fetch
          const mockFrom = jest.fn().mockReturnValue({
            select: jest.fn().mockReturnValue({
              eq: jest.fn().mockReturnValue({
                single: jest.fn().mockResolvedValue({
                  data: {
                    id: mockUserId,
                    email,
                    role: 'teacher',
                    first_name: firstName,
                    last_name: lastName,
                    middle_initial: null,
                    passcode: '1234',
                    full_name: `${firstName} ${lastName}`,
                    school_name: 'Test School',
                    profile_picture_url: null,
                  },
                  error: null,
                }),
              }),
            }),
          });
          (supabase.from as jest.Mock).mockImplementation(mockFrom);

          const result = await verifyEmailConfirmation(token, 'signup');

          // Property: Session should be created (indicated by successful verification)
          expect(result.isVerified).toBe(true);
          expect(result.user).toBeDefined();
          expect(result.error).toBeNull();
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should mark email as verified for any valid token', async () => {
    await fc.assert(
      fc.asyncProperty(
        hexStringArb(32, 64),
        fc.emailAddress(),
        async (token, email) => {
          // Clear mocks before each property test run
          jest.clearAllMocks();
          
          const mockUserId = 'verified-user-id';
          const confirmationTime = new Date().toISOString();
          
          // Mock successful verification
          (supabase.auth.verifyOtp as jest.Mock).mockResolvedValue({
            data: {
              user: {
                id: mockUserId,
                email,
                email_confirmed_at: confirmationTime, // Email is marked as confirmed
              },
              session: {
                access_token: 'mock-token',
                refresh_token: 'mock-refresh',
              },
            },
            error: null,
          });

          // Mock profile fetch
          const mockFrom = jest.fn().mockReturnValue({
            select: jest.fn().mockReturnValue({
              eq: jest.fn().mockReturnValue({
                single: jest.fn().mockResolvedValue({
                  data: {
                    id: mockUserId,
                    email,
                    role: 'teacher',
                    first_name: 'Test',
                    last_name: 'User',
                    middle_initial: null,
                    passcode: '1234',
                    full_name: 'Test User',
                    school_name: 'Test School',
                    profile_picture_url: null,
                  },
                  error: null,
                }),
              }),
            }),
          });
          (supabase.from as jest.Mock).mockImplementation(mockFrom);

          const result = await verifyEmailConfirmation(token, 'signup');

          // Property: Email should be marked as verified
          expect(result.isVerified).toBe(true);
          
          // Verify that verifyOtp was called (which marks email as verified in Supabase)
          expect(supabase.auth.verifyOtp).toHaveBeenCalledWith({
            token_hash: token,
            type: 'signup',
          });
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle both signup and email_change confirmation types', async () => {
    await fc.assert(
      fc.asyncProperty(
        hexStringArb(32, 64),
        fc.emailAddress(),
        fc.oneof(fc.constant('signup' as const), fc.constant('email_change' as const)),
        async (token, email, type) => {
          // Clear mocks before each property test run
          jest.clearAllMocks();
          
          const mockUserId = 'verified-user-id';
          
          // Mock successful verification
          (supabase.auth.verifyOtp as jest.Mock).mockResolvedValue({
            data: {
              user: {
                id: mockUserId,
                email,
                email_confirmed_at: new Date().toISOString(),
              },
              session: {
                access_token: 'mock-token',
                refresh_token: 'mock-refresh',
              },
            },
            error: null,
          });

          // Mock profile fetch
          const mockFrom = jest.fn().mockReturnValue({
            select: jest.fn().mockReturnValue({
              eq: jest.fn().mockReturnValue({
                single: jest.fn().mockResolvedValue({
                  data: {
                    id: mockUserId,
                    email,
                    role: 'teacher',
                    first_name: 'Test',
                    last_name: 'User',
                    middle_initial: null,
                    passcode: '1234',
                    full_name: 'Test User',
                    school_name: 'Test School',
                    profile_picture_url: null,
                  },
                  error: null,
                }),
              }),
            }),
          });
          (supabase.from as jest.Mock).mockImplementation(mockFrom);

          const result = await verifyEmailConfirmation(token, type);

          // Property: Should work for both confirmation types
          expect(result.isVerified).toBe(true);
          expect(result.error).toBeNull();
          
          // Verify correct type was passed
          expect(supabase.auth.verifyOtp).toHaveBeenCalledWith({
            token_hash: token,
            type,
          });
        }
      ),
      { numRuns: 100 }
    );
  });
});


/**
 * Feature: secure-auth-flow, Property 5: Invalid confirmation tokens show errors
 * 
 * For any invalid or expired confirmation token, the system should display an error message
 * and not create a session.
 * 
 * Validates: Requirements 3.5
 */
describe('Property 5: Invalid confirmation tokens show errors', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should reject any invalid token', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate random invalid token
        hexStringArb(1, 64),
        fc.oneof(
          fc.constant('Invalid token'),
          fc.constant('Token expired'),
          fc.constant('Token not found'),
          fc.constant('Invalid or expired token')
        ),
        async (token, errorMessage) => {
          // Clear mocks before each property test run
          jest.clearAllMocks();
          
          // Mock failed verification
          (supabase.auth.verifyOtp as jest.Mock).mockResolvedValue({
            data: {
              user: null,
              session: null,
            },
            error: {
              message: errorMessage,
              status: 400,
            },
          });

          // Call verifyEmailConfirmation
          const result = await verifyEmailConfirmation(token, 'signup');

          // Property 1: Verification should fail
          expect(result.error).toBeDefined();
          expect(result.isVerified).toBe(false);

          // Property 2: No user should be returned
          expect(result.user).toBeNull();

          // Property 3: Error message should indicate invalid/expired token
          expect(result.error?.message).toContain('Invalid or expired confirmation link');

          // Property 4: verifyOtp should have been called
          expect(supabase.auth.verifyOtp).toHaveBeenCalledWith({
            token_hash: token,
            type: 'signup',
          });
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should not create session for any invalid token', async () => {
    await fc.assert(
      fc.asyncProperty(
        hexStringArb(1, 64),
        async (token) => {
          // Clear mocks before each property test run
          jest.clearAllMocks();
          
          // Mock failed verification with various error types
          const errors = [
            { message: 'Invalid token', status: 400 },
            { message: 'Token expired', status: 401 },
            { message: 'Token not found', status: 404 },
            { message: 'Invalid or expired token', status: 400 },
          ];
          
          const randomError = errors[Math.floor(Math.random() * errors.length)];
          
          (supabase.auth.verifyOtp as jest.Mock).mockResolvedValue({
            data: {
              user: null,
              session: null,
            },
            error: randomError,
          });

          const result = await verifyEmailConfirmation(token, 'signup');

          // Property: No session should be created for invalid tokens
          expect(result.isVerified).toBe(false);
          expect(result.user).toBeNull();
          expect(result.error).toBeDefined();
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should display error message for any expired token', async () => {
    await fc.assert(
      fc.asyncProperty(
        hexStringArb(32, 64),
        async (token) => {
          // Clear mocks before each property test run
          jest.clearAllMocks();
          
          // Mock expired token error
          (supabase.auth.verifyOtp as jest.Mock).mockResolvedValue({
            data: {
              user: null,
              session: null,
            },
            error: {
              message: 'Token expired',
              status: 401,
            },
          });

          const result = await verifyEmailConfirmation(token, 'signup');

          // Property: Should show error for expired tokens
          expect(result.error).toBeDefined();
          expect(result.error?.message).toContain('Invalid or expired confirmation link');
          expect(result.isVerified).toBe(false);
          expect(result.user).toBeNull();
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle malformed tokens gracefully', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate various malformed tokens
        fc.oneof(
          fc.constant(''),
          fc.constant('invalid'),
          fc.constant('123'),
          fc.string({ minLength: 1, maxLength: 10 }),
          fc.constant('not-a-hex-string')
        ),
        async (malformedToken) => {
          // Clear mocks before each property test run
          jest.clearAllMocks();
          
          // Mock error for malformed token
          (supabase.auth.verifyOtp as jest.Mock).mockResolvedValue({
            data: {
              user: null,
              session: null,
            },
            error: {
              message: 'Invalid token format',
              status: 400,
            },
          });

          const result = await verifyEmailConfirmation(malformedToken, 'signup');

          // Property: Should handle malformed tokens without crashing
          expect(result.error).toBeDefined();
          expect(result.isVerified).toBe(false);
          expect(result.user).toBeNull();
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should not fetch profile for invalid tokens', async () => {
    await fc.assert(
      fc.asyncProperty(
        hexStringArb(32, 64),
        async (token) => {
          // Clear mocks before each property test run
          jest.clearAllMocks();
          
          // Mock failed verification
          (supabase.auth.verifyOtp as jest.Mock).mockResolvedValue({
            data: {
              user: null,
              session: null,
            },
            error: {
              message: 'Invalid token',
              status: 400,
            },
          });

          const mockFrom = jest.fn();
          (supabase.from as jest.Mock).mockImplementation(mockFrom);

          await verifyEmailConfirmation(token, 'signup');

          // Property: Should not attempt to fetch profile for invalid tokens
          expect(mockFrom).not.toHaveBeenCalled();
        }
      ),
      { numRuns: 100 }
    );
  });
});
