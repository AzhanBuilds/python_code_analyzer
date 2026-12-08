import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, fireEvent, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { AppRoutes } from '../../../App';
import { AuthProvider } from '../../../context/AuthContext';
import { ToastProvider } from '../../../context/ToastContext';
import { SESSION_TAB_ACTIVE_KEY } from '../ProtectedRoute';
import * as authApi from '../../../services/authApi';

vi.mock('../../../services/authApi', () => {
  const getCurrentUser = vi.fn();
  const login = vi.fn();
  const register = vi.fn();
  const logout = vi.fn();
  return {
    getCurrentUser,
    login,
    register,
    logout,
    default: {
      getCurrentUser,
      login,
      register,
      logout,
    },
  };
});

// Mock heavy/API-dependent page components so tests focus cleanly on routing & auth state
vi.mock('../../dashboard/UserDashboard', () => ({
  default: () => <div data-testid="dashboard-page">Dashboard Page</div>,
}));

vi.mock('../../history/HistoryPage', () => ({
  default: () => <div data-testid="history-page">History Page</div>,
}));

vi.mock('../../settings/SettingsPage', () => ({
  default: () => <div data-testid="settings-page">Settings Page</div>,
}));

vi.mock('../../layout/AppHeader', () => ({
  default: () => <div data-testid="app-header">Header</div>,
}));

vi.mock('../../layout/AnalyzerLayout', () => ({
  default: () => <div data-testid="analyzer-workspace">Analyzer Workspace</div>,
}));

vi.mock('../../history/HistoryDrawer', () => ({
  default: () => null,
}));

vi.mock('../../common/ReplaceCodeConfirmModal', () => ({
  default: () => null,
}));

vi.mock('../../../hooks/useAnalyzer', () => ({
  default: () => ({
    code: '',
    setCode: vi.fn(),
    filename: 'main.py',
    setFilename: vi.fn(),
    analysisResult: null,
    isAnalyzing: false,
    error: null,
    handleAnalyze: vi.fn(),
    loadExample: vi.fn(),
    loadFromHistory: vi.fn(),
    loadHistoryItem: vi.fn(),
    clearCode: vi.fn(),
    activeHistoryId: null,
    isEditorEmpty: true,
    examples: {},
  }),
}));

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

const renderWithRouter = (initialRoute = '/') => {
  return render(
    <AuthProvider>
      <ToastProvider>
        <MemoryRouter initialEntries={[initialRoute]}>
          <LocationDisplay />
          <AppRoutes />
        </MemoryRouter>
      </ToastProvider>
    </AuthProvider>
  );
};

