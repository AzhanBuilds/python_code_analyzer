import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, ArrowRight, ArrowLeft, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import authApi from '../../services/authApi';

export const ForgotPasswordPage = () => {
  const [email, setEmail] = useState('');
  const [formError, setFormError] = useState(null);
  const [apiError, setApiError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const validate = () => {
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setFormError('Email address is required.');
      return false;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFormError('Please enter a valid email address.');
      return false;
    }
    setFormError(null);
    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError(null);
    setSuccessMessage(null);

    if (!validate()) return;

    setSubmitting(true);
    try {
      const data = await authApi.forgotPassword({ email: email.trim() });
      setSuccessMessage(
        data?.message ||
          'If an account with that email exists, a password reset link has been sent. The link will expire in 15 minutes.'
      );
    } catch (err) {
      setApiError(err.message || 'Unable to process your request right now.');
    } finally {
      setSubmitting(false);
    }
  };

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
            Forgot your password?
          </h2>
          <p className="mt-1.5 text-xs text-slate-400 font-mono">
            Enter your registered email address, and we&apos;ll send you a link to reset your password.
          </p>
        </div>

        <div className="mt-8 bg-dark-900/80 border border-dark-800/90 rounded-2xl p-6 sm:p-8 shadow-2xl backdrop-blur-md">
          {apiError && (
            <div className="mb-6 p-3.5 rounded-xl bg-rose-950/40 border border-rose-800/50 text-rose-300 text-sm flex items-start gap-2.5 animate-fadeIn">
              <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
              <div className="flex-1 text-xs sm:text-sm font-medium">
                {apiError}
              </div>
            </div>
          )}

          {successMessage ? (
            <div className="space-y-5">
              <div className="p-4 rounded-xl bg-emerald-950/40 border border-emerald-800/50 text-emerald-200 text-sm flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                <div className="flex-1 text-xs sm:text-sm font-medium leading-relaxed">
                  {successMessage}
                </div>
              </div>

              <Link
                to="/login"
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-dark-800 hover:bg-dark-750 text-slate-200 border border-dark-700 font-medium text-sm transition-all"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to Sign In</span>
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              <div>
                <label className="block text-xs font-medium uppercase tracking-wider text-slate-300 mb-1.5 font-mono">
                  Registered Email Address
                </label>
                <div className="relative rounded-lg shadow-sm">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                    <Mail className="w-4 h-4" />
                  </div>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    placeholder="developer@example.com"
                    className={`block w-full pl-9 pr-3 py-2.5 bg-dark-850/90 border rounded-lg text-sm text-slate-100 placeholder-slate-500 transition-all focus:outline-none focus:ring-1 selection:bg-emerald-600 selection:text-white ${
                      formError
                        ? 'border-rose-500/80 focus:border-rose-500 focus:ring-rose-500'
                        : 'border-dark-700 focus:border-emerald-500 focus:ring-emerald-500'
                    }`}
                    autoComplete="email"
                    autoFocus
                  />
                </div>
                {formError && (
                  <p className="mt-1.5 text-xs text-rose-400 font-mono flex items-center gap-1">
                    <span>•</span> {formError}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:bg-dark-700 disabled:text-slate-500 text-white font-medium text-sm shadow-lg shadow-emerald-950/50 hover:shadow-emerald-900/60 transition-all cursor-pointer disabled:cursor-not-allowed mt-2"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Sending Reset Link...</span>
                  </>
                ) : (
                  <>
                    <span>Send Reset Link</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          )}

          {!successMessage && (
            <div className="mt-6 pt-5 border-t border-dark-800 text-center">
              <p className="text-xs text-slate-400">
                Remembered your password?{' '}
                <Link
                  to="/login"
                  className="font-medium text-emerald-400 hover:text-emerald-300 underline underline-offset-4 transition-colors"
                >
                  Back to Sign In
                </Link>
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ForgotPasswordPage;

