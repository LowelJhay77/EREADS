import * as fc from 'fast-check';
import { signUp, login } from '../authApi';
import { supabase } from '../supabaseClient';

// Mock the supabase client
jest.mock('../supabaseClient', () => ({
  supabase: {
    auth: {
      signUp: jest.fn(),
      signInWithPassword: jest.fn(),
      getUser: jest.fn(),
    },
    from: jest.fn(),
  },
}));

/**
 * Feature: secure-auth-flow, Property 1: Sign-up creates unverified user without session
 * 
 * For any valid sign-up data, submitting the form should create a user record in Supabase Auth,
 * not create an authenticated session, and redirect to the email confirmation page.
 * 
 * Validates: Requirements 1.1, 1.3, 1.5
 */
describe('Property 1: Sign-up creates unverified user without session', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should create user without session for any valid sign-up data', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate random email
        fc.emailAddress(),
        // Generate random password (8+ chars for valid password)
        fc.string({ minLength: 8, maxLength: 20 }),
        // Generate random first name (alphanumeric only)
        fc.stringMatching(/^[A-Za-z]{1,50}$/),
        // Generate random last name (alphanumeric only)
        fc.stringMatching(/^[A-Za-z]{1,50}$/),
        // Generate random middle initial (0-2 chars, alphanumeric)
        fc.oneof(
          fc.constant(''),
          fc.stringMatching(/^[A-Za-z]$/),
          fc.stringMatching(/^[A-Za-z]{2}$/)
        ),
        // Generate random 4-digit passcode
        fc.integer({ min: 1000, max: 9999 }).map(n => n.toString()),
        async (email, password, firstName, lastName, middleInitial, passcode) => {
          // Clear mocks before each property test run
          jest.clearAllMocks();
          
          // Mock successful sign up WITHOUT session (email confirmation required)
          const mockUserId = 'test-user-id';
          (supabase.auth.signUp as jest.Mock).mockResolvedValue({
            data: {
              user: {
                id: mockUserId,
                email,
                email_confirmed_at: null, // Email not confirmed
              },
              session: null, // No session created
            },
            error: null,
          });

          // Call signUp
          const result = await signUp(
            email,
            password,
            firstName,
            lastName,
            middleInitial,
            passcode
          );

          // Property 1: signUp should succeed
          expect(result.error).toBeNull();
          expect(result.data).toBeDefined();
          expect(result.data?.user).toBeDefined();

          // Property 2: User should be created
          expect(result.data?.user?.id).toBe(mockUserId);
          expect(result.data?.user?.email).toBe(email);

          // Property 3: No session should be created (user must verify email first)
          expect(result.data?.session).toBeNull();

          // Property 4: emailRedirectTo should be configured
          expect(supabase.auth.signUp).toHaveBeenCalledWith({
            email,
            password,
            options: expect.objectContaining({
              emailRedirectTo: expect.any(String),
            }),
          });

          // Verify emailRedirectTo points to dashboard
          const callArgs = (supabase.auth.signUp as jest.Mock).mock.calls[0][0];
          expect(callArgs.options.emailRedirectTo).toContain('dashboard');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should not create session even with valid credentials', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        fc.string({ minLength: 8, maxLength: 20 }),
        fc.stringMatching(/^[A-Za-z]{1,50}$/),
        fc.stringMatching(/^[A-Za-z]{1,50}$/),
        fc.oneof(fc.constant(''), fc.stringMatching(/^[A-Za-z]{1,2}$/)),
        fc.integer({ min: 1000, max: 9999 }).map(n => n.toString()),
        async (email, password, firstName, lastName, middleInitial, passcode) => {
          // Clear mocks before each property test run
          jest.clearAllMocks();
          
          const mockUserId = 'test-user-id';
          (supabase.auth.signUp as jest.Mock).mockResolvedValue({
            data: {
              user: {
                id: mockUserId,
                email,
                email_confirmed_at: null,
              },
              session: null, // Critical: no session
            },
            error: null,
          });

          const result = await signUp(
            email,
            password,
            firstName,
            lastName,
            middleInitial,
            passcode
          );

          // Property: Session must always be null for unverified users
          expect(result.data?.session).toBeNull();
        }
      ),
      { numRuns: 100 }
    );
  });
});


