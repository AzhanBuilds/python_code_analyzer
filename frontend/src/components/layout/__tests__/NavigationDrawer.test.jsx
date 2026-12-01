import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import NavigationDrawer from '../NavigationDrawer';
import AppHeader from '../AppHeader';
import * as authContext from '../../../context/AuthContext';
import * as toastContext from '../../../context/ToastContext';

describe('NavigationDrawer Component', () => {
  const mockUser = {
    id: 1,
    display_name: 'John Developer',
    email: 'john.dev@example.com',
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(authContext, 'useAuth').mockReturnValue({
      user: mockUser,
      isAuthenticated: true,
      logout: vi.fn(),
    });
    vi.spyOn(toastContext, 'useToast').mockReturnValue({
      toast: {
        success: vi.fn(),
        error: vi.fn(),
        info: vi.fn(),
      },
    });
  });

  it('renders nothing when isOpen is false', () => {
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <NavigationDrawer isOpen={false} onClose={vi.fn()} />
      </MemoryRouter>
    );

    expect(screen.queryByRole('dialog', { name: /navigation menu/i })).not.toBeInTheDocument();
  });

  it('renders MAIN MENU and ACCOUNT sections with user details when open', async () => {
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <NavigationDrawer isOpen={true} onClose={vi.fn()} onOpenLogoutModal={vi.fn()} />
      </MemoryRouter>
    );

    // Verify dialog role and brand logo
    expect(screen.getByRole('dialog', { name: /navigation menu/i })).toBeInTheDocument();
    expect(screen.getByAltText('Python Code Analyzer Logo')).toHaveAttribute('src', '/logo.png');

    // Verify MAIN MENU header and links
    expect(screen.getByText('Main Menu')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /dashboard/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /analysis history/i })).toBeInTheDocument();
    expect(screen.getByText('View and manage saved analyses')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /analyze code/i })).toBeInTheDocument();

    // Verify ACCOUNT header and user details
    expect(screen.getByText('Account')).toBeInTheDocument();
    expect(screen.getByText('John Developer')).toBeInTheDocument();
    expect(screen.getByText('john.dev@example.com')).toBeInTheDocument();
    expect(screen.getByText('JD')).toBeInTheDocument(); // Initials avatar
    expect(screen.getByRole('button', { name: /log out/i })).toBeInTheDocument();
  });

  it('highlights the active route using emerald styling', () => {
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <NavigationDrawer isOpen={true} onClose={vi.fn()} />
      </MemoryRouter>
    );

    const dashboardLink = screen.getByRole('link', { name: /dashboard/i });
    expect(dashboardLink).toHaveClass('bg-emerald-500/15');

    const historyLink = screen.getByRole('link', { name: /analysis history/i });
    expect(historyLink).not.toHaveClass('bg-emerald-500/15');
  });

  it('calls onClose when clicking close button', () => {
    const handleClose = vi.fn();
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <NavigationDrawer isOpen={true} onClose={handleClose} />
      </MemoryRouter>
    );

    const closeBtn = screen.getByRole('button', { name: /close navigation menu/i });
    fireEvent.click(closeBtn);
    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  it('calls onClose when clicking a navigation link', () => {
    const handleClose = vi.fn();
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <NavigationDrawer isOpen={true} onClose={handleClose} />
      </MemoryRouter>
    );

    const analyzeLink = screen.getByRole('link', { name: /analyze code/i });
    fireEvent.click(analyzeLink);
    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  it('closes on Escape key press', () => {
    const handleClose = vi.fn();
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <NavigationDrawer isOpen={true} onClose={handleClose} />
      </MemoryRouter>
    );

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  it('closes on backdrop click', () => {
    const handleClose = vi.fn();
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <NavigationDrawer isOpen={true} onClose={handleClose} />
      </MemoryRouter>
    );

    const backdrop = screen.getByRole('dialog', { name: /navigation menu/i });
    fireEvent.click(backdrop);
    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  it('prevents background scrolling while open and restores when closed', () => {
    const { rerender } = render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <NavigationDrawer isOpen={true} onClose={vi.fn()} />
      </MemoryRouter>
    );

    expect(document.body.style.overflow).toBe('hidden');

    rerender(
      <MemoryRouter initialEntries={['/dashboard']}>
        <NavigationDrawer isOpen={false} onClose={vi.fn()} />
      </MemoryRouter>
    );

    expect(document.body.style.overflow).toBe('');
  });

  it('triggers logout modal and closes drawer when clicking logout', () => {
    const handleClose = vi.fn();
    const handleOpenLogout = vi.fn();

    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <NavigationDrawer isOpen={true} onClose={handleClose} onOpenLogoutModal={handleOpenLogout} />
      </MemoryRouter>
    );

    const logoutBtn = screen.getByRole('button', { name: /log out/i });
    fireEvent.click(logoutBtn);

    expect(handleClose).toHaveBeenCalledTimes(1);
    expect(handleOpenLogout).toHaveBeenCalledTimes(1);
  });

  it('renders combined compact account card without separate email card or active badge', () => {
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <NavigationDrawer isOpen={true} onClose={vi.fn()} onOpenLogoutModal={vi.fn()} />
      </MemoryRouter>
    );

    // Displays initials, full name, and email inside combined card
    expect(screen.getByText('JD')).toBeInTheDocument();
    expect(screen.getByText('John Developer')).toBeInTheDocument();
    expect(screen.getByText('john.dev@example.com')).toBeInTheDocument();

    // Verify "Active" badge and separate "Email" card header are NOT rendered
    expect(screen.queryByText('Active')).not.toBeInTheDocument();
    expect(screen.queryByText('User Profile')).not.toBeInTheDocument();

    // Logout button is separate below the account card
    const logoutBtn = screen.getByRole('button', { name: /log out/i });
    expect(logoutBtn).toBeInTheDocument();
  });
});

