import React, { useState } from 'react';

interface NeonPasswordChangeGateProps {
  token: string;
  onComplete: () => void;
  heading?: string;
}

export const NeonPasswordChangeGate: React.FC<NeonPasswordChangeGateProps> = ({
  token,
  onComplete,
  heading = 'Update your password',
}) => {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (newPassword.length < 12) {
      setError('Your new password must be at least 12 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('The new passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const response = await fetch('/api/neon-auth?action=change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.success) {
        setError(result.error || 'Your password could not be updated.');
        return;
      }
      onComplete();
    } catch {
      setError('Could not connect to the account service. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#07090d] text-white flex items-center justify-center px-5 py-12">
      <form onSubmit={submit} className="w-full max-w-md rounded-xl border border-[#d4af37]/25 bg-[#101217] p-7 shadow-2xl space-y-5">
        <div>
          <p className="text-[10px] uppercase tracking-[0.24em] text-[#d4af37]">WEST MUN Account Security</p>
          <h1 className="mt-3 text-2xl font-semibold">{heading}</h1>
          <p className="mt-2 text-sm leading-relaxed text-neutral-400">
            Your administrator assigned a temporary password. Choose a new password before continuing.
          </p>
        </div>
        {error && <p role="alert" className="rounded-md border border-red-500/30 bg-red-950/30 p-3 text-sm text-red-300">{error}</p>}
        <label className="block space-y-2">
          <span className="text-xs text-neutral-300">Current password</span>
          <input required type="password" autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className="w-full rounded-md border border-white/10 bg-black/30 px-3 py-3 text-sm outline-none focus:border-[#d4af37]/60" />
        </label>
        <label className="block space-y-2">
          <span className="text-xs text-neutral-300">New password</span>
          <input required minLength={12} type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="w-full rounded-md border border-white/10 bg-black/30 px-3 py-3 text-sm outline-none focus:border-[#d4af37]/60" />
        </label>
        <label className="block space-y-2">
          <span className="text-xs text-neutral-300">Confirm new password</span>
          <input required minLength={12} type="password" autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="w-full rounded-md border border-white/10 bg-black/30 px-3 py-3 text-sm outline-none focus:border-[#d4af37]/60" />
        </label>
        <button disabled={busy} type="submit" className="w-full rounded-md bg-[#d4af37] px-4 py-3 text-sm font-semibold text-black disabled:opacity-50">
          {busy ? 'Updating…' : 'Update password and continue'}
        </button>
      </form>
    </div>
  );
};