/**
 * Feature: secure-auth-flow, Property 2: Email confirmation triggers email sending
 * 
 * For any successful user creation, the system should call the email sending function
 * with the user's email address.
 * 
 * Validates: Requirements 1.2
 */
describe('Property 2: Email confirmation triggers email sending', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should trigger email confirmation for any successful sign-up', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        fc.string({ minLength: 8, maxLength: 20 }),
        fc.stringMatching(/^[A-Za-z]{1,50}$/),
        fc.stringMatching(/^[A-Za-z]{1,50}$/),
        fc.oneof(fc.constant(''), fc.stringMatching(/^[A-Za-z]{1,2}$/)),
        fc.integer({ min: 1000, max: 9999 }).map(n => n.toString()),
        async (email, password, firstName, lastName, middleInitial, passcode) => {
          // Clear mocks before each property test run
          jest.clearAllMocks();
          
          const mockUserId = 'test-user-id';
          (supabase.auth.signUp as jest.Mock).mockResolvedValue({
            data: {
              user: {
                id: mockUserId,
                email,
                email_confirmed_at: null,
              },
              session: null,
            },
            error: null,
          });

          // Call signUp
          const result = await signUp(
            email,
            password,
            firstName,
            lastName,
            middleInitial,
            passcode
          );

          // Property 1: signUp should succeed
          expect(result.error).toBeNull();
          expect(result.data).toBeDefined();

          // Property 2: Supabase signUp should be called (which triggers email)
          // Supabase automatically sends confirmation email when signUp is called
          // with email confirmation enabled in the project settings
          expect(supabase.auth.signUp).toHaveBeenCalledTimes(1);
          expect(supabase.auth.signUp).toHaveBeenCalledWith({
            email,
            password,
            options: expect.any(Object),
          });

          // Property 3: The email should be passed to Supabase
          const callArgs = (supabase.auth.signUp as jest.Mock).mock.calls[0][0];
          expect(callArgs.email).toBe(email);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should configure emailRedirectTo for confirmation link', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        fc.string({ minLength: 8, maxLength: 20 }),
        fc.stringMatching(/^[A-Za-z]{1,50}$/),
        fc.stringMatching(/^[A-Za-z]{1,50}$/),
        fc.oneof(fc.constant(''), fc.stringMatching(/^[A-Za-z]{1,2}$/)),
        fc.integer({ min: 1000, max: 9999 }).map(n => n.toString()),
        async (email, password, firstName, lastName, middleInitial, passcode) => {
          // Clear mocks before each property test run
          jest.clearAllMocks();
          
          const mockUserId = 'test-user-id';
          (supabase.auth.signUp as jest.Mock).mockResolvedValue({
            data: {
              user: { id: mockUserId, email, email_confirmed_at: null },
              session: null,
            },
            error: null,
          });

          await signUp(email, password, firstName, lastName, middleInitial, passcode);

          // Property: emailRedirectTo should be configured for the confirmation email
          const callArgs = (supabase.auth.signUp as jest.Mock).mock.calls[0][0];
          expect(callArgs.options.emailRedirectTo).toBeDefined();
          expect(typeof callArgs.options.emailRedirectTo).toBe('string');
          
          // The redirect URL should point to the dashboard
          expect(callArgs.options.emailRedirectTo).toContain('dashboard');
        }
      ),
      { numRuns: 100 }
    );
  });
});


/**
 * Feature: secure-auth-flow, Property 3: Unverified users cannot log in
 * 
 * For any unverified user credentials, login attempts should be rejected,
 * display the message "Please verify your email address before signing in.",
 * not create a session, and not navigate to the dashboard.
 * 
 * Validates: Requirements 2.1, 2.2, 2.3, 2.4
 */
