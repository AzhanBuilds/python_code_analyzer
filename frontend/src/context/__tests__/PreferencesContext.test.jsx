import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { PreferencesProvider, usePreferences } from '../PreferencesContext';
import * as authContext from '../AuthContext';
import * as settingsApi from '../../services/settingsApi';

// Test consumer component
const TestConsumer = () => {
  const { theme, effectiveTheme, isDark, updateTheme } = usePreferences();
  return (
    <div>
      <span data-testid="theme">{theme}</span>
      <span data-testid="effectiveTheme">{effectiveTheme}</span>
      <span data-testid="isDark">{isDark ? 'true' : 'false'}</span>
      <button onClick={() => updateTheme('light')}>Set Light</button>
      <button onClick={() => updateTheme('dark')}>Set Dark</button>
      <button onClick={() => updateTheme('system')}>Set System</button>
    </div>
  );
};

describe('PreferencesContext Theme Management', () => {
  let mediaListeners = [];

  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    document.documentElement.className = '';
    mediaListeners = [];

    vi.spyOn(authContext, 'useAuth').mockReturnValue({
      user: { id: 1, email: 'test@example.com' },
      isAuthenticated: false,
    });

    vi.spyOn(settingsApi, 'getPreferences').mockResolvedValue(null);
    vi.spyOn(settingsApi, 'updatePreferences').mockResolvedValue({ success: true });

    // Mock matchMedia
    window.matchMedia = vi.fn().mockImplementation((query) => ({
      matches: false, // light by default
      media: query,
      onchange: null,
      addListener: vi.fn((listener) => mediaListeners.push(listener)),
      removeListener: vi.fn(),
      addEventListener: vi.fn((event, listener) => mediaListeners.push(listener)),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
  });

  afterEach(() => {
    localStorage.clear();
    document.documentElement.className = '';
  });

  it('defaults to dark theme and applies dark class to documentElement', () => {
    render(
      <PreferencesProvider>
        <TestConsumer />
      </PreferencesProvider>
    );

    expect(screen.getByTestId('theme').textContent).toBe('dark');
    expect(screen.getByTestId('effectiveTheme').textContent).toBe('dark');
    expect(screen.getByTestId('isDark').textContent).toBe('true');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(document.documentElement.classList.contains('light')).toBe(false);
    expect(document.documentElement.style.colorScheme).toBe('dark');
  });

  it('switches to light theme and applies light class and colorScheme', () => {
    render(
      <PreferencesProvider>
        <TestConsumer />
      </PreferencesProvider>
    );

    act(() => {
      screen.getByText('Set Light').click();
    });

    expect(screen.getByTestId('theme').textContent).toBe('light');
    expect(screen.getByTestId('effectiveTheme').textContent).toBe('light');
    expect(screen.getByTestId('isDark').textContent).toBe('false');
    expect(document.documentElement.classList.contains('light')).toBe(true);
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(document.documentElement.style.colorScheme).toBe('light');

    // Verifies persistence to localStorage
    const saved = JSON.parse(localStorage.getItem('pca_preferences_v1'));
    expect(saved.theme).toBe('light');
  });

  it('switches to system theme and adapts to OS preference', () => {
    // OS matches dark mode
    window.matchMedia = vi.fn().mockImplementation((query) => ({
      matches: true,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn((event, listener) => mediaListeners.push(listener)),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    render(
      <PreferencesProvider>
        <TestConsumer />
      </PreferencesProvider>
    );

    act(() => {
      screen.getByText('Set System').click();
    });

    expect(screen.getByTestId('theme').textContent).toBe('system');
    expect(screen.getByTestId('effectiveTheme').textContent).toBe('dark');
    expect(screen.getByTestId('isDark').textContent).toBe('true');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });
});
