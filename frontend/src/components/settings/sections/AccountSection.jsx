import React, { useState } from 'react';
import { UserCheck, Mail, Calendar, LogOut, Trash2, ShieldAlert, Hash } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { deleteAccount } from '../../../services/settingsApi';
import { formatMemberSinceDate } from './ProfileSection';
import DeleteAccountModal from './DeleteAccountModal';

export const AccountSection = ({ onToast, onOpenLogoutModal }) => {
  const { user, logout } = useAuth();
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const getInitials = (name) => {
    if (!name) return 'U';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  const handleDeleteAccountConfirm = async (password) => {
    setIsDeleting(true);
    try {
      await deleteAccount({ password });
      if (onToast) onToast('Your account has been deleted.', 'success');
      setIsDeleteModalOpen(false);
      // Log out
      await logout();
      if (typeof window !== 'undefined' && window.location) {
        window.location.href = '/login';
      }
    } catch (err) {
      const isPasswordError =
        err?.message?.toLowerCase().includes('incorrect password') ||
        err?.message?.toLowerCase().includes('password');
      if (!isPasswordError && onToast) {
        onToast(err.message || 'Failed to delete account.', 'error');
      }
      throw err;
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="p-5 sm:p-6 rounded-2xl bg-dark-900 border border-dark-750/80 shadow-sm space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3 pb-5 border-b border-dark-800">
        <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
          <UserCheck className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
            Account & Session
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Manage your account information, active session, and account security.
          </p>
        </div>
      </div>

      {/* Account Profile Card */}
      <div className="p-5 rounded-2xl bg-dark-850/60 border border-dark-750/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-600 to-emerald-800 text-white font-mono font-bold text-lg flex items-center justify-center shadow-lg shadow-emerald-950/50 shrink-0">
            {getInitials(user?.display_name)}
          </div>
          <div className="min-w-0">
            <h3 className="text-base font-bold text-white truncate">
              {user?.display_name || 'Developer'}
            </h3>
            <p className="text-xs text-slate-400 font-mono truncate flex items-center gap-1.5 mt-0.5">
              <Mail className="w-3.5 h-3.5 text-slate-500" />
              <span>{user?.email || '—'}</span>
            </p>
            <div className="flex items-center gap-3 text-[11px] font-mono text-slate-500 mt-2 flex-wrap">
              <span className="flex items-center gap-1">
                <Hash className="w-3 h-3" />
                <span>ID: #{user?.id || '—'}</span>
              </span>
              <span className="flex items-center gap-1">
                <Calendar className="w-3 h-3" />
                <span>Joined {user?.created_at ? formatMemberSinceDate(user.created_at) : 'Active'}</span>
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenLogoutModal}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-dark-800 hover:bg-dark-750 text-slate-300 hover:text-white border border-dark-700/80 text-xs font-semibold transition-all cursor-pointer shadow-sm self-start sm:self-auto shrink-0"
        >
          <LogOut className="w-3.5 h-3.5 text-emerald-400" />
          <span>Log Out</span>
        </button>
      </div>

      {/* Danger Zone */}
      <div className="p-5 rounded-2xl bg-rose-950/20 border border-rose-900/40 space-y-4">
        <div className="flex items-center gap-2 text-rose-400">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <h3 className="text-sm font-bold uppercase tracking-wider font-mono">
            Danger Zone
          </h3>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h4 className="text-sm font-semibold text-white">Permanently Delete Account</h4>
            <p className="text-xs text-slate-400 mt-1 max-w-lg leading-relaxed">
              Permanently delete your account and all associated analysis history, saved results, and preferences. This action cannot be undone.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setIsDeleteModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600/20 hover:bg-rose-600 border border-rose-500/40 hover:border-rose-500 text-rose-300 hover:text-white text-xs font-semibold transition-all cursor-pointer shrink-0 shadow-sm"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete Account</span>
          </button>
        </div>
      </div>

      {/* Confirmation Modal */}
      <DeleteAccountModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleDeleteAccountConfirm}
        isDeleting={isDeleting}
      />
    </div>
  );
};

export default AccountSection;

