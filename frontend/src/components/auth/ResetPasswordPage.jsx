import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Lock, Eye, EyeOff, ArrowRight, AlertCircle, Loader2, CheckCircle2 } from 'lucide-react';
import authApi from '../../services/authApi';
import { useToast } from '../../context/ToastContext';

export const ResetPasswordPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = (searchParams.get('token') || '').trim();
  const { toast } = useToast();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [formErrors, setFormErrors] = useState({});
  const [apiError, setApiError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const validate = () => {
    const errors = {};
    if (!newPassword) {
      errors.newPassword = 'New password is required.';
    } else if (newPassword.length < 8) {
      errors.newPassword = 'Password must be at least 8 characters long.';
    } else if (!/[A-Z]/.test(newPassword)) {
      errors.newPassword = 'Password must contain at least one uppercase letter.';
    } else if (!/[0-9!@#$%^&*(),.?":{}|<>_\-+=[\]\\/;'`~]/.test(newPassword)) {
      errors.newPassword = 'Password must contain at least one number or special character.';
    }

    if (!confirmPassword) {
      errors.confirmPassword = 'Please confirm your new password.';
    } else if (newPassword !== confirmPassword) {
      errors.confirmPassword = 'Passwords do not match.';
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError(null);

    if (!token) {
      setApiError('Invalid or missing password reset token.');
      return;
    }

    if (!validate()) return;

    setSubmitting(true);
    try {
      const data = await authApi.resetPassword({
        token,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      toast.success(
        data?.message || 'Password reset successfully. Please sign in.'
      );
      navigate('/login', { replace: true });
    } catch (err) {
      setApiError(err.message || 'Unable to reset password.');
    } finally {
      setSubmitting(false);
    }
  };

  const passwordChecks = [
    { label: 'At least 8 characters', met: newPassword.length >= 8 },
    { label: 'Contains an uppercase letter', met: /[A-Z]/.test(newPassword) },
    {
      label: 'Contains a number or symbol',
      met: /[0-9!@#$%^&*(),.?":{}|<>_\-+=[\]\\/;'`~]/.test(newPassword),
    },
    {
      label: 'Passwords match',
      met: Boolean(newPassword) && newPassword === confirmPassword,
    },
  ];

  return (
    <div className="min-h-screen bg-dark-950 flex flex-col justify-center py-12 sm:px-6 lg:px-8 font-sans dark:selection:bg-emerald-600 dark:selection:text-white selection:bg-teal-700 selection:text-white">
      <div className="fixed inset-0 pointer-events-none opacity-20">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-emerald-500 rounded-full blur-[140px]" />
      </div>

      <div className="sm:mx-auto sm:w-full sm:max-w-md relative z-10 px-4">
        <div className="flex flex-col items-center text-center">
          <div className="mb-4 select-none" aria-hidden="true">
            <img
              src="/logo.png"
              alt="Python Code Analyzer Logo"
              className="w-16 h-16 object-contain drop-shadow-[0_4px_16px_rgba(16,185,129,0.3)] pointer-events-none"
            />
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-white">
            Set a New Password
          </h2>
          <p className="mt-1.5 text-xs text-slate-400 font-mono">
            Choose a strong password for your account
          </p>
        </div>

        <div className="mt-8 bg-dark-900/80 border border-dark-800/90 rounded-2xl p-6 sm:p-8 shadow-2xl backdrop-blur-md">
          {!token ? (
            <div className="space-y-5">
              <div className="p-3.5 rounded-xl bg-rose-950/40 border border-rose-800/50 text-rose-300 text-sm flex items-start gap-2.5">
                <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                <div className="flex-1 text-xs sm:text-sm font-medium">
                  This password reset link is invalid or incomplete. Please request a new reset link.
                </div>
              </div>
              <Link
                to="/forgot-password"
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-sm transition-all"
              >
                <span>Request New Reset Link</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              {apiError && (
                <div className="p-3.5 rounded-xl bg-rose-950/40 border border-rose-800/50 text-rose-300 text-sm flex items-start gap-2.5 animate-fadeIn">
                  <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                  <div className="flex-1 text-xs sm:text-sm font-medium">
                    {apiError}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium uppercase tracking-wider text-slate-300 mb-1.5 font-mono">
                  New Password
                </label>
                <div className="relative rounded-lg shadow-sm">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => {
                      setNewPassword(e.target.value);
                      if (formErrors.newPassword) setFormErrors({ ...formErrors, newPassword: null });
                    }}
                    placeholder="Enter new password"
                    aria-label="New Password"
                    className={`block w-full pl-9 pr-10 py-2.5 bg-dark-850/90 border rounded-lg text-sm text-slate-100 placeholder-slate-500 transition-all focus:outline-none focus:ring-1 selection:bg-emerald-600 selection:text-white ${
                      formErrors.newPassword
                        ? 'border-rose-500/80 focus:border-rose-500 focus:ring-rose-500'
                        : 'border-dark-700 focus:border-emerald-500 focus:ring-emerald-500'
                    }`}
                    autoComplete="new-password"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    aria-label="Toggle new password visibility"
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-500 hover:text-slate-300 transition-colors"
                  >
                    {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {formErrors.newPassword && (
                  <p className="mt-1.5 text-xs text-rose-400 font-mono flex items-center gap-1">
                    <span>•</span> {formErrors.newPassword}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium uppercase tracking-wider text-slate-300 mb-1.5 font-mono">
                  Confirm New Password
                </label>
                <div className="relative rounded-lg shadow-sm">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (formErrors.confirmPassword) {
                        setFormErrors({ ...formErrors, confirmPassword: null });
                      }
                    }}
                    placeholder="Confirm new password"
                    aria-label="Confirm New Password"
                    className={`block w-full pl-9 pr-10 py-2.5 bg-dark-850/90 border rounded-lg text-sm text-slate-100 placeholder-slate-500 transition-all focus:outline-none focus:ring-1 selection:bg-emerald-600 selection:text-white ${
                      formErrors.confirmPassword
                        ? 'border-rose-500/80 focus:border-rose-500 focus:ring-rose-500'
                        : 'border-dark-700 focus:border-emerald-500 focus:ring-emerald-500'
                    }`}
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    aria-label="Toggle confirm password visibility"
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-500 hover:text-slate-300 transition-colors"
                  >
                    {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {formErrors.confirmPassword && (
                  <p className="mt-1.5 text-xs text-rose-400 font-mono flex items-center gap-1">
                    <span>•</span> {formErrors.confirmPassword}
                  </p>
                )}
              </div>

              <div className="p-3 rounded-xl bg-dark-850/70 border border-dark-800 space-y-1.5">
                {passwordChecks.map((check) => (
                  <div
                    key={check.label}
                    className={`flex items-center gap-2 text-xs font-mono ${
                      check.met ? 'text-emerald-400' : 'text-slate-500'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{check.label}</span>
                  </div>
                ))}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:bg-dark-700 disabled:text-slate-500 text-white font-medium text-sm shadow-lg shadow-emerald-950/50 hover:shadow-emerald-900/60 transition-all cursor-pointer disabled:cursor-not-allowed mt-2"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Resetting Password...</span>
                  </>
                ) : (
                  <>
                    <span>Reset Password</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          )}

          <div className="mt-6 pt-5 border-t border-dark-800 text-center">
            <p className="text-xs text-slate-400">
              Back to{' '}
              <Link
                to="/login"
                className="font-medium text-emerald-400 hover:text-emerald-300 underline underline-offset-4 transition-colors"
              >
                Sign In
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ResetPasswordPage;
