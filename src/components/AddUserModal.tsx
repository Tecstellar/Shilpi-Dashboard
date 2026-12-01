import React, { useState } from 'react';
import { X, UserPlus, CheckCircle2, Shield } from 'lucide-react';
import { ADMIN_NAV_GROUPS } from './AdminSidebar';
import { createConsoleUser } from '@/lib/api';

interface AddUserModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUserAdded?: (user: any) => void;
}

const ALL_SIDEBAR_PERMISSIONS = ADMIN_NAV_GROUPS.flatMap((g) =>
  g.items.flatMap((item) =>
    item.children && item.children.length > 0
      ? [{ id: item.id, label: item.label, group: g.title }].concat(
          item.children.map((c) => ({ id: c.id, label: c.label, group: g.title }))
        )
      : [{ id: item.id, label: item.label, group: g.title }]
  )
).concat({
  id: 'privacy-policy',
  label: 'Privacy Policy',
  group: 'Legal',
});

export const AddUserModal: React.FC<AddUserModalProps> = ({
  isOpen,
  onClose,
  onUserAdded,
}) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'Admin' | 'Staff'>('Staff');
  const [accessLevel, setAccessLevel] = useState<'Full Access' | 'Partial Access' | 'Restricted Access'>('Full Access');
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>(() =>
    ALL_SIDEBAR_PERMISSIONS.map((p) => p.id)
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  if (!isOpen) return null;

  const handleAccessLevelChange = (lvl: 'Full Access' | 'Partial Access' | 'Restricted Access') => {
    setAccessLevel(lvl);
    if (lvl === 'Full Access') {
      setSelectedPermissions(ALL_SIDEBAR_PERMISSIONS.map((p) => p.id));
    } else if (lvl === 'Partial Access') {
      setSelectedPermissions([
        'founder-dashboard',
        'product-analytics',
        'daily-user-matrix',
        'daily-order-matrix',
        'overview',
        'customer-tagging',
        'shop-analytics',
        'user-details',
        'support',
        'push-notification',
      ]);
    } else if (lvl === 'Restricted Access') {
      setSelectedPermissions(['founder-dashboard', 'customer-tagging', 'overview']);
    }
  };

  const togglePermission = (id: string) => {
    setSelectedPermissions((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    setSelectedPermissions(ALL_SIDEBAR_PERMISSIONS.map((p) => p.id));
  };

  const handleClearAll = () => {
    setSelectedPermissions([]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    setLoading(true);
    const res = await createConsoleUser({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password,
      role,
      accessLevel,
      permissions: accessLevel === 'Full Access' ? [] : selectedPermissions,
    });
    setLoading(false);

    if (!res.success || !res.user) {
      setError(res.message || 'Unable to create console account.');
      return;
    }

    setSuccess(true);
    onUserAdded?.(res.user);
    setTimeout(() => {
      setSuccess(false);
      setName('');
      setEmail('');
      setPassword('');
      setRole('Staff');
      setAccessLevel('Full Access');
      setSelectedPermissions(ALL_SIDEBAR_PERMISSIONS.map((p) => p.id));
      onClose();
    }, 900);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-black/10 animate-in fade-in zoom-in-95 duration-150 max-h-[90vh] flex flex-col">
        {/* Modal Header */}
        <div className="flex items-center justify-between pb-4 border-b border-black/[0.16] shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#ffeef4] text-[#e8276b] flex items-center justify-center">
              <UserPlus className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#121214]">Add User Account</h3>
              <p className="text-xs text-[#71717a]">Provision Admin or Staff credentials</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-[#71717a] hover:text-[#121214] hover:bg-[#faf8f9]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {success ? (
          <div className="py-12 text-center space-y-3">
            <CheckCircle2 className="w-12 h-12 text-[#e8276b] mx-auto animate-bounce" />
            <h4 className="text-sm font-bold text-[#121214]">Account Provisioned Successfully</h4>
            <p className="text-xs text-[#71717a]">
              {role} account for {name} ({accessLevel}) is now active.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4 overflow-y-auto pr-1 flex-1">
            {error && (
              <div className="p-3 rounded-xl bg-[#ffeef4] border border-[#e8276b]/30 text-xs text-[#a50f45] font-semibold">
                {error}
              </div>
            )}
            {/* 1. Name */}
            <div>
              <label className="block text-xs font-bold text-[#121214] mb-1">
                Name <span className="text-[#e8276b]">*</span>
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Ramesh Varma"
                className="w-full bg-[#faf8f9] border border-black/[0.12] rounded-xl px-3.5 py-2.5 text-xs text-[#121214] focus:outline-none focus:border-[#e8276b]"
              />
            </div>

            {/* 2. Email */}
            <div>
              <label className="block text-xs font-bold text-[#121214] mb-1">
                Email <span className="text-[#e8276b]">*</span>
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ramesh@shilpi.co"
                className="w-full bg-[#faf8f9] border border-black/[0.12] rounded-xl px-3.5 py-2.5 text-xs text-[#121214] focus:outline-none focus:border-[#e8276b]"
              />
            </div>

            {/* 3. Password */}
            <div>
              <label className="block text-xs font-bold text-[#121214] mb-1">
                Password <span className="text-[#e8276b]">*</span>
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter secure initial password"
                className="w-full bg-[#faf8f9] border border-black/[0.12] rounded-xl px-3.5 py-2.5 text-xs text-[#121214] focus:outline-none focus:border-[#e8276b]"
              />
            </div>

            {/* 4. Role (Admin or Staff) */}
            <div>
              <label className="block text-xs font-bold text-[#121214] mb-1">
                Role <span className="text-[#e8276b]">*</span>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setRole('Admin')}
                  className={`py-2.5 px-4 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-2 ${
                    role === 'Admin'
                      ? 'bg-[#121214] text-white border-[#121214] shadow-sm'
                      : 'bg-[#faf8f9] text-[#52525b] border-black/[0.16] hover:border-black/20'
                  }`}
                >
                  <Shield className="w-3.5 h-3.5 text-[#ff4f76]" />
                  <span>Admin</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRole('Staff')}
                  className={`py-2.5 px-4 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-2 ${
                    role === 'Staff'
                      ? 'bg-[#121214] text-white border-[#121214] shadow-sm'
                      : 'bg-[#faf8f9] text-[#52525b] border-black/[0.16] hover:border-black/20'
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5 text-[#e8276b]" />
                  <span>Staff</span>
                </button>
              </div>
            </div>

            {/* 5. Access Level Dropdown */}
            <div>
              <label className="block text-xs font-bold text-[#121214] mb-1">
                Access Level <span className="text-[#e8276b]">*</span>
              </label>
              <select
                value={accessLevel}
                onChange={(e) => handleAccessLevelChange(e.target.value as any)}
                className="w-full bg-[#faf8f9] border border-black/[0.12] rounded-xl px-3.5 py-2.5 text-xs text-[#121214] font-semibold focus:outline-none focus:border-[#e8276b]"
              >
                <option value="Full Access">Full Access (All Modules)</option>
                <option value="Partial Access">Partial Access (Standard Operational Set)</option>
                <option value="Restricted Access">Restricted Access (Custom Sidebar Checkboxes)</option>
              </select>
            </div>

            {/* 6. Restricted Access Checkboxes */}
            {accessLevel === 'Restricted Access' && (
              <div className="p-3.5 rounded-2xl bg-[#faf8f9] border border-black/[0.16] space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-[#121214]">Sidebar Permissions</h4>
                    <p className="text-[11px] text-[#71717a]">Select modules this user is permitted to access</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleSelectAll}
                      className="text-[10px] font-bold text-[#e8276b] hover:underline"
                    >
                      Select All
                    </button>
                    <span className="text-[#71717a] text-[10px]">·</span>
                    <button
                      type="button"
                      onClick={handleClearAll}
                      className="text-[10px] font-bold text-[#71717a] hover:underline"
                    >
                      Clear
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto p-1 pr-2">
                  {ALL_SIDEBAR_PERMISSIONS.map((perm) => {
                    const isChecked = selectedPermissions.includes(perm.id);
                    return (
                      <label
                        key={perm.id}
                        onClick={() => togglePermission(perm.id)}
                        className={`flex items-center gap-2 p-2 rounded-xl border text-xs cursor-pointer select-none transition-all ${
                          isChecked
                            ? 'bg-white border-[#e8276b]/40 text-[#121214] font-semibold shadow-xs'
                            : 'bg-white/50 border-black/[0.16] text-[#71717a]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => {}} // handled by parent onClick
                          className="w-3.5 h-3.5 rounded text-[#e8276b] accent-[#e8276b]"
                        />
                        <span className="truncate">{perm.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Submit Actions */}
            <div className="pt-2 flex gap-3 shrink-0">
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
                className="flex-1 py-2.5 rounded-xl bg-[#e8276b] hover:bg-[#c71957] text-white text-xs font-bold uppercase tracking-wider transition-colors shadow-sm disabled:opacity-60"
              >
                {loading ? 'Creating...' : 'Create Account'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default AddUserModal;
