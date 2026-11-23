import React, { useCallback, useState, useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import type { User } from '@supabase/supabase-js';
import type { Profile, ManufacturerRecord } from '../types/database';
import { authService, toErrorMessage } from '../services/authService';
import type { SignUpParams } from '../services/authService';
import { manufacturerService } from '../services/manufacturerService';
import { AuthContext } from './AuthDefinition';

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [manufacturer, setManufacturer] = useState<ManufacturerRecord | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [setupError, setSetupError] = useState<string | null>(null);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);
  // Tracks whether a session existed previously so we can distinguish an
  // expired/invalidated session from a visitor who was never signed in.
  const hadSessionRef = useRef(false);

  /**
   * Loads the profile for an authenticated user and completes any pending
   * manufacturer onboarding. Called for restored sessions, auth-state changes
   * and explicit logins so every path converges on the same state.
   */
  const hydrateUser = useCallback(async (authedUser: User) => {
    const { profile: userProfile, error: profileError } = await authService.getUserProfile(authedUser.id);

    if (profileError) {
      setProfile(null);
      setSetupError(`We couldn't load your profile: ${profileError}`);
    } else {
      setProfile(userProfile);
    }

    // Role is derived from verification status, so an unverified workshop owner
    // still has role='customer'. Always look for the user's own record via RPC.
    const existing = await manufacturerService.getManufacturerByUserId(authedUser.id);
    if (existing) {
      setManufacturer(existing);
      setSetupError(null);
      return;
    }

    const wantsManufacturer =
      Boolean(authedUser.user_metadata?.manufacturer_details) ||
      userProfile?.role === 'manufacturer';
    if (!wantsManufacturer) {
      setManufacturer(null);
      if (!profileError) setSetupError(null);
      return;
    }

    // No workshop yet: retry onboarding now that the user has a real session.
    const { error: reconcileError } = await authService.reconcileManufacturerProfile(authedUser);
    if (reconcileError) {
      setManufacturer(null);
      setSetupError(`Workshop setup could not be completed: ${reconcileError}`);
      return;
    }

    const created = await manufacturerService.getManufacturerByUserId(authedUser.id);
    if (created) {
      setManufacturer(created);
      setSetupError(null);
      return;
    }

    setManufacturer(null);
    if (!profileError) setSetupError(null);
  }, []);

  useEffect(() => {
    let mounted = true;

    // Restore an active session on initial mount.
    const initAuth = async () => {
      try {
        const session = await authService.getSession();
        if (mounted && session?.user) {
          hadSessionRef.current = true;
          setUser(session.user as User);
          await hydrateUser(session.user as User);
        }
      } catch (err) {
        if (mounted) {
          setSetupError(`Failed to restore your session: ${toErrorMessage(err, 'Please sign in again.')}`);
        }
      } finally {
        if (mounted) setIsLoading(false);
      }
    };

    initAuth();

    // Covers password login, email-confirmation links (detectSessionInUrl) and sign out.
    const { data: listener } = authService.onAuthStateChange(async (event, session) => {
      if (!mounted) return;
      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
      }
      if (session?.user) {
        hadSessionRef.current = true;
        setSessionNotice(null);
        setUser(session.user as User);
        await hydrateUser(session.user as User);
      } else {
        // Session expired, was invalidated, or the user signed out. Clear all
        // privileged state before any guarded route can evaluate it.
        if (hadSessionRef.current) {
          setSessionNotice('Your session has ended. Please sign in again to continue.');
        }
        hadSessionRef.current = false;
        setIsPasswordRecovery(false);
        setUser(null);
        setProfile(null);
        setManufacturer(null);
        setSetupError(null);
      }
      setIsLoading(false);
    });

    return () => {
      mounted = false;
      listener?.subscription.unsubscribe();
    };
  }, [hydrateUser]);

  const login = async (email: string, password: string) => {
    setIsLoading(true);
    const { user: authedUser, error, profileError } = await authService.signIn(email, password);

    if (!error && authedUser) {
      hadSessionRef.current = true;
      setSessionNotice(null);
      setUser(authedUser as User);
      if (profileError) {
        setProfile(null);
        setSetupError(`We couldn't load your profile: ${profileError}`);
      } else {
        await hydrateUser(authedUser as User);
      }
    }

    setIsLoading(false);
    return { error };
  };

  const signup = async (params: SignUpParams) => {
    setIsLoading(true);
    const { error, needsEmailConfirmation } = await authService.signUp(params);

    // Deliberately no setUser()/setProfile() here. When email confirmation is
    // enabled Supabase returns a user without a session; treating that as an
    // authenticated session would be incorrect and would be lost on refresh.
    setIsLoading(false);
    return { error, needsEmailConfirmation };
  };

  const logout = async () => {
    setIsLoading(true);
    // Explicit sign-out should not raise an "expired session" notice.
    hadSessionRef.current = false;
    const { error } = await authService.signOut();
    setUser(null);
    setProfile(null);
    setManufacturer(null);
    setSetupError(error ? `Sign out failed: ${error.message}` : null);
    setIsLoading(false);
  };

  const refreshProfile = async () => {
    if (user?.id) {
      await hydrateUser(user as User);
    }
  };

  const retryManufacturerSetup = async () => {
    if (!user?.id) {
      const message = 'You must be signed in to finish workshop setup.';
      setSetupError(message);
      return { error: message };
    }

    setIsLoading(true);
    const { error } = await authService.reconcileManufacturerProfile(user as User);
    if (error) {
      setSetupError(`Workshop setup could not be completed: ${error}`);
      setIsLoading(false);
      return { error };
    }

    const updated = await manufacturerService.getManufacturerByUserId(user.id);
    if (!updated) {
      const message = 'Your workshop profile was set up but could not be loaded. Please refresh the page.';
      setSetupError(message);
      setIsLoading(false);
      return { error: message };
    }
    setManufacturer(updated);
    setSetupError(null);
    setIsLoading(false);
    return { error: null };
  };

  const clearSetupError = () => setSetupError(null);
  const clearSessionNotice = () => setSessionNotice(null);
  const clearPasswordRecovery = () => setIsPasswordRecovery(false);

  const role = profile?.role || null;
  const isAuthenticated = Boolean(user);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        manufacturer,
        role,
        isAuthenticated,
        isLoading,
        setupError,
        sessionNotice,
        clearSessionNotice,
        isPasswordRecovery,
        clearPasswordRecovery,
        login,
        signup,
        logout,
        refreshProfile,
        retryManufacturerSetup,
        clearSetupError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