describe('AppHeader Hamburger Menu Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(authContext, 'useAuth').mockReturnValue({
      user: { display_name: 'Alice Dev', email: 'alice@example.com' },
      isAuthenticated: true,
      logout: vi.fn(),
    });
    vi.spyOn(toastContext, 'useToast').mockReturnValue({
      toast: { success: vi.fn(), error: vi.fn() },
    });
  });

  it('renders hamburger menu button in navbar and opens drawer on click without showing account/nav buttons on desktop navbar', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <AppHeader backendReady={true} />
      </MemoryRouter>
    );

    const hamburgerBtn = screen.getByRole('button', { name: /open navigation menu/i });
    expect(hamburgerBtn).toBeInTheDocument();

    // Verify desktop navbar does NOT render Dashboard, History, or user profile buttons
    expect(screen.queryByRole('link', { name: /dashboard/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /analysis history/i })).not.toBeInTheDocument();
    expect(screen.queryByText('Alice Dev')).not.toBeInTheDocument();

    // Drawer is initially not rendered
    expect(screen.queryByRole('dialog', { name: /navigation menu/i })).not.toBeInTheDocument();

    // Click hamburger button
    fireEvent.click(hamburgerBtn);

    // Drawer should open and contain Alice Dev and navigation
    expect(screen.getByRole('dialog', { name: /navigation menu/i })).toBeInTheDocument();
    expect(screen.getByText('Alice Dev')).toBeInTheDocument();
  });

  it('maintains single-row flexbox layout with space-between and items-center', () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/']}>
        <AppHeader backendReady={true} />
      </MemoryRouter>
    );

    const flexContainer = container.querySelector('.max-w-7xl');
    expect(flexContainer).toHaveClass('flex');
    expect(flexContainer).toHaveClass('items-center');
    expect(flexContainer).toHaveClass('justify-between');
    expect(flexContainer).not.toHaveClass('flex-col'); // No multi-row wrapping

    // Brand, logo and version badge present
    const logoImg = screen.getByAltText('Python Code Analyzer Logo');
    expect(logoImg).toBeInTheDocument();
    expect(logoImg).toHaveAttribute('src', '/logo.png');
    expect(screen.getByText('Python Code Analyzer')).toBeInTheDocument();
    expect(screen.getByText('v1.0')).toBeInTheDocument();

    // Verify Backend Ready and Zero-Execution Sandbox indicators are removed
    expect(screen.queryByText('Backend Ready')).not.toBeInTheDocument();
    expect(screen.queryByText('Zero-Execution Sandbox')).not.toBeInTheDocument();
  });

  it('renders dynamic current-page indicator matching route on Dashboard, History, Analyzer, and Settings', () => {
    // 1. Dashboard route
    const renderDashboard = render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <AppHeader backendReady={true} />
      </MemoryRouter>
    );
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
    renderDashboard.unmount();

    // 2. History route
    const renderHistory = render(
      <MemoryRouter initialEntries={['/history']}>
        <AppHeader backendReady={true} />
      </MemoryRouter>
    );
    expect(screen.getByText('History')).toBeInTheDocument();
    renderHistory.unmount();

    // 3. Analyzer route (/)
    const renderAnalyzer = render(
      <MemoryRouter initialEntries={['/']}>
        <AppHeader backendReady={true} />
      </MemoryRouter>
    );
    expect(screen.getByText('Analyzer')).toBeInTheDocument();
    renderAnalyzer.unmount();

    // 4. Settings route
    const renderSettings = render(
      <MemoryRouter initialEntries={['/settings']}>
        <AppHeader backendReady={true} />
      </MemoryRouter>
    );
    expect(screen.getByText('Settings')).toBeInTheDocument();
    renderSettings.unmount();
  });

  it('renders drawer footer with AST-Powered Analysis • v1.0', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <NavigationDrawer isOpen={true} onClose={vi.fn()} />
      </MemoryRouter>
    );

    // Footer inside drawer displays "AST-Powered Analysis • v1.0"
    expect(screen.getByText(/AST-Powered Analysis/i)).toBeInTheDocument();
    expect(screen.getByText(/v1\.0/i)).toBeInTheDocument();
  });
});