describe('Auth Navigation & Route Guard Behavior', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    localStorage.clear();
  });

  it('1. redirects to /dashboard after successful login', async () => {
    authApi.getCurrentUser.mockRejectedValue(new Error('Unauthorized'));
    authApi.login.mockResolvedValue({
      user: { id: 1, email: 'dev@example.com', display_name: 'Dev User' },
    });

    renderWithRouter('/login');

    await waitFor(() => {
      expect(screen.getByPlaceholderText('developer@example.com')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByPlaceholderText('developer@example.com'), {
      target: { value: 'dev@example.com' },
    });
    fireEvent.change(screen.getByPlaceholderText('••••••••••••'), {
      target: { value: 'password123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Sign In/i }));

    await waitFor(() => {
      expect(screen.getByTestId('current-path')).toHaveTextContent('/dashboard');
      expect(screen.getByTestId('dashboard-page')).toBeInTheDocument();
    });
  });

  it('2. logout preserves user preferences in localStorage and clears session', async () => {
    localStorage.setItem('pca_preferences_v1', JSON.stringify({ theme: 'dark', default_filename: 'app.py' }));
    sessionStorage.setItem(SESSION_TAB_ACTIVE_KEY, '1');

    authApi.getCurrentUser.mockResolvedValue({
      user: { id: 1, email: 'dev@example.com', display_name: 'Dev User' },
    });
    authApi.logout.mockResolvedValue({ status: 'success' });

    const { LogoutConfirmModal } = await import('../../common/LogoutConfirmModal');
    const TestLogoutHarness = () => {
      const [open, setOpen] = React.useState(true);
      return (
        <AuthProvider>
          <ToastProvider>
            <MemoryRouter initialEntries={['/dashboard']}>
              <LocationDisplay />
              <AppRoutes />
              <LogoutConfirmModal isOpen={open} onClose={() => setOpen(false)} />
            </MemoryRouter>
          </ToastProvider>
        </AuthProvider>
      );
    };

    render(<TestLogoutHarness />);

    await waitFor(() => {
      expect(screen.getByTestId('dashboard-page')).toBeInTheDocument();
    });

    const logoutDialog = screen.getByRole('dialog');
    expect(
      within(logoutDialog).getByText(/You’ll need to log in again to access your workspace/i)
    ).toBeInTheDocument();

    fireEvent.click(within(logoutDialog).getByRole('button', { name: /^Log Out$/i }));

    await waitFor(() => {
      expect(screen.getByTestId('current-path')).toHaveTextContent('/login');
    });

    expect(sessionStorage.getItem(SESSION_TAB_ACTIVE_KEY)).toBeNull();
    expect(localStorage.getItem('pca_preferences_v1')).toBe(
      JSON.stringify({ theme: 'dark', default_filename: 'app.py' })
    );
  });

  it('3a. redirects to /dashboard when reopening website with a valid session', async () => {
    authApi.getCurrentUser.mockResolvedValue({
      user: { id: 1, email: 'dev@example.com', display_name: 'Dev User' },
    });

    // Fresh reopen: sessionStorage is empty, user lands on '/'
    renderWithRouter('/');

    await waitFor(() => {
      expect(screen.getByTestId('current-path')).toHaveTextContent('/dashboard');
      expect(screen.getByTestId('dashboard-page')).toBeInTheDocument();
    });
  });

  it('3b. redirects to /login when reopening website with an expired/invalid session', async () => {
    authApi.getCurrentUser.mockRejectedValue(new Error('Session expired'));

    renderWithRouter('/');

    await waitFor(() => {
      expect(screen.getByTestId('current-path')).toHaveTextContent('/login');
    });
  });

  it('4. preserves current authenticated route on browser refresh (e.g. /history, /settings, /analyzer)', async () => {
    authApi.getCurrentUser.mockResolvedValue({
      user: { id: 1, email: 'dev@example.com', display_name: 'Dev User' },
    });

    // Refresh on /history
    sessionStorage.setItem(SESSION_TAB_ACTIVE_KEY, '1');
    const historyRender = renderWithRouter('/history');
    await waitFor(() => {
      expect(screen.getByTestId('current-path')).toHaveTextContent('/history');
      expect(screen.getByTestId('history-page')).toBeInTheDocument();
    });
    historyRender.unmount();

    // Refresh on /settings
    sessionStorage.setItem(SESSION_TAB_ACTIVE_KEY, '1');
    const settingsRender = renderWithRouter('/settings');
    await waitFor(() => {
      expect(screen.getByTestId('current-path')).toHaveTextContent('/settings');
      expect(screen.getByTestId('settings-page')).toBeInTheDocument();
    });
    settingsRender.unmount();

    // Refresh on /analyzer (preserves Analyzer workspace)
    sessionStorage.setItem(SESSION_TAB_ACTIVE_KEY, '1');
    const analyzerRender = renderWithRouter('/analyzer');
    await waitFor(() => {
      expect(screen.getByTestId('current-path')).toHaveTextContent('/analyzer');
      expect(screen.getByTestId('analyzer-workspace')).toBeInTheDocument();
      expect(screen.getByText('Python Code Analyzer • v1.0')).toBeInTheDocument();
      expect(screen.getByText('Static Analysis • No Code Execution')).toBeInTheDocument();
    });
    analyzerRender.unmount();

    // Refresh on /dashboard
    sessionStorage.setItem(SESSION_TAB_ACTIVE_KEY, '1');
    const dashboardRender = renderWithRouter('/dashboard');
    await waitFor(() => {
      expect(screen.getByTestId('current-path')).toHaveTextContent('/dashboard');
      expect(screen.getByTestId('dashboard-page')).toBeInTheDocument();
    });
  });

  it('5. prevents unauthenticated users from accessing protected pages', async () => {
    authApi.getCurrentUser.mockRejectedValue(new Error('Unauthorized'));

    for (const protectedPath of ['/dashboard', '/history', '/settings', '/analyzer', '/']) {
      const view = renderWithRouter(protectedPath);
      await waitFor(() => {
        expect(screen.getByTestId('current-path')).toHaveTextContent('/login');
      });
      view.unmount();
    }
  });

  it('6. prevents authenticated users from accessing /login and /register by redirecting to /dashboard', async () => {
    authApi.getCurrentUser.mockResolvedValue({
      user: { id: 1, email: 'dev@example.com', display_name: 'Dev User' },
    });

    const loginView = renderWithRouter('/login');
    await waitFor(() => {
      expect(screen.getByTestId('current-path')).toHaveTextContent('/dashboard');
      expect(screen.getByTestId('dashboard-page')).toBeInTheDocument();
    });
    loginView.unmount();

    const registerView = renderWithRouter('/register');
    await waitFor(() => {
      expect(screen.getByTestId('current-path')).toHaveTextContent('/dashboard');
      expect(screen.getByTestId('dashboard-page')).toBeInTheDocument();
    });
  });

  it('7. shows loading indicator during session verification to prevent flicker', async () => {
    let resolveAuth;
    authApi.getCurrentUser.mockImplementation(
      () => new Promise((resolve) => {
        resolveAuth = resolve;
      })
    );

    renderWithRouter('/login');

    expect(screen.getByText('Connecting to the server.')).toBeInTheDocument();
    expect(screen.queryByPlaceholderText('developer@example.com')).not.toBeInTheDocument();

    resolveAuth({ user: { id: 1, email: 'dev@example.com', display_name: 'Dev User' } });

    await waitFor(() => {
      expect(screen.getByTestId('current-path')).toHaveTextContent('/dashboard');
    });
  });

  it('8. redirects root route / to /dashboard for authenticated users, and preserves loadRecord to /analyzer', async () => {
    authApi.getCurrentUser.mockResolvedValue({
      user: { id: 1, email: 'dev@example.com', display_name: 'Dev User' },
    });

    // Opening '/' directly while logged in -> /dashboard
    const rootRender = renderWithRouter('/');
    await waitFor(() => {
      expect(screen.getByTestId('current-path')).toHaveTextContent('/dashboard');
      expect(screen.getByTestId('dashboard-page')).toBeInTheDocument();
    });
    rootRender.unmount();

    // Opening '/' with loadRecord state -> /analyzer
    render(
      <AuthProvider>
        <ToastProvider>
          <MemoryRouter initialEntries={[{ pathname: '/', state: { loadRecord: { id: 'rec-1', filename: 'calc.py' } } }]}>
            <LocationDisplay />
            <AppRoutes />
          </MemoryRouter>
        </ToastProvider>
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('current-path')).toHaveTextContent('/analyzer');
      expect(screen.getByTestId('analyzer-workspace')).toBeInTheDocument();
    });
  });

  it('9. renders RegisterPage with password requirements tooltip and removed bottom helper text', async () => {
    authApi.getCurrentUser.mockRejectedValue(new Error('Unauthenticated'));

    renderWithRouter('/register');

    await waitFor(() => {
      expect(screen.getByText('Create Your Developer Account')).toBeInTheDocument();
    });

    // Check placeholder
    const passwordInput = screen.getByPlaceholderText('Create a strong password');
    expect(passwordInput).toBeInTheDocument();
    expect(passwordInput).toHaveAttribute('type', 'password');

    // Confirm password input remains unchanged
    expect(screen.getByPlaceholderText('Re-enter password')).toBeInTheDocument();

    // Verify existing helper text below the field is removed
    expect(screen.queryByText('At least 8 characters, 1 uppercase letter, and 1 number or symbol.')).not.toBeInTheDocument();

    // Verify information icon button is present
    const infoBtn = screen.getByRole('button', { name: /Password requirements/i });
    expect(infoBtn).toBeInTheDocument();

    // Hovering over password label does NOT open tooltip
    const passwordLabel = screen.getByText(/^Password$/i);
    fireEvent.mouseEnter(passwordLabel);
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

    // Hover reveals tooltip with Title and 3 requirements only when hovering on the info icon
    fireEvent.mouseEnter(infoBtn);
    expect(screen.getByRole('tooltip')).toBeInTheDocument();
    expect(screen.getByText('Password Requirements')).toBeInTheDocument();
    expect(screen.getByText('At least 8 characters')).toBeInTheDocument();
    expect(screen.getByText('One uppercase letter')).toBeInTheDocument();
    expect(screen.getByText('One number or symbol')).toBeInTheDocument();

    // Hovering back on password label dismisses tooltip
    fireEvent.mouseEnter(passwordLabel);
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

    // Mouse leave hides tooltip
    fireEvent.mouseEnter(infoBtn);
    expect(screen.getByRole('tooltip')).toBeInTheDocument();
    fireEvent.mouseLeave(infoBtn);
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

    // Click/tap opens tooltip and Escape key closes it
    fireEvent.click(infoBtn);
    expect(screen.getByRole('tooltip')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

    // Click outside closes tooltip
    fireEvent.click(infoBtn);
    expect(screen.getByRole('tooltip')).toBeInTheDocument();
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

    // Typing updates requirement indicators dynamically
    fireEvent.change(passwordInput, { target: { value: 'Pass1234!' } });
    fireEvent.click(infoBtn);
    const tooltip = screen.getByRole('tooltip');
    expect(tooltip).toBeInTheDocument();
    expect(tooltip.className).toContain('top-full mt-2');
    expect(tooltip.className).toContain('left-0');
    // Indicators show met checkmarks (✓)
    expect(tooltip).toHaveTextContent('✓');

    // Verify form validation displays error on submit when incomplete
    fireEvent.change(passwordInput, { target: { value: '' } });
    const submitBtn = screen.getByRole('button', { name: /Create Account/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText('Password is required.')).toBeInTheDocument();
    });
  });
});
