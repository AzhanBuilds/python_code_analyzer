import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { AppRoutes } from '../../../App';
import { AuthProvider } from '../../../context/AuthContext';
import { ToastProvider } from '../../../context/ToastContext';
import * as authApi from '../../../services/authApi';

vi.mock('../../../services/authApi', () => {
  const getCurrentUser = vi.fn();
  const login = vi.fn();
  const register = vi.fn();
  const logout = vi.fn();
  const forgotPassword = vi.fn();
  const resetPassword = vi.fn();
  return {
    getCurrentUser,
    login,
    register,
    logout,
    forgotPassword,
    resetPassword,
    default: {
      getCurrentUser,
      login,
      register,
      logout,
      forgotPassword,
      resetPassword,
    },
  };
});

vi.mock('../../../context/PreferencesContext', () => ({
  PreferencesProvider: ({ children }) => <>{children}</>,
  usePreferences: () => ({
    preferences: { default_filename: 'main.py' },
  }),
}));

const LocationDisplay = () => {
  const location = useLocation();
  return <div data-testid="current-path">{location.pathname}</div>;
};

const renderRoute = (initialRoute) =>
  render(
    <AuthProvider>
      <ToastProvider>
        <MemoryRouter initialEntries={[initialRoute]}>
          <LocationDisplay />
          <AppRoutes />
        </MemoryRouter>
      </ToastProvider>
    </AuthProvider>
  );

describe('Forgot Password & Reset Password Flow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authApi.getCurrentUser.mockRejectedValue(new Error('Unauthorized'));
  });

  it('shows Forgot Password? link on LoginPage and navigates to /forgot-password', async () => {
    renderRoute('/login');

    const forgotLink = await screen.findByRole('link', { name: /Forgot Password\?/i });
    expect(forgotLink).toHaveAttribute('href', '/forgot-password');

    fireEvent.click(forgotLink);

    await waitFor(() => {
      expect(screen.getByTestId('current-path')).toHaveTextContent('/forgot-password');
      expect(screen.getByText(/Forgot your password\?/i)).toBeInTheDocument();
    });
  });

  it('validates email and shows generic success message on ForgotPasswordPage', async () => {
    authApi.forgotPassword.mockResolvedValue({
      status: 'success',
      message:
        'If an account with that email exists, a password reset link has been sent. The link will expire in 15 minutes.',
    });

    renderRoute('/forgot-password');

    const submitBtn = await screen.findByRole('button', { name: /Send Reset Link/i });
    fireEvent.click(submitBtn);
    expect(await screen.findByText(/Email address is required\./i)).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText('developer@example.com'), {
      target: { value: 'alice@example.com' },
    });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(authApi.forgotPassword).toHaveBeenCalledWith({ email: 'alice@example.com' });
      expect(
        screen.getByText(/If an account with that email exists, a password reset link has been sent/i)
      ).toBeInTheDocument();
    });
  });

  it('displays rate limit error from ForgotPasswordPage API', async () => {
    authApi.forgotPassword.mockRejectedValue(
      new Error('Too many password reset requests. Please try again later.')
    );

    renderRoute('/forgot-password');

    const emailInput = await screen.findByPlaceholderText('developer@example.com');
    fireEvent.change(emailInput, { target: { value: 'alice@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: /Send Reset Link/i }));

    expect(
      await screen.findByText(/Too many password reset requests\. Please try again later\./i)
    ).toBeInTheDocument();
  });

  it('shows invalid link message when token is missing on ResetPasswordPage', async () => {
    renderRoute('/reset-password');

    expect(
      await screen.findByText(/This password reset link is invalid or incomplete/i)
    ).toBeInTheDocument();
  });

  it('validates password strength and matching passwords, then resets and redirects to /login', async () => {
    authApi.resetPassword.mockResolvedValue({
      status: 'success',
      message: 'Your password has been reset successfully. You can now sign in with your new password.',
    });

    renderRoute('/reset-password?token=valid-reset-token-123');

    const newPwdInput = await screen.findByLabelText('New Password');
    const confirmPwdInput = screen.getByLabelText('Confirm New Password');
    const submitBtn = screen.getByRole('button', { name: /Reset Password/i });

    // Weak password
    fireEvent.change(newPwdInput, { target: { value: 'weak' } });
    fireEvent.change(confirmPwdInput, { target: { value: 'weak' } });
    fireEvent.click(submitBtn);
    expect(
      await screen.findByText(/Password must be at least 8 characters long\./i)
    ).toBeInTheDocument();
    expect(authApi.resetPassword).not.toHaveBeenCalled();

    // Mismatched passwords
    fireEvent.change(newPwdInput, { target: { value: 'StrongPassword1!' } });
    fireEvent.change(confirmPwdInput, { target: { value: 'DifferentPassword1!' } });
    fireEvent.click(submitBtn);
    expect(await screen.findByText(/Passwords do not match\./i)).toBeInTheDocument();
    expect(authApi.resetPassword).not.toHaveBeenCalled();

    // Valid matching strong passwords -> redirects to /login
    fireEvent.change(confirmPwdInput, { target: { value: 'StrongPassword1!' } });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(authApi.resetPassword).toHaveBeenCalledWith({
        token: 'valid-reset-token-123',
        new_password: 'StrongPassword1!',
        confirm_password: 'StrongPassword1!',
      });
      expect(screen.getByTestId('current-path')).toHaveTextContent('/login');
    });
  });
});

