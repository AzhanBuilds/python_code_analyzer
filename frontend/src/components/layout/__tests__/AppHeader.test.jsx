import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AppHeader from '../AppHeader';
import * as authContext from '../../../context/AuthContext';
import * as toastContext from '../../../context/ToastContext';

describe('AppHeader Component', () => {
  const mockUser = {
    id: 1,
    display_name: 'Jane Coder',
    email: 'jane@example.com',
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(authContext, 'useAuth').mockReturnValue({
      user: mockUser,
      isAuthenticated: true,
      logout: vi.fn(),
    });
    vi.spyOn(toastContext, 'useToast').mockReturnValue({
      toast: { success: vi.fn(), error: vi.fn() },
    });
  });

  it('renders branding elements and version badge', () => {
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <AppHeader backendReady={true} />
      </MemoryRouter>
    );

    expect(screen.getByText('Python Code Analyzer')).toBeInTheDocument();
    expect(screen.getByText('v1.0')).toBeInTheDocument();
    expect(screen.getByAltText('Python Code Analyzer Logo')).toBeInTheDocument();
    expect(screen.getByLabelText('Open navigation menu')).toBeInTheDocument();
  });

  it('renders the Dashboard page indicator when on /dashboard', () => {
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <AppHeader backendReady={true} />
      </MemoryRouter>
    );

    expect(screen.getByLabelText('Current page: Dashboard')).toBeInTheDocument();
  });

  it('renders the History page indicator when on /history', () => {
    render(
      <MemoryRouter initialEntries={['/history']}>
        <AppHeader backendReady={true} />
      </MemoryRouter>
    );

    expect(screen.getByLabelText('Current page: History')).toBeInTheDocument();
  });

  it('renders the Settings page indicator when on /settings', () => {
    render(
      <MemoryRouter initialEntries={['/settings']}>
        <AppHeader backendReady={true} />
      </MemoryRouter>
    );

    expect(screen.getByLabelText('Current page: Settings')).toBeInTheDocument();
  });

  it('renders the Analyzer page indicator when on /analyzer', () => {
    render(
      <MemoryRouter initialEntries={['/analyzer']}>
        <AppHeader backendReady={true} />
      </MemoryRouter>
    );

    expect(screen.getByLabelText('Current page: Analyzer')).toBeInTheDocument();
  });

  it('opens navigation drawer when hamburger menu is clicked', () => {
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <AppHeader backendReady={true} />
      </MemoryRouter>
    );

    const menuButton = screen.getByLabelText('Open navigation menu');
    fireEvent.click(menuButton);

    expect(screen.getByRole('dialog', { name: /navigation menu/i })).toBeInTheDocument();
  });
});
