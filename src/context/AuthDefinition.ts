import { createContext } from 'react';
import type { User } from '@supabase/supabase-js';
import type { Profile, ManufacturerRecord, UserRole } from '../types/database';
import type { SignUpParams } from '../services/authService';

export interface SignupOutcome {
  error: string | null;
  /** Supabase is waiting for email confirmation: no session exists yet. */
  needsEmailConfirmation: boolean;
}

export interface AuthContextType {
  user: User | null;
  profile: Profile | null;
  manufacturer: ManufacturerRecord | null;
  role: UserRole | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  /** Error raised while loading or finishing a profile / workshop setup. */
  setupError: string | null;
  /** Set when an authenticated session ends (expiry / sign-out) for user feedback. */
  sessionNotice: string | null;
  clearSessionNotice: () => void;
  /** True while a Supabase password-recovery session is active. */
  isPasswordRecovery: boolean;
  clearPasswordRecovery: () => void;
  login: (email: string, password: string) => Promise<{ error: string | null }>;
  signup: (params: SignUpParams) => Promise<SignupOutcome>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  retryManufacturerSetup: () => Promise<{ error: string | null }>;
  clearSetupError: () => void;
}

export const AuthContext = createContext<AuthContextType>({
  user: null,
  profile: null,
  manufacturer: null,
  role: null,
  isAuthenticated: false,
  isLoading: true,
  setupError: null,
  sessionNotice: null,
  clearSessionNotice: () => {},
  isPasswordRecovery: false,
  clearPasswordRecovery: () => {},
  login: async () => ({ error: null }),
  signup: async () => ({ error: null, needsEmailConfirmation: false }),
  logout: async () => {},
  refreshProfile: async () => {},
  retryManufacturerSetup: async () => ({ error: null }),
  clearSetupError: () => {},
});
