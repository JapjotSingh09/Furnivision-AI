import type { Session, User } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import type { Profile, UserRole, ManufacturerRecord } from '../types/database';

export interface SignUpParams {
  email: string;
  password: string;
  fullName: string;
  role: UserRole;
  phone?: string;
  manufacturerDetails?: {
    businessName: string;
    city: string;
    specialization: string;
    description?: string;
  };
}

export interface SignUpResult {
  user: User | null;
  session: Session | null;
  /** True when Supabase requires the user to confirm their email before a session exists. */
  needsEmailConfirmation: boolean;
  error: string | null;
}

export interface SignInResult {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  error: string | null;
  /** Profile lookup failed after a successful authentication. */
  profileError: string | null;
}

export interface ProfileResult {
  profile: Profile | null;
  error: string | null;
}

export interface ManufacturerReconciliationResult {
  created: boolean;
  error: string | null;
}

/** Converts Supabase/PostgREST errors into a message that can be shown to the user. */
export const toErrorMessage = (error: unknown, fallback: string): string => {
  if (typeof error === 'string' && error.trim()) return error;
  if (error instanceof Error && error.message) return error.message;
  if (error && typeof error === 'object' && 'message' in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === 'string' && message) return message;
  }
  return fallback;
};

// Prevents duplicate inserts when the same session is hydrated from several places
// (initial session restore, auth-state listener and an explicit login).
const manufacturerReconciliations = new Map<string, Promise<ManufacturerReconciliationResult>>();

type PendingManufacturerDetails = NonNullable<SignUpParams['manufacturerDetails']>;

/**
 * Creates the manufacturer record for a confirmed, authenticated manufacturer.
 * RLS still enforces `auth.uid() = user_id` on the insert; no elevated key is used.
 */
const runManufacturerReconciliation = async (user: User): Promise<ManufacturerReconciliationResult> => {
  if (!isSupabaseConfigured()) {
    return { created: false, error: null };
  }

  const { profile, error: profileError } = await authService.getUserProfile(user.id);
  if (profileError || !profile) {
    return {
      created: false,
      error: profileError || 'Your profile is missing. Please sign out and sign in again.',
    };
  }

  const { data: existing, error: lookupError } = await supabase.rpc('get_my_manufacturer');
  if (lookupError) {
    return {
      created: false,
      error: toErrorMessage(lookupError, 'Unable to check your workshop profile.'),
    };
  }
  if (existing) {
    return { created: false, error: null };
  }

  // Role is derived from a verified manufacturer record, so it is no longer a
  // gate here. Registration intent is carried by the signup metadata instead.
  const details = user.user_metadata?.manufacturer_details as PendingManufacturerDetails | undefined;
  if (!details?.businessName || !details.city || !details.specialization) {
    return profile.role === 'manufacturer'
      ? {
          created: false,
          error:
            'Your workshop details are missing from this account. Register again as a manufacturer to finish setup.',
        }
      : { created: false, error: null };
  }

  const { error: insertError } = await (supabase as any).from('manufacturers').insert({
    user_id: user.id,
    business_name: details.businessName,
    owner_name: profile.full_name,
    email: profile.email,
    phone: profile.phone,
    city: details.city,
    specialization: details.specialization,
    description: details.description || null,
    // New workshops are always unverified; RLS and column grants also enforce this.
    is_verified: false,
  });

  if (insertError) {
    return {
      created: false,
      error: toErrorMessage(insertError, 'Unable to create your workshop profile. Please try again.'),
    };
  }

  return { created: true, error: null };
};

