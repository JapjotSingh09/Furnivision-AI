import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { UserRound, Mail, KeyRound, ShieldCheck, Loader2, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { authService } from '../services/authService';

/** Protected account page: only editable fields are exposed; privileged
 * fields (role, verification) are shown read-only and never sent on update. */
export const Account: React.FC = () => {
  const { user, profile, manufacturer, role, isPasswordRecovery, refreshProfile } = useAuth();

  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState<'profile' | 'email' | 'password' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const finish = async (task: 'profile' | 'email' | 'password', message: string) => {
    setBusy(null);
    setSuccess(message);
    setError(null);
    if (task === 'profile' || task === 'email') await refreshProfile();
  };

  const handleProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setBusy('profile'); setError(null); setSuccess(null);
    const { error: updateError } = await authService.updateProfile(profile.id, {
      full_name: fullName.trim(),
      phone: phone.trim() || null,
    });
    if (updateError) { setBusy(null); setError(updateError.message); return; }
    await finish('profile', 'Profile details saved.');
  };

  const handleEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy('email'); setError(null); setSuccess(null);
    const { error: updateError } = await authService.updateEmail(newEmail.trim());
    if (updateError) { setBusy(null); setError(updateError.message); return; }
    setNewEmail('');
    await finish('email', 'Confirmation instructions were sent to the new address. Your email changes once confirmed.');
  };

  const handlePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy('password'); setError(null); setSuccess(null);
    if (newPassword !== confirmPassword) {
      setBusy(null); setError('The two passwords do not match.'); return;
    }
    const { error: updateError } = await authService.updatePassword(newPassword);
    if (updateError) { setBusy(null); setError(updateError.message); return; }
    setNewPassword(''); setConfirmPassword('');
    await finish('password', 'Password updated.');
  };

  return (
    <div className="py-12 bg-[#F7F5F0] min-h-screen">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <span className="text-xs font-bold uppercase tracking-widest text-[#C47C58]">Your account</span>
          <h1 className="font-serif text-3xl font-medium text-[#252525] mt-1">Account settings</h1>
          <p className="text-xs text-[#777777] mt-1">
            Only your display name and phone number are editable here. Role and verification status are managed by FurniVision AI.
          </p>
        </div>

        {error && (
          <div className="mb-6 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2" role="alert">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" /><span>{error}</span>
          </div>
        )}
        {success && (
          <div className="mb-6 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" /><span>{success}</span>
          </div>
        )}
        {isPasswordRecovery && (
          <div className="mb-6 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
            A password recovery is in progress. Use the <Link to="/reset-password" className="font-semibold underline">reset page</Link> to complete it.
          </div>
        )}

        <div className="space-y-6">
          {/* Read-only identity / privileged fields */}
          <section className="bg-white rounded-2xl border border-[#E5E1D8] p-6">
            <h2 className="font-serif text-lg font-semibold text-[#252525] mb-4 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#C47C58]" /> Account identity
            </h2>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div><dt className="text-[#777777]">Email</dt><dd className="font-medium text-[#252525] mt-0.5">{profile?.email || user?.email}</dd></div>
              <div><dt className="text-[#777777]">Role</dt><dd className="font-medium text-[#252525] mt-0.5 capitalize">{role || '—'}</dd></div>
              <div><dt className="text-[#777777]">Workshop</dt><dd className="font-medium text-[#252525] mt-0.5">{manufacturer?.business_name || 'None'}</dd></div>
              <div>
                <dt className="text-[#777777]">Verification</dt>
                <dd className="font-medium text-[#252525] mt-0.5">
                  {manufacturer ? (manufacturer.is_verified ? 'Verified' : 'Pending verification') : '—'}
                </dd>
              </div>
            </dl>
          </section>

          {/* Editable profile fields */}
          <section className="bg-white rounded-2xl border border-[#E5E1D8] p-6">
            <h2 className="font-serif text-lg font-semibold text-[#252525] mb-4 flex items-center gap-2">
              <UserRound className="w-4 h-4 text-[#C47C58]" /> Personal details
            </h2>
            <form onSubmit={handleProfile} className="space-y-4">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#252525] mb-1">Display name</label>
                <input
                  type="text" maxLength={120} value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-[#E5E1D8] text-xs focus:outline-none focus:border-[#354B3A]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#252525] mb-1">Phone number</label>
                <input
                  type="tel" maxLength={30} value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-[#E5E1D8] text-xs focus:outline-none focus:border-[#354B3A]"
                />
              </div>
              <button
                type="submit" disabled={busy !== null}
                className="px-6 py-2.5 rounded-xl bg-[#354B3A] text-white text-xs font-semibold hover:bg-[#2B3D2F] disabled:opacity-50 cursor-pointer flex items-center gap-2"
              >
                {busy === 'profile' && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Save details
              </button>
            </form>
          </section>

          {/* Email via Supabase confirmation flow */}
          <section className="bg-white rounded-2xl border border-[#E5E1D8] p-6">
            <h2 className="font-serif text-lg font-semibold text-[#252525] mb-4 flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#C47C58]" /> Change email
            </h2>
            <form onSubmit={handleEmail} className="space-y-4">
              <p className="text-[11px] text-[#777777]">
                A confirmation link will be sent to the new address. The change is not applied until confirmed.
              </p>
              <input
                type="email" required value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="new-address@example.com"
                className="w-full px-4 py-2.5 rounded-xl border border-[#E5E1D8] text-xs focus:outline-none focus:border-[#354B3A]"
              />
              <button
                type="submit" disabled={busy !== null}
                className="px-6 py-2.5 rounded-xl border border-[#354B3A] text-[#354B3A] text-xs font-semibold hover:bg-[#354B3A]/5 disabled:opacity-50 cursor-pointer flex items-center gap-2"
              >
                {busy === 'email' && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Request email change
              </button>
            </form>
          </section>

          {/* Authenticated password change */}
          <section className="bg-white rounded-2xl border border-[#E5E1D8] p-6">
            <h2 className="font-serif text-lg font-semibold text-[#252525] mb-4 flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#C47C58]" /> Change password
            </h2>
            <form onSubmit={handlePassword} className="space-y-4">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#252525] mb-1">New password</label>
                <input
                  type="password" required minLength={8} value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-[#E5E1D8] text-xs focus:outline-none focus:border-[#354B3A]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#252525] mb-1">Confirm password</label>
                <input
                  type="password" required minLength={8} value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-[#E5E1D8] text-xs focus:outline-none focus:border-[#354B3A]"
                />
              </div>
              <button
                type="submit" disabled={busy !== null}
                className="px-6 py-2.5 rounded-xl bg-[#354B3A] text-white text-xs font-semibold hover:bg-[#2B3D2F] disabled:opacity-50 cursor-pointer flex items-center gap-2"
              >
                {busy === 'password' && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Update password
              </button>
            </form>
            <p className="mt-3 text-[11px] text-[#777777]">
              Forgot your password? <Link to="/reset-password" className="text-[#354B3A] font-semibold underline">Use the reset page</Link>.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
};

export default Account;
