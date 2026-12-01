import React, { useState, useEffect } from 'react';
import { User, Mail, AlertCircle, Loader2, Save, Calendar, Hash } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { updateProfile } from '../../../services/settingsApi';

export const formatMemberSinceDate = (isoString) => {
  if (!isoString) return 'Active';
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return 'Active';
    const day = d.getDate();
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const month = months[d.getMonth()];
    const year = d.getFullYear();
    let hours = d.getHours();
    const minutes = d.getMinutes().toString().padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12;
    return `${day} ${month} ${year} · ${hours}:${minutes} ${ampm}`;
  } catch {
    return 'Active';
  }
};

export const ProfileSection = ({ onToast }) => {
  const { user, updateUser } = useAuth();
  const [displayName, setDisplayName] = useState(user?.display_name || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (user?.display_name !== undefined) {
      setDisplayName(user.display_name || '');
    }
  }, [user?.display_name]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading || displayName.trim() === (user?.display_name || '').trim()) {
      return;
    }
    setError(null);

    const cleanName = displayName.trim();
    if (cleanName.length < 2) {
      setError('Display name must be at least 2 characters long.');
      return;
    }
    if (cleanName.length > 100) {
      setError('Display name cannot exceed 100 characters.');
      return;
    }

    setLoading(true);
    try {
      const res = await updateProfile({ display_name: cleanName });
      if (res?.user) {
        updateUser(res.user);
      } else {
        updateUser({ display_name: cleanName });
      }
      if (onToast) onToast('Profile updated successfully!', 'success');
    } catch (err) {
      setError(err.message || 'Failed to update profile.');
      if (onToast) onToast(err.message || 'Failed to update profile.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-5 sm:p-6 rounded-2xl bg-dark-900 border border-dark-750/80 shadow-sm space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3 pb-5 border-b border-dark-800">
        <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
          <User className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
            Profile Settings
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Manage your display name and account information.
          </p>
        </div>
      </div>

      {error && (
        <div role="alert" className="p-3.5 rounded-xl bg-rose-950/40 border border-rose-800/60 text-rose-300 text-xs flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Email Address (Read-only) */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-mono font-medium text-slate-300 flex items-center gap-1.5">
              <span>Registered Email</span>
              {(user?.email_verified || user?.is_verified) && (
                <span className="text-[10px] text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-1.5 py-0.2 rounded">
                  Verified
                </span>
              )}
            </label>
            <span className="text-[11px] text-slate-500 font-mono">Primary identifier</span>
          </div>
          <div className="relative">
            <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="email"
              value={user?.email || ''}
              disabled
              aria-label="Registered Email"
              className="w-full bg-dark-850/60 border border-dark-700/60 rounded-xl pl-10 pr-4 py-2.5 text-xs text-slate-400 font-mono cursor-not-allowed selection:bg-none"
            />
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            Your email address is linked to your account and cannot be changed.
          </p>
        </div>

        {/* Display Name */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="settings-display-name" className="text-xs font-mono font-medium text-slate-300">
              Display Name
            </label>
            <span className="text-[11px] text-slate-500 font-mono">
              {displayName.length}/100 chars
            </span>
          </div>
          <div className="relative">
            <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              id="settings-display-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g. Jane Developer"
              disabled={loading}
              maxLength={100}
              className="w-full bg-dark-850 border border-dark-700/80 rounded-xl pl-10 pr-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all font-sans"
            />
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            This name appears on your dashboard and analysis history exports.
          </p>
        </div>

        {/* Metadata info cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <div className="p-3 rounded-xl bg-dark-850/50 border border-dark-700/80 flex items-center gap-3">
            <Hash className="w-4 h-4 text-slate-400" />
            <div>
              <div className="text-[10px] font-mono text-slate-500 uppercase">User Account ID</div>
              <div className="text-xs font-mono text-slate-300 font-semibold">#{user?.id || '—'}</div>
            </div>
          </div>
          <div className="p-3 rounded-xl bg-dark-850/50 border border-dark-700/80 flex items-center gap-3">
            <Calendar className="w-4 h-4 text-slate-400" />
            <div>
              <div className="text-[10px] font-mono text-slate-500 uppercase">Member Since</div>
              <div className="text-xs font-mono text-slate-300 font-semibold">
                {user?.created_at ? formatMemberSinceDate(user.created_at) : 'Active'}
              </div>
            </div>
          </div>
        </div>

        {/* Submit */}
        <div className="flex items-center justify-end pt-3">
          <button
            type="submit"
            disabled={loading || displayName.trim() === (user?.display_name || '').trim()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 disabled:opacity-50 text-xs font-semibold text-white transition-all shadow-md shadow-emerald-950/40 cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            {loading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-100" />
                <span>Saving Profile...</span>
              </>
            ) : (
              <>
                <Save className="w-3.5 h-3.5" />
                <span>Save Profile Changes</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default ProfileSection;