export const authService = {
  /**
   * Registers a new user with Supabase Auth.
   *
   * The profile row is created by the existing `handle_new_user()` trigger on
   * auth.users. No profile or manufacturer writes are attempted here: when email
   * confirmation is enabled there is no session yet, so RLS would reject them.
   * Manufacturer details are kept in user_metadata and applied only after the
   * user confirms their email and obtains a real session.
   */
  async signUp({ email, password, fullName, role, phone, manufacturerDetails }: SignUpParams): Promise<SignUpResult> {
    if (!isSupabaseConfigured()) {
      // Demonstration / Mock registration (no Supabase project configured).
      const mockUser = {
        id: 'demo-user-' + Date.now(),
        email,
        user_metadata: { full_name: fullName, role },
      };
      const mockProfile: Profile = {
        id: mockUser.id,
        email,
        full_name: fullName,
        role,
        phone: phone || null,
        created_at: new Date().toISOString(),
      };
      localStorage.setItem('furnivision_demo_user', JSON.stringify(mockProfile));
      if (role === 'manufacturer' && manufacturerDetails) {
        const mockMfr: ManufacturerRecord = {
          id: 'demo-mfr-' + Date.now(),
          user_id: mockUser.id,
          business_name: manufacturerDetails.businessName,
          owner_name: fullName,
          email,
          phone: phone || null,
          city: manufacturerDetails.city,
          address: null,
          description: manufacturerDetails.description || null,
          specialization: manufacturerDetails.specialization,
          logo_url: null,
          is_verified: true,
          created_at: new Date().toISOString(),
        };
        localStorage.setItem('furnivision_demo_mfr', JSON.stringify(mockMfr));
      }
      return {
        user: mockUser as unknown as User,
        session: null,
        needsEmailConfirmation: false,
        error: null,
      };
    }

    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
            role,
            phone: phone || null,
            ...(role === 'manufacturer' && manufacturerDetails
              ? { manufacturer_details: manufacturerDetails }
              : {}),
          },
        },
      });

      if (error) throw error;
      if (!data.user) throw new Error('Sign up succeeded but no user was returned.');

      const session = data.session ?? null;
      return {
        user: data.user,
        session,
        // A missing session means Supabase is waiting for email confirmation.
        needsEmailConfirmation: !session,
        error: null,
      };
    } catch (error) {
      return {
        user: null,
        session: null,
        needsEmailConfirmation: false,
        error: toErrorMessage(error, 'Registration failed. Please try again.'),
      };
    }
  },

  /** Logs in an existing user with email and password. */
  async signIn(email: string, password: string): Promise<SignInResult> {
    if (!isSupabaseConfigured()) {
      const savedUser = localStorage.getItem('furnivision_demo_user');
      if (savedUser) {
        const parsed = JSON.parse(savedUser) as Profile;
        return {
          user: { id: parsed.id, email } as unknown as User,
          session: null,
          profile: parsed,
          error: null,
          profileError: null,
        };
      }
      const demoProfile: Profile = {
        id: 'demo-user-1',
        email,
        full_name: email.split('@')[0],
        role: email.includes('maker') ? 'manufacturer' : 'customer',
        phone: null,
        created_at: new Date().toISOString(),
      };
      localStorage.setItem('furnivision_demo_user', JSON.stringify(demoProfile));
      return {
        user: { id: demoProfile.id, email } as unknown as User,
        session: null,
        profile: demoProfile,
        error: null,
        profileError: null,
      };
    }

    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      if (!data.user) throw new Error('Sign in succeeded but no user was returned.');

      const { profile, error: profileError } = await this.getUserProfile(data.user.id);
      return {
        user: data.user,
        session: data.session,
        profile,
        error: null,
        profileError,
      };
    } catch (error) {
      return {
        user: null,
        session: null,
        profile: null,
        error: toErrorMessage(error, 'Invalid email or password.'),
        profileError: null,
      };
    }
  },

  /** Logs out the current user session. */
  async signOut() {
    if (!isSupabaseConfigured()) {
      localStorage.removeItem('furnivision_demo_user');
      localStorage.removeItem('furnivision_demo_mfr');
      return { error: null };
    }
    const { error } = await supabase.auth.signOut();
    return { error: error ? { message: toErrorMessage(error, 'Unable to sign out.') } : null };
  },

  /** Retrieves the profile row for a user, reporting any failure. */
  async getUserProfile(_userId: string): Promise<ProfileResult> {
    if (!isSupabaseConfigured()) {
      const saved = localStorage.getItem('furnivision_demo_user');
      if (!saved) return { profile: null, error: 'No local demo profile was found.' };
      try {
        return { profile: JSON.parse(saved) as Profile, error: null };
      } catch {
        return { profile: null, error: 'The local demo profile could not be read.' };
      }
    }

    // The table only exposes safe public columns; the caller's full row (email,
    // phone, role) comes from a narrowly scoped SECURITY DEFINER function.
    const { data, error } = await supabase.rpc('get_my_profile');

    if (error) {
      return { profile: null, error: toErrorMessage(error, 'Unable to load your profile.') };
    }
    if (!data) {
      return { profile: null, error: 'Your profile is missing. Please sign out and sign in again.' };
    }
    return { profile: data as Profile, error: null };
  },

  /**
   * Completes manufacturer onboarding after email confirmation / login.
   * Safe to call repeatedly: it is a no-op when the record already exists and
   * concurrent calls for the same user are deduplicated.
   */
  async reconcileManufacturerProfile(user: User): Promise<ManufacturerReconciliationResult> {
    const pending = manufacturerReconciliations.get(user.id);
    if (pending) return pending;

    const task = runManufacturerReconciliation(user);
    manufacturerReconciliations.set(user.id, task);
    try {
      return await task;
    } finally {
      manufacturerReconciliations.delete(user.id);
    }
  },

  /**
   * Updates the *editable* fields of the signed-in user's own profile.
   *
   * Security notes:
   *  - Only full_name / phone are accepted; role, email, id and timestamps are
   *    privileged/immutable and are dropped even if a caller supplies them.
   *  - The target id is taken from the authenticated session and must match the
   *    supplied id, so a caller cannot edit another user's profile.
   *  - Database column grants + RLS WITH CHECK + a BEFORE UPDATE guard trigger
   *    remain the authoritative enforcement layer (Priority 3 migration).
   */
  async updateProfile(userId: string, updates: Partial<Profile>) {
    const safeUpdates: { full_name?: string | null; phone?: string | null } = {};

    if (Object.prototype.hasOwnProperty.call(updates, 'full_name')) {
      const value = updates.full_name;
      if (value !== null && value !== undefined && typeof value !== 'string') {
        return { data: null, error: { message: 'Invalid display name.' } };
      }
      if (typeof value === 'string' && value.length > 120) {
        return { data: null, error: { message: 'Display name is too long.' } };
      }
      safeUpdates.full_name = value ?? null;
    }

    if (Object.prototype.hasOwnProperty.call(updates, 'phone')) {
      const value = updates.phone;
      if (value !== null && value !== undefined && typeof value !== 'string') {
        return { data: null, error: { message: 'Invalid phone number.' } };
      }
      if (typeof value === 'string' && value.length > 30) {
        return { data: null, error: { message: 'Phone number is too long.' } };
      }
      safeUpdates.phone = value ?? null;
    }

    if (Object.keys(safeUpdates).length === 0) {
      return { data: null, error: { message: 'No editable profile fields were supplied.' } };
    }

    if (!isSupabaseConfigured()) {
      const saved = localStorage.getItem('furnivision_demo_user');
      if (saved) {
        const merged = { ...JSON.parse(saved), ...safeUpdates };
        localStorage.setItem('furnivision_demo_user', JSON.stringify(merged));
        return { data: merged as Profile, error: null };
      }
      return { data: null, error: null };
    }

    // Bind the write to the session user; never trust a client-supplied id.
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) {
      return { data: null, error: { message: 'You must be signed in to edit your profile.' } };
    }
    if (authData.user.id !== userId) {
      return { data: null, error: { message: 'You can only edit your own profile.' } };
    }

    const { data, error } = await (supabase as any)
      .from('profiles')
      .update(safeUpdates)
      .eq('id', authData.user.id)
      // phone is writable but not SELECT-granted to clients; privileged reads
      // go through get_my_profile(). Requesting it here would fail with 42501.
      .select('id, full_name, created_at')
      .maybeSingle();

    return {
      data: data as Profile | null,
      error: error ? { message: toErrorMessage(error, 'Unable to update your profile.') } : null,
    };
  },

  /** Sends a password reset email. */
  async resetPassword(email: string) {
    if (!isSupabaseConfigured()) {
      return { error: null };
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    // Supabase does not disclose whether the address is registered; callers
    // must render a generic success message to avoid email enumeration.
    return { error: error ? { message: toErrorMessage(error, 'Unable to send reset email.') } : null };
  },

  /**
   * Validates a new password locally. The server (Supabase Auth) remains the
   * authoritative validator; this only gives immediate, safe user feedback.
   * Never logs the password.
   */
  validatePassword(password: string): { valid: boolean; error?: string } {
    if (password.length < 8) {
      return { valid: false, error: 'Use at least 8 characters.' };
    }
    if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      return { valid: false, error: 'Include at least one letter and one number.' };
    }
    return { valid: true };
  },

  /**
   * Updates the password for the current authorised session (or an active
   * password-recovery session). No password value is ever logged.
   */
  async updatePassword(newPassword: string) {
    const check = this.validatePassword(newPassword);
    if (!check.valid) return { error: { message: check.error || 'Invalid password.' } };
    if (!isSupabaseConfigured()) return { error: null };

    const { error } = await supabase.auth.updateUser({ password: newPassword });
    return { error: error ? { message: toErrorMessage(error, 'Unable to update your password.') } : null };
  },

  /**
   * Requests an email change through Supabase's supported confirmation flow.
   * Supabase sends a confirmation link to the new address; the change is not
   * applied until it is confirmed. A trigger keeps profiles.email in sync.
   */
  async updateEmail(newEmail: string) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) {
      return { error: { message: 'Enter a valid email address.' } };
    }
    if (!isSupabaseConfigured()) return { error: null };

    const { error } = await supabase.auth.updateUser({ email: newEmail });
    return { error: error ? { message: toErrorMessage(error, 'Unable to request an email change.') } : null };
  },

  /** Gets the current active session. */
  async getSession() {
    if (!isSupabaseConfigured()) {
      const saved = localStorage.getItem('furnivision_demo_user');
      return saved ? { user: JSON.parse(saved) as Profile } : null;
    }
    const { data } = await supabase.auth.getSession();
    return data.session;
  },

  /** Subscribes to auth state changes. */
  onAuthStateChange(callback: (event: string, session: Session | null) => void) {
    if (!isSupabaseConfigured()) {
      return { data: { subscription: { unsubscribe: () => {} } } };
    }
    return supabase.auth.onAuthStateChange(callback);
  },
};
