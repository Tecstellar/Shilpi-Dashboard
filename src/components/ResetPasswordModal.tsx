import React, { useState, useEffect } from 'react';
import { X, KeyRound, CheckCircle2 } from 'lucide-react';
import { fetchConsoleUsers, resetConsoleUserPassword, BackendConsoleUser } from '@/lib/api';

interface ResetPasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultEmail?: string;
}

export const ResetPasswordModal: React.FC<ResetPasswordModalProps> = ({
  isOpen,
  onClose,
  defaultEmail = 'info@tecstellar.com',
}) => {
  const [targetAccount, setTargetAccount] = useState(defaultEmail);
  const [dbUsers, setDbUsers] = useState<BackendConsoleUser[]>([]);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setTargetAccount(defaultEmail);
      fetchConsoleUsers().then(setDbUsers);
    }
  }, [isOpen, defaultEmail]);

  if (!isOpen) return null;

  const accountEmails = Array.from(
    new Set([defaultEmail, ...dbUsers.map((u) => u.email)])
  ).filter(Boolean);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match. Please re-enter.');
      return;
    }

    setLoading(true);
    const res = await resetConsoleUserPassword({
      email: targetAccount.trim().toLowerCase(),
      currentPassword,
      newPassword,
    });
    setLoading(false);

    if (!res.success) {
      setError(res.message || 'Failed to update password.');
      return;
    }

    setSuccess(true);
    setTimeout(() => {
      setSuccess(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      onClose();
    }, 950);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-black/10 animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between pb-4 border-b border-black/[0.16]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#ffeef4] text-[#e8276b] flex items-center justify-center">
              <KeyRound className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#121214]">Reset Console Password</h3>
              <p className="text-xs text-[#71717a]">Persisted in AWS RDS console credentials</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-[#71717a] hover:text-[#121214] hover:bg-[#faf8f9]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {success ? (
          <div className="py-10 text-center space-y-3">
            <CheckCircle2 className="w-12 h-12 text-[#e8276b] mx-auto" />
            <h4 className="text-sm font-bold text-[#121214]">Password Updated in Database</h4>
            <p className="text-xs text-[#71717a]">
              {targetAccount} can now sign in immediately with the new password.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            {error && (
              <div className="p-3 rounded-xl bg-[#ffeef4] border border-[#e8276b]/30 text-xs text-[#a50f45] font-medium">
                {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-[#121214] mb-1">
                Target User / Email
              </label>
              <select
                value={targetAccount}
                onChange={(e) => setTargetAccount(e.target.value)}
                className="w-full bg-[#faf8f9] border border-black/[0.12] rounded-xl px-3.5 py-2.5 text-xs font-semibold text-[#121214] focus:outline-none focus:border-[#e8276b]"
              >
                {accountEmails.map((em) => (
                  <option key={em} value={em}>
                    {em}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#121214] mb-1">
                Current Password (or Super Admin Password) <span className="text-[#e8276b]">*</span>
              </label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter current password"
                className="w-full bg-[#faf8f9] border border-black/[0.12] rounded-xl px-3.5 py-2.5 text-xs text-[#121214] focus:outline-none focus:border-[#e8276b]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#121214] mb-1">
                  New Password <span className="text-[#e8276b]">*</span>
                </label>
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min 6 characters"
                  className="w-full bg-[#faf8f9] border border-black/[0.12] rounded-xl px-3.5 py-2.5 text-xs text-[#121214] focus:outline-none focus:border-[#e8276b]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#121214] mb-1">
                  Confirm Password <span className="text-[#e8276b]">*</span>
                </label>
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full bg-[#faf8f9] border border-black/[0.12] rounded-xl px-3.5 py-2.5 text-xs text-[#121214] focus:outline-none focus:border-[#e8276b]"
                />
              </div>
            </div>

            <div className="pt-2 flex gap-3">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-2.5 rounded-xl border border-black/10 text-xs font-bold text-[#71717a] hover:text-[#121214]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 py-2.5 rounded-xl bg-[#121214] hover:bg-[#e8276b] text-white text-xs font-bold uppercase tracking-wider transition-colors shadow-sm disabled:opacity-60"
              >
                {loading ? 'Updating...' : 'Update Password'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default ResetPasswordModal;
