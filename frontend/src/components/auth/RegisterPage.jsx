import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Cpu, Lock, Mail, User as UserIcon, AlertCircle, ArrowRight, Eye, EyeOff, Loader2, CheckCircle2, Info } from 'lucide-react';

export const RegisterPage = () => {
  const navigate = useNavigate();
  const { register, isAuthenticated, loading, error: authError, clearError } = useAuth();

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [formErrors, setFormErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [apiError, setApiError] = useState(null);

  const [showTooltip, setShowTooltip] = useState(false);
  const tooltipContainerRef = useRef(null);
  const tooltipTriggerRef = useRef(null);

  const passwordRequirements = [
    {
      id: 'length',
      label: 'At least 8 characters',
      met: password.length >= 8,
    },
    {
      id: 'uppercase',
      label: 'One uppercase letter',
      met: /[A-Z]/.test(password),
    },
    {
      id: 'number_symbol',
      label: 'One number or symbol',
      met: /[0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(password),
    },
  ];

  useEffect(() => {
    if (!showTooltip) return;

    const handleClickOutside = (e) => {
      if (
        tooltipContainerRef.current &&
        !tooltipContainerRef.current.contains(e.target)
      ) {
        setShowTooltip(false);
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setShowTooltip(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [showTooltip]);

  useEffect(() => {
    if (!loading && isAuthenticated) {
      navigate('/dashboard', { replace: true });
    }
    clearError();
  }, [isAuthenticated, loading, navigate]);

  const validateForm = () => {
    const errors = {};
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!displayName.trim()) {
      errors.displayName = 'Display name is required.';
    } else if (displayName.trim().length < 2) {
      errors.displayName = 'Display name must be at least 2 characters.';
    } else if (displayName.trim().length > 100) {
      errors.displayName = 'Display name cannot exceed 100 characters.';
    }

    if (!email.trim()) {
      errors.email = 'Email address is required.';
    } else if (!emailRegex.test(email.trim())) {
      errors.email = 'Please enter a valid email address.';
    }

    if (!password) {
      errors.password = 'Password is required.';
    } else {
      if (password.length < 8) {
        errors.password = 'Password must be at least 8 characters long.';
      } else if (!/[A-Z]/.test(password)) {
        errors.password = 'Password must contain at least one uppercase letter.';
      } else if (!/[0-9!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
        errors.password = 'Password must contain at least one number or special character.';
      }
    }

    if (!confirmPassword) {
      errors.confirmPassword = 'Please confirm your password.';
    } else if (password !== confirmPassword) {
      errors.confirmPassword = 'Passwords do not match.';
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError(null);

    if (!validateForm()) {
      return;
    }

    setSubmitting(true);
    try {
      await register(email.trim(), displayName.trim(), password);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setApiError(err.message || 'Registration failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-dark-950 flex flex-col justify-center py-12 sm:px-6 lg:px-8 font-sans dark:selection:bg-emerald-600 dark:selection:text-white selection:bg-teal-700 selection:text-white">
      {/* Background radial glow */}
      <div className="fixed inset-0 pointer-events-none opacity-20">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-emerald-500 rounded-full blur-[140px]" />
      </div>

      <div className="sm:mx-auto sm:w-full sm:max-w-md relative z-10 px-4">
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center">
          <div className="mb-4 select-none" aria-hidden="true">
            <img
              src="/logo.png"
              alt="Python Code Analyzer Logo"
              className="w-16 h-16 object-contain drop-shadow-[0_4px_16px_rgba(16,185,129,0.3)] pointer-events-none"
            />
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-white">
            Create Your Developer Account
          </h2>
          <p className="mt-1.5 text-xs text-slate-400 font-mono">
            Get started with powerful Python static code analysis.
          </p>
        </div>

        {/* Card */}
        <div className="mt-8 bg-dark-900/80 border border-dark-800/90 rounded-2xl p-6 sm:p-8 shadow-2xl backdrop-blur-md">
          {/* Server Error Alert */}
          {(apiError || authError) && (
            <div className="mb-6 p-3.5 rounded-xl bg-rose-950/40 border border-rose-800/50 text-rose-300 text-sm flex items-start gap-2.5 animate-fadeIn">
              <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
              <div className="flex-1 text-xs sm:text-sm font-medium">
                {apiError || authError}
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {/* Display Name Field */}
            <div>
              <label className="block text-xs font-medium uppercase tracking-wider text-slate-300 mb-1.5 font-mono">
                Full Name
              </label>
              <div className="relative rounded-lg shadow-sm">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                  <UserIcon className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => {
                    setDisplayName(e.target.value);
                    if (formErrors.displayName) setFormErrors({ ...formErrors, displayName: null });
                  }}
                  placeholder="Guido van Rossum"
                  className={`block w-full pl-9 pr-3 py-2.5 bg-dark-850/90 border rounded-lg text-sm text-slate-100 placeholder-slate-500 transition-all focus:outline-none focus:ring-1 dark:selection:bg-emerald-600 dark:selection:text-white selection:bg-teal-700 selection:text-white ${
                    formErrors.displayName
                      ? 'border-rose-500/80 focus:border-rose-500 focus:ring-rose-500'
                      : 'border-dark-700 focus:border-emerald-500 focus:ring-emerald-500'
                  }`}
                  autoFocus
                />
              </div>
              {formErrors.displayName && (
                <p className="mt-1.5 text-xs text-rose-400 font-mono flex items-center gap-1">
                  <span>•</span> {formErrors.displayName}
                </p>
              )}
            </div>

            {/* Email Field */}
            <div>
              <label className="block text-xs font-medium uppercase tracking-wider text-slate-300 mb-1.5 font-mono">
                Email Address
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
                    if (formErrors.email) setFormErrors({ ...formErrors, email: null });
                  }}
                  placeholder="developer@example.com"
                  className={`block w-full pl-9 pr-3 py-2.5 bg-dark-850/90 border rounded-lg text-sm text-slate-100 placeholder-slate-500 transition-all focus:outline-none focus:ring-1 dark:selection:bg-emerald-600 dark:selection:text-white selection:bg-teal-700 selection:text-white ${
                    formErrors.email
                      ? 'border-rose-500/80 focus:border-rose-500 focus:ring-rose-500'
                      : 'border-dark-700 focus:border-emerald-500 focus:ring-emerald-500'
                  }`}
                  autoComplete="email"
                />
              </div>
              {formErrors.email && (
                <p className="mt-1.5 text-xs text-rose-400 font-mono flex items-center gap-1">
                  <span>•</span> {formErrors.email}
                </p>
              )}
            </div>

            {/* Password Field */}
            <div className="relative">
              <div
                ref={tooltipContainerRef}
                className="flex items-center gap-1.5 mb-1.5 relative"
              >
                <label
                  htmlFor="register-password"
                  onMouseEnter={() => setShowTooltip(false)}
                  className="block text-xs font-medium uppercase tracking-wider text-slate-300 font-mono"
                >
                  Password
                </label>
                <button
                  ref={tooltipTriggerRef}
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    setShowTooltip((prev) => !prev);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') setShowTooltip(false);
                  }}
                  onMouseEnter={() => setShowTooltip(true)}
                  onMouseLeave={() => setShowTooltip(false)}
                  onFocus={() => setShowTooltip(true)}
                  onBlur={() => setShowTooltip(false)}
                  aria-label="Password requirements"
                  aria-expanded={showTooltip}
                  className="p-0.5 rounded text-emerald-400 hover:text-emerald-300 focus:text-emerald-300 focus:outline-none focus:ring-1 focus:ring-emerald-500/50 transition-colors cursor-pointer"
                >
                  <Info className="w-3.5 h-3.5 text-emerald-400" />
                </button>

                {/* Password Requirements Tooltip */}
                {showTooltip && (
                  <div
                    role="tooltip"
                    id="password-requirements-tooltip"
                    onMouseEnter={() => setShowTooltip(true)}
                    onMouseLeave={() => setShowTooltip(false)}
                    className="absolute left-0 top-full mt-2 w-64 sm:w-72 p-3.5 rounded-xl bg-dark-900/95 backdrop-blur-md border border-dark-750/90 shadow-2xl shadow-black/80 z-50 transition-all duration-200 ease-out max-w-[calc(100vw-3rem)] before:absolute before:-top-3 before:left-0 before:right-0 before:h-3"
                  >
                    <div className="flex items-center gap-1.5 font-semibold text-emerald-400 text-xs mb-2 pb-1.5 border-b border-dark-800">
                      <Lock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>Password Requirements</span>
                    </div>
                    <div className="space-y-1.5 font-sans">
                      {passwordRequirements.map((req) => (
                        <div
                          key={req.id}
                          className={`flex items-center gap-2 text-xs transition-colors ${
                            req.met ? 'text-emerald-300' : 'text-slate-400'
                          }`}
                        >
                          <span
                            className={`w-3.5 h-3.5 rounded-full flex items-center justify-center shrink-0 text-[10px] font-bold ${
                              req.met
                                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                                : 'bg-dark-800 text-slate-500 border border-dark-700'
                            }`}
                          >
                            {req.met ? '✓' : '•'}
                          </span>
                          <span className={req.met ? 'text-slate-200 font-medium' : 'text-slate-300'}>
                            {req.label}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              <div className="relative rounded-lg shadow-sm">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  id="register-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (formErrors.password) setFormErrors({ ...formErrors, password: null });
                  }}
                  placeholder="Create a strong password"
                  className={`block w-full pl-9 pr-10 py-2.5 bg-dark-850/90 border rounded-lg text-sm text-slate-100 placeholder-slate-500 transition-all focus:outline-none focus:ring-1 dark:selection:bg-emerald-600 dark:selection:text-white selection:bg-teal-700 selection:text-white ${
                    formErrors.password
                      ? 'border-rose-500/80 focus:border-rose-500 focus:ring-rose-500'
                      : 'border-dark-700 focus:border-emerald-500 focus:ring-emerald-500'
                  }`}
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-500 hover:text-slate-300 transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {formErrors.password && (
                <p className="mt-1.5 text-xs text-rose-400 font-mono flex items-center gap-1">
                  <span>•</span> {formErrors.password}
                </p>
              )}
            </div>

            {/* Confirm Password Field */}
            <div>
              <label className="block text-xs font-medium uppercase tracking-wider text-slate-300 mb-1.5 font-mono">
                Confirm Password
              </label>
              <div className="relative rounded-lg shadow-sm">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (formErrors.confirmPassword) setFormErrors({ ...formErrors, confirmPassword: null });
                  }}
                  placeholder="Re-enter password"
                  className={`block w-full pl-9 pr-3 py-2.5 bg-dark-850/90 border rounded-lg text-sm text-slate-100 placeholder-slate-500 transition-all focus:outline-none focus:ring-1 dark:selection:bg-emerald-600 dark:selection:text-white selection:bg-teal-700 selection:text-white ${
                    formErrors.confirmPassword
                      ? 'border-rose-500/80 focus:border-rose-500 focus:ring-rose-500'
                      : 'border-dark-700 focus:border-emerald-500 focus:ring-emerald-500'
                  }`}
                  autoComplete="new-password"
                />
              </div>
              {formErrors.confirmPassword && (
                <p className="mt-1.5 text-xs text-rose-400 font-mono flex items-center gap-1">
                  <span>•</span> {formErrors.confirmPassword}
                </p>
              )}
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={submitting}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:bg-dark-700 disabled:text-slate-500 text-white font-medium text-sm shadow-lg shadow-emerald-950/50 hover:shadow-emerald-900/60 transition-all cursor-pointer disabled:cursor-not-allowed mt-3"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Creating Account...</span>
                </>
              ) : (
                <>
                  <span>Create Account</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Switch to Login */}
          <div className="mt-6 pt-5 border-t border-dark-800 text-center">
            <p className="text-xs text-slate-400">
              Already have an account?{' '}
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

export default RegisterPage;
