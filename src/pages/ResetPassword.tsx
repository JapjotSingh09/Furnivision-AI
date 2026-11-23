import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, KeyRound, Loader2, AlertCircle, Mail, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { authService } from '../services/authService';

type Mode = 'request' | 'update';

/**
 * Password recovery page.
 *
 * - Direct visit: request a reset link (generic success, no email enumeration).
 * - Recovery link: Supabase creates a recovery session (PASSWORD_RECOVERY) and
 *   this page shows the "set a new password" form.
 * - Invalid / expired links show a clear state with a way to request a new one.
 * No token or password is ever logged or persisted in local storage.
 */
export const ResetPassword: React.FC = () => {
  const { isPasswordRecovery, clearPasswordRecovery, isLoading } = useAuth();
  const [overrideMode, setOverrideMode] = useState<Mode | null>(null);
  const [showLinkWarning, setShowLinkWarning] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Derive the view from the external signals (recovery event + URL fragment)
  // during render instead of mirroring them into state in an effect.
  const fragment = window.location.hash + window.location.search;
  const hasLinkError = /error=|error_code=|error_description=/.test(fragment);
  const looksLikeRecovery = /type=recovery|access_token=|refresh_token=/.test(fragment);
  const recoveryDetected = isPasswordRecovery || looksLikeRecovery;
  const mode: Mode = overrideMode ?? (recoveryDetected && !hasLinkError ? 'update' : 'request');
  const linkInvalid = hasLinkError || showLinkWarning;

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSuccess(null);
    const { error: resetError } = await authService.resetPassword(email.trim());
    setBusy(false);
    if (resetError) {
      setError(resetError.message);
      return;
    }
    // Deliberately generic: never reveal whether the address is registered.
    setSuccess('If an account exists for that address, a password reset link has been sent. Check your inbox.');
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (password !== confirmPassword) {
      setError('The two passwords do not match.');
      return;
    }
    const check = authService.validatePassword(password);
    if (!check.valid) {
      setError(check.error || 'Choose a stronger password.');
      return;
    }

    setBusy(true);
    const { error: updateError } = await authService.updatePassword(password);
    setBusy(false);
    setPassword('');
    setConfirmPassword('');

    if (updateError) {
      // Most often an expired/invalid recovery session.
      setShowLinkWarning(true);
      setOverrideMode('request');
      setError('This reset link is invalid or has expired. Request a new one below.');
      return;
    }
    clearPasswordRecovery();
    setSuccess('Your password has been updated. You can now sign in with the new password.');
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md bg-white rounded-3xl p-8 border border-[#E5E1D8] shadow-sm">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-11 h-11 rounded-2xl bg-[#354B3A]/10 text-[#354B3A] flex items-center justify-center">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-serif text-xl font-bold text-[#252525]">
              {mode === 'update' ? 'Set a new password' : 'Reset your password'}
            </h1>
            <p className="text-[11px] text-[#777777]">
              {mode === 'update'
                ? 'Choose a strong password for your FurniVision AI account.'
                : 'We will email you a secure link to choose a new password.'}
            </p>
          </div>
        </div>

        {isLoading && mode === 'update' ? (
          <div className="flex flex-col items-center gap-2 py-8 text-[#354B3A]">
            <Loader2 className="w-6 h-6 animate-spin" />
            <p className="text-xs text-[#777777]">Verifying your reset link…</p>
          </div>
        ) : (
          <>
            {linkInvalid && mode === 'request' && (
              <div className="mb-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>This reset link is invalid or has expired. Enter your email to request a new one.</span>
              </div>
            )}

            {error && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2" role="alert">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {success && (
              <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{success}</span>
              </div>
            )}

            {mode === 'request' ? (
              <form onSubmit={handleRequest} className="space-y-4">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#252525] mb-1">
                    Email address
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full px-4 py-2.5 rounded-xl border border-[#E5E1D8] text-xs focus:outline-none focus:border-[#354B3A]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-3 rounded-xl bg-[#354B3A] text-white text-xs font-semibold hover:bg-[#2B3D2F] transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
                  {busy ? 'Sending…' : 'Send reset link'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleUpdate} className="space-y-4">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#252525] mb-1">
                    New password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-[#E5E1D8] text-xs focus:outline-none focus:border-[#354B3A]"
                  />
                  <p className="mt-1 text-[10px] text-[#777777]">At least 8 characters, with a letter and a number.</p>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#252525] mb-1">
                    Confirm new password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-[#E5E1D8] text-xs focus:outline-none focus:border-[#354B3A]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-3 rounded-xl bg-[#354B3A] text-white text-xs font-semibold hover:bg-[#2B3D2F] transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                  {busy ? 'Updating…' : 'Update password'}
                </button>
              </form>
            )}

            <div className="mt-6 pt-4 border-t border-[#E5E1D8] space-y-2 text-center">
              {mode === 'update' && (
                <button
                  type="button"
                  onClick={() => { setShowLinkWarning(false); setError(null); setOverrideMode('request'); }}
                  className="block w-full text-xs font-semibold text-[#354B3A] hover:underline cursor-pointer"
                >
                  Need a new link?
                </button>
              )}
              <Link to="/" className="inline-flex items-center gap-1.5 text-xs text-[#777777] hover:text-[#354B3A]">
                <ArrowLeft className="w-3.5 h-3.5" /> Back to home
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default ResetPassword;