describe('Property 3: Unverified users cannot log in', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should reject login for any unverified user', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate random email
        fc.emailAddress(),
        // Generate random password (8+ chars)
        fc.string({ minLength: 8, maxLength: 20 }),
        async (email, password) => {
          // Clear mocks before each property test run
          jest.clearAllMocks();
          
          // Mock login attempt with unverified email error
          (supabase.auth.signInWithPassword as jest.Mock).mockResolvedValue({
            data: {
              user: null,
              session: null,
            },
            error: {
              message: 'Email not confirmed',
              status: 400,
            },
          });

          // Call login
          const result = await login(email, password);

          // Property 1: Login should fail
          expect(result.error).toBeDefined();
          expect(result.data).toBeNull();

          // Property 2: Error message should indicate email not confirmed
          expect(result.error?.message).toContain('Email not confirmed');

          // Property 3: No session should be created
          expect(result.data).toBeNull();

          // Property 4: signInWithPassword should have been called
          expect(supabase.auth.signInWithPassword).toHaveBeenCalledWith({
            email,
            password,
          });
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should not create session for unverified users', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        fc.string({ minLength: 8, maxLength: 20 }),
        async (email, password) => {
          // Clear mocks before each property test run
          jest.clearAllMocks();
          
          // Mock various forms of email not confirmed error
          const errorMessages = [
            'Email not confirmed',
            'email not confirmed',
            'Email Not Confirmed',
            'User email not confirmed',
          ];
          
          const randomErrorMessage = errorMessages[Math.floor(Math.random() * errorMessages.length)];
          
          (supabase.auth.signInWithPassword as jest.Mock).mockResolvedValue({
            data: {
              user: null,
              session: null,
            },
            error: {
              message: randomErrorMessage,
              status: 400,
            },
          });

          const result = await login(email, password);

          // Property: Session must always be null for unverified users
          expect(result.data).toBeNull();
          expect(result.error).toBeDefined();
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should distinguish unverified error from other login errors', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        fc.string({ minLength: 8, maxLength: 20 }),
        fc.oneof(
          fc.constant('Invalid login credentials'),
          fc.constant('User not found'),
          fc.constant('Network error'),
          fc.constant('Too many requests')
        ),
        async (email, password, otherErrorMessage) => {
          // Clear mocks before each property test run
          jest.clearAllMocks();
          
          // Mock login with a different error (not email confirmation)
          (supabase.auth.signInWithPassword as jest.Mock).mockResolvedValue({
            data: {
              user: null,
              session: null,
            },
            error: {
              message: otherErrorMessage,
              status: 400,
            },
          });

          const result = await login(email, password);

          // Property: Should still fail but with different error
          expect(result.error).toBeDefined();
          expect(result.data).toBeNull();
          
          // Property: Error message should NOT be about email confirmation
          expect(result.error?.message).not.toContain('Email not confirmed');
          expect(result.error?.message).toBe(otherErrorMessage);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should allow verified users to log in successfully', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        fc.string({ minLength: 8, maxLength: 20 }),
        fc.stringMatching(/^[A-Za-z]{1,50}$/),
        fc.stringMatching(/^[A-Za-z]{1,50}$/),
        async (email, password, firstName, lastName) => {
          // Clear mocks before each property test run
          jest.clearAllMocks();
          
          const mockUserId = 'verified-user-id';
          
          // Mock successful login for verified user
          (supabase.auth.signInWithPassword as jest.Mock).mockResolvedValue({
            data: {
              user: {
                id: mockUserId,
                email,
                email_confirmed_at: new Date().toISOString(), // Email is confirmed
              },
              session: {
                access_token: 'mock-token',
                refresh_token: 'mock-refresh',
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

          const result = await login(email, password);

          // Property: Verified users should be able to log in
          expect(result.error).toBeNull();
          expect(result.data).toBeDefined();
          expect(result.data?.user).toBeDefined();
          expect(result.data?.session).toBeDefined();
          
          // Property: Session should be created for verified users
          expect(result.data?.session?.access_token).toBeDefined();
        }
      ),
      { numRuns: 100 }
    );
  });
});
