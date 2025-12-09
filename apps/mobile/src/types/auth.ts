// Authentication-related types

export type UserRole = 'admin' | 'teacher';

export interface User {
  id: string;
  email: string;
  role: UserRole;
  name: string;
  first_name: string;
  last_name: string;
  middle_initial?: string;
  passcode?: string;
  school_name?: string;
  profile_picture_url?: string;
  /** @deprecated Use first_name, last_name, and middle_initial instead */
  full_name?: string;
}

export interface AuthResponse {
  user: User | null;
  session: Session | null;
  error: Error | null;
}

export interface Session {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  expires_at?: number;
  token_type: string;
  user: User;
}
