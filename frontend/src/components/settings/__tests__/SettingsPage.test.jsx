import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import SettingsPage from '../SettingsPage';
import { formatMemberSinceDate } from '../sections/ProfileSection';
import * as authContext from '../../../context/AuthContext';
import * as preferencesContext from '../../../context/PreferencesContext';
import * as toastContext from '../../../context/ToastContext';
import * as settingsApi from '../../../services/settingsApi';

describe('SettingsPage Component', () => {
  const mockUser = {
    id: 42,
    email: 'developer@example.com',
    display_name: 'Alex Developer',
    created_at: '2026-01-15T10:00:00Z',
  };

  const mockToast = {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  };

  const mockPreferences = {
    theme: 'dark',
    editor: {
      fontSize: 14,
      tabSize: 4,
      wordWrap: 'on',
      lineNumbers: 'on',
      minimap: false,
      automaticLayout: true,
    },
    analysis: {
      autoSaveHistory: true,
      showCodeQualitySuggestions: true,
      showWarningDetails: true,
      displayComplexityMetrics: true,
      defaultPythonFilename: 'main.py',
    },
  };

  const mockUpdateTheme = vi.fn();
  const mockUpdateEditor = vi.fn();
  const mockUpdateAnalysis = vi.fn();
  const mockResetEditorDefaults = vi.fn();
  const mockResetAnalysisDefaults = vi.fn().mockResolvedValue({ success: true });
  const mockRefreshPreferences = vi.fn().mockResolvedValue(mockPreferences);
  const mockSavePreferences = vi.fn().mockResolvedValue({ success: true });
  const mockUpdateUser = vi.fn();
  const mockLogout = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();

    vi.spyOn(authContext, 'useAuth').mockReturnValue({
      user: mockUser,
      isAuthenticated: true,
      updateUser: mockUpdateUser,
      logout: mockLogout,
    });

    vi.spyOn(toastContext, 'useToast').mockReturnValue({
      toast: mockToast,
    });

    vi.spyOn(preferencesContext, 'usePreferences').mockReturnValue({
      theme: mockPreferences.theme,
      editor: mockPreferences.editor,
      analysis: mockPreferences.analysis,
      preferences: mockPreferences,
      updateTheme: mockUpdateTheme,
      updateEditor: mockUpdateEditor,
      updateAnalysis: mockUpdateAnalysis,
      resetEditorDefaults: mockResetEditorDefaults,
      resetAnalysisDefaults: mockResetAnalysisDefaults,
      refreshPreferences: mockRefreshPreferences,
      savePreferences: mockSavePreferences,
      isLoading: false,
      loadError: null,
      isSaving: false,
    });
  });

  const renderSettings = () =>
    render(
      <BrowserRouter>
        <SettingsPage />
      </BrowserRouter>
    );

  it('renders settings layout, title, updated descriptions, and all configuration tabs', () => {
    renderSettings();

    expect(screen.getByText('Settings & Preferences')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Customize your profile, account security, workspace appearance, editor settings, and analysis preferences.'
      )
    ).toBeInTheDocument();

    // Verify updated sidebar descriptions for all 6 sections
    expect(screen.getByText('Personal details & email')).toBeInTheDocument();
    expect(screen.getByText('Password & account security')).toBeInTheDocument();
    expect(screen.getByText('Theme & workspace styling')).toBeInTheDocument();
    expect(screen.getByText('Editor appearance & behavior')).toBeInTheDocument();
    expect(screen.getByText('History, results & filename')).toBeInTheDocument();
    expect(screen.getByText('Sessions & account management')).toBeInTheDocument();

    // Verify presence of all 6 tabs
    expect(screen.getAllByText('Profile').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Security').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Appearance').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Editor Preferences').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Analysis Preferences').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Account').length).toBeGreaterThanOrEqual(1);
    expect(mockRefreshPreferences).toHaveBeenCalled();
  });

  it('renders ProfileSection by default with user details and new descriptions', () => {
    renderSettings();

    expect(screen.getByText('Profile Settings')).toBeInTheDocument();
    expect(
      screen.getByText('Manage your display name and account information.')
    ).toBeInTheDocument();
    expect(
      screen.getByText('Your email address is linked to your account and cannot be changed.')
    ).toBeInTheDocument();
    expect(
      screen.getByText('This name appears on your dashboard and analysis history exports.')
    ).toBeInTheDocument();
    expect(screen.getByDisplayValue('developer@example.com')).toBeDisabled();
    expect(screen.getByDisplayValue('Alex Developer')).toBeInTheDocument();
    expect(screen.getByText('#42')).toBeInTheDocument();
    // Save button disabled when no changes made
    expect(screen.getByRole('button', { name: /Save Profile Changes/i })).toBeDisabled();
  });

  it('correctly formats Member Since date with middot and AM/PM', () => {
    // Exact format required: e.g. 16 Oct 2026 · 5:21 PM
    const formatted = formatMemberSinceDate('2026-10-16T17:21:00');
    expect(formatted).toBe('16 Oct 2026 · 5:21 PM');

    const formattedMorning = formatMemberSinceDate('2026-03-05T09:05:00');
    expect(formattedMorning).toBe('5 Mar 2026 · 9:05 AM');

    expect(formatMemberSinceDate(null)).toBe('Active');
    expect(formatMemberSinceDate('invalid-date')).toBe('Active');
  });

  it('validates and updates profile display name', async () => {
    vi.spyOn(settingsApi, 'updateProfile').mockResolvedValueOnce({
      status: 'success',
      user: { ...mockUser, display_name: 'Alex Lead Dev' },
    });

    renderSettings();

    const nameInput = screen.getByLabelText(/Display Name/i);
    const saveBtn = screen.getByRole('button', { name: /Save Profile Changes/i });

    // Too short validation (<2 chars)
    fireEvent.change(nameInput, { target: { value: 'A' } });
    fireEvent.click(saveBtn);
    expect(screen.getByText('Display name must be at least 2 characters long.')).toBeInTheDocument();

    // Valid update
    fireEvent.change(nameInput, { target: { value: 'Alex Lead Dev' } });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(settingsApi.updateProfile).toHaveBeenCalledWith({ display_name: 'Alex Lead Dev' });
      expect(mockUpdateUser).toHaveBeenCalled();
      expect(mockToast.success).toHaveBeenCalledWith('Profile updated successfully!');
      expect(screen.queryByText('Profile changes saved successfully!')).not.toBeInTheDocument();
    });
  });

  it('switches to Security tab and toggles password visibility', () => {
    renderSettings();

    // Switch to Security tab
    const securityTab = screen.getAllByRole('button', { name: /Security/i })[0];
    fireEvent.click(securityTab);

    expect(screen.getByText('Security & Password')).toBeInTheDocument();
    expect(
      screen.getByText('Manage your account password and keep your developer workspace secure.')
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/^Current Password$/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^New Password$/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Confirm New Password$/i)).toBeInTheDocument();

    const currentPassInput = screen.getByLabelText(/^Current Password$/i);
    expect(currentPassInput.type).toBe('password');

    // Toggle current password visibility
    const showCurrentBtn = screen.getByRole('button', { name: /Show current password/i });
    fireEvent.click(showCurrentBtn);
    expect(currentPassInput.type).toBe('text');
  });

  it('validates password requirements and changes password successfully', async () => {
    vi.spyOn(settingsApi, 'changePassword').mockResolvedValueOnce({
      status: 'success',
      message: 'Password changed successfully.',
    });

    renderSettings();

    const securityTab = screen.getAllByRole('button', { name: /Security/i })[0];
    fireEvent.click(securityTab);

    const currentInput = screen.getByLabelText(/^Current Password$/i);
    const newInput = screen.getByLabelText(/^New Password$/i);
    const confirmInput = screen.getByLabelText(/^Confirm New Password$/i);
    const submitBtn = screen.getByRole('button', { name: /Change Password/i });

    // Fill form with valid new password
    fireEvent.change(currentInput, { target: { value: 'OldPassword123!' } });
    fireEvent.change(newInput, { target: { value: 'NewSuperPass456#' } });
    fireEvent.change(confirmInput, { target: { value: 'NewSuperPass456#' } });

    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(settingsApi.changePassword).toHaveBeenCalledWith({
        current_password: 'OldPassword123!',
        new_password: 'NewSuperPass456#',
        confirm_password: 'NewSuperPass456#',
      });
      expect(screen.getByText('Your password has been securely updated.')).toBeInTheDocument();
    });
  });

  it('displays incorrect current password error only inline without duplicate toast, keeping form open for retry', async () => {
    renderSettings();

    const securityTab = screen.getAllByRole('button', { name: /Security/i })[0];
    fireEvent.click(securityTab);

    const currentInput = screen.getByLabelText(/^Current Password$/i);
    const newInput = screen.getByLabelText(/^New Password$/i);
    const confirmInput = screen.getByLabelText(/^Confirm New Password$/i);
    const submitBtn = screen.getByRole('button', { name: /Change Password/i });

    // Fill form
    fireEvent.change(currentInput, { target: { value: 'WrongOldPassword1!' } });
    fireEvent.change(newInput, { target: { value: 'NewSuperPass456#' } });
    fireEvent.change(confirmInput, { target: { value: 'NewSuperPass456#' } });

    vi.spyOn(settingsApi, 'changePassword').mockRejectedValueOnce(
      new Error('Incorrect current password. Please verify and try again.')
    );

    fireEvent.click(submitBtn);

    await waitFor(() => {
      // Inline error is shown
      expect(
        screen.getByText('Incorrect current password. Please verify and try again.')
      ).toBeInTheDocument();
      // No duplicate toast notification
      expect(mockToast.error).not.toHaveBeenCalled();
      // Form fields are preserved so user can correct and retry
      expect(currentInput.value).toBe('WrongOldPassword1!');
      expect(newInput.value).toBe('NewSuperPass456#');
      expect(confirmInput.value).toBe('NewSuperPass456#');
    });

    // User corrects password and retries
    vi.spyOn(settingsApi, 'changePassword').mockResolvedValueOnce({
      status: 'success',
      message: 'Password changed successfully.',
    });

    fireEvent.change(currentInput, { target: { value: 'CorrectOldPassword1!' } });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(settingsApi.changePassword).toHaveBeenCalledWith({
        current_password: 'CorrectOldPassword1!',
        new_password: 'NewSuperPass456#',
        confirm_password: 'NewSuperPass456#',
      });
      expect(mockToast.success).toHaveBeenCalledWith('Password changed successfully!');
    });
  });

  it('shows toast notification for other change password errors', async () => {
    renderSettings();

    const securityTab = screen.getAllByRole('button', { name: /Security/i })[0];
    fireEvent.click(securityTab);

    const currentInput = screen.getByLabelText(/^Current Password$/i);
    const newInput = screen.getByLabelText(/^New Password$/i);
    const confirmInput = screen.getByLabelText(/^Confirm New Password$/i);
    const submitBtn = screen.getByRole('button', { name: /Change Password/i });

    fireEvent.change(currentInput, { target: { value: 'OldPassword123!' } });
    fireEvent.change(newInput, { target: { value: 'NewSuperPass456#' } });
    fireEvent.change(confirmInput, { target: { value: 'NewSuperPass456#' } });

    vi.spyOn(settingsApi, 'changePassword').mockRejectedValueOnce(
      new Error('Unable to connect to the server to change password.')
    );

    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(mockToast.error).toHaveBeenCalledWith('Unable to connect to the server to change password.');
      expect(
        screen.getByText('Unable to connect to the server to change password.')
      ).toBeInTheDocument();
    });
  });

  it('switches to Appearance tab and changes theme', () => {
    renderSettings();

    const appearanceTab = screen.getAllByRole('button', { name: /Appearance/i })[0];
    fireEvent.click(appearanceTab);

    expect(screen.getByText('Appearance & Theme')).toBeInTheDocument();
    expect(
      screen.getByText('Customize your workspace appearance with your preferred theme.')
    ).toBeInTheDocument();
    expect(screen.getByText('Dark Theme')).toBeInTheDocument();
    expect(screen.getByText('Light Theme')).toBeInTheDocument();
    expect(screen.getByText('System Default')).toBeInTheDocument();

    // Verify updated theme card descriptions and badges
    expect(
      screen.getByText('A sleek, dark workspace with emerald accents for comfortable coding.')
    ).toBeInTheDocument();
    expect(
      screen.getByText('A clean, bright workspace with clear contrast and readable syntax highlighting.')
    ).toBeInTheDocument();
    expect(
      screen.getByText("Automatically matches your device's light or dark appearance.")
    ).toBeInTheDocument();
    expect(screen.getByText('Recommended')).toBeInTheDocument();
    expect(screen.getByText('High Visibility')).toBeInTheDocument();
    expect(screen.getByText('Automatic')).toBeInTheDocument();

    // Select Light theme
    const lightThemeCard = screen.getByRole('button', { name: /Light Theme/i });
    fireEvent.click(lightThemeCard);

    expect(mockUpdateTheme).toHaveBeenCalledWith('light');
  });

  it('switches to Editor Preferences tab, updates controls, and resets defaults', async () => {
    renderSettings();

    const editorTab = screen.getAllByRole('button', { name: /Editor Preferences/i })[0];
    fireEvent.click(editorTab);

    expect(screen.getAllByText('Editor Preferences').length).toBeGreaterThanOrEqual(1);
    expect(
      screen.getByText("Customize your code editor's appearance, formatting, and behavior.")
    ).toBeInTheDocument();
    expect(screen.getByText('Real-time Editor Rendering Preview')).toBeInTheDocument();

    // Verify all 6 updated setting descriptions
    expect(screen.getByText('Adjust the text size in the code editor.')).toBeInTheDocument();
    expect(screen.getByText('Set the number of spaces used for indentation.')).toBeInTheDocument();
    expect(screen.getByText('Wrap long lines to fit the editor width.')).toBeInTheDocument();
    expect(screen.getByText('Show line numbers beside your code.')).toBeInTheDocument();
    expect(screen.getByText('Display a compact overview of your code.')).toBeInTheDocument();
    expect(screen.getByText('Automatically resize the editor to fit its container.')).toBeInTheDocument();

    // Verify Tab Indentation options and subtitles
    expect(screen.getByText('Compact')).toBeInTheDocument();
    expect(screen.getByText('PEP 8 Recommended')).toBeInTheDocument();

    // Change Font Size slider
    const slider = screen.getByLabelText('Editor Font Size slider');
    fireEvent.change(slider, { target: { value: '16' } });
    expect(mockUpdateEditor).toHaveBeenCalledWith({ fontSize: 16 });

    // Change Tab Size
    const twoSpacesBtn = screen.getByRole('button', { name: /2 Spaces/i });
    fireEvent.click(twoSpacesBtn);
    expect(mockUpdateEditor).toHaveBeenCalledWith({ tabSize: 2 });

    // Toggle Word Wrap switch
    const wrapSwitch = screen.getAllByRole('switch')[0];
    fireEvent.click(wrapSwitch);
    expect(mockUpdateEditor).toHaveBeenCalledWith({ wordWrap: 'off' });

    // Save preferences
    const saveBtn = screen.getByRole('button', { name: /Save Editor Preferences/i });
    fireEvent.click(saveBtn);
    await waitFor(() => {
      expect(mockSavePreferences).toHaveBeenCalled();
      expect(mockToast.success).toHaveBeenCalledWith('Editor preferences saved successfully!');
      expect(screen.queryByText('Editor settings saved and synchronized!')).not.toBeInTheDocument();
    });

    // Reset to Defaults - opens confirmation modal
    const resetBtn = screen.getByRole('button', { name: /Reset to Defaults/i });
    fireEvent.click(resetBtn);

    // Verify confirmation modal content
    const resetDialog = screen.getByRole('dialog', { name: /Reset Editor Preferences\?/i });
    expect(resetDialog).toBeInTheDocument();
    expect(within(resetDialog).getByText('Reset Editor Preferences?')).toBeInTheDocument();
    expect(within(resetDialog).getByText('Restore default editor settings')).toBeInTheDocument();
    expect(
      within(resetDialog).getByText(
        'This will restore all Editor Preferences to their default settings. Your profile, security, appearance, and analysis preferences will remain unchanged.'
      )
    ).toBeInTheDocument();

    // Test Cancel button closes dialog without resetting
    const cancelBtn = within(resetDialog).getByRole('button', { name: /Cancel/i });
    fireEvent.click(cancelBtn);
    expect(screen.queryByRole('dialog', { name: /Reset Editor Preferences\?/i })).not.toBeInTheDocument();
    expect(mockResetEditorDefaults).not.toHaveBeenCalled();

    // Reopen and Confirm Reset
    fireEvent.click(resetBtn);
    const confirmResetDialog = screen.getByRole('dialog', { name: /Reset Editor Preferences\?/i });
    const confirmBtn = within(confirmResetDialog).getByRole('button', { name: /Confirm Reset/i });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(mockResetEditorDefaults).toHaveBeenCalled();
    });
  });

  it('switches to Account tab and opens Delete Account modal', async () => {
    renderSettings();

    const accountTab = screen.getAllByRole('button', { name: /Account/i })[0];
    fireEvent.click(accountTab);

    expect(screen.getByText('Account & Session')).toBeInTheDocument();
    expect(
      screen.getByText('Manage your account information, active session, and account security.')
    ).toBeInTheDocument();
    expect(
      screen.getByText(`Joined ${formatMemberSinceDate(mockUser.created_at)}`)
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Log Out$/i })).toBeInTheDocument();
    expect(screen.getByText('Danger Zone')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Permanently delete your account and all associated analysis history, saved results, and preferences. This action cannot be undone.'
      )
    ).toBeInTheDocument();

    // Open Delete Account Modal
    const deleteBtn = screen.getByRole('button', { name: /Delete Account/i });
    fireEvent.click(deleteBtn);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText(/Permanent and irreversible action/i)).toBeInTheDocument();
    expect(
      screen.getByText(/This will permanently delete your account, analysis history, and saved preferences/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/to permanently delete your account/i)
    ).toBeInTheDocument();

    // Fill modal confirmation and test password toggle
    const passInput = screen.getByPlaceholderText('Enter current password');
    expect(passInput.type).toBe('password');
    const togglePassBtn = screen.getByRole('button', { name: /Show password/i });
    fireEvent.click(togglePassBtn);
    expect(passInput.type).toBe('text');
    fireEvent.click(screen.getByRole('button', { name: /Hide password/i }));
    expect(passInput.type).toBe('password');

    const deleteWordInput = screen.getByPlaceholderText('DELETE');
    const confirmDeleteBtn = screen.getByRole('button', { name: /Delete My Account/i });

    // Test incorrect password error message, keeping modal open, preserving DELETE word, and no duplicate toast
    vi.spyOn(settingsApi, 'deleteAccount').mockRejectedValueOnce(
      new Error('Incorrect password. Please try again.')
    );

    fireEvent.change(passInput, { target: { value: 'WrongPassword!' } });
    fireEvent.change(deleteWordInput, { target: { value: 'DELETE' } });
    fireEvent.click(confirmDeleteBtn);

    await waitFor(() => {
      expect(screen.getByText('Incorrect password. Please try again.')).toBeInTheDocument();
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      // No duplicate toast for incorrect password
      expect(mockToast.error).not.toHaveBeenCalled();
      // DELETE confirmation text is preserved
      expect(deleteWordInput.value).toBe('DELETE');
    });

    // Test correct password succeeds
    vi.spyOn(settingsApi, 'deleteAccount').mockResolvedValueOnce({
      status: 'success',
      message: 'Account deleted successfully.',
    });

    fireEvent.change(passInput, { target: { value: 'MyPassword123!' } });
    fireEvent.click(confirmDeleteBtn);

    await waitFor(() => {
      expect(settingsApi.deleteAccount).toHaveBeenCalledWith({ password: 'MyPassword123!' });
      expect(mockToast.success).toHaveBeenCalledWith('Your account has been deleted.');
    });
  });

  it('shows toast notification for non-password delete account errors', async () => {
    renderSettings();

    const accountTab = screen.getAllByRole('button', { name: /Account/i })[0];
    fireEvent.click(accountTab);

    const deleteBtn = screen.getByRole('button', { name: /Delete Account/i });
    fireEvent.click(deleteBtn);

    const passInput = screen.getByPlaceholderText('Enter current password');
    const deleteWordInput = screen.getByPlaceholderText('DELETE');
    const confirmDeleteBtn = screen.getByRole('button', { name: /Delete My Account/i });

    vi.spyOn(settingsApi, 'deleteAccount').mockRejectedValueOnce(
      new Error('Unable to connect to the server to delete account.')
    );

    fireEvent.change(passInput, { target: { value: 'MyPassword123!' } });
    fireEvent.change(deleteWordInput, { target: { value: 'DELETE' } });
    fireEvent.click(confirmDeleteBtn);

    await waitFor(() => {
      expect(mockToast.error).toHaveBeenCalledWith('Unable to connect to the server to delete account.');
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });
  });

  it('switches to Analysis Preferences tab, renders controls, toggles switches, and saves preferences', async () => {
    renderSettings();

    const analysisTab = screen.getAllByRole('button', { name: /Analysis Preferences/i })[0];
    fireEvent.click(analysisTab);

    expect(
      screen.getByRole('heading', { name: 'Analysis Preferences' })
    ).toBeInTheDocument();
    expect(
      screen.getByText('Customize how analysis results are displayed, saved, and managed.')
    ).toBeInTheDocument();

    // Verify all 4 updated toggle setting descriptions
    expect(
      screen.getByText('Automatically save completed analyses to your history.')
    ).toBeInTheDocument();
    expect(
      screen.getByText('Display recommendations to improve code quality.')
    ).toBeInTheDocument();
    expect(
      screen.getByText('Show detailed warnings and suggested fixes.')
    ).toBeInTheDocument();
    expect(
      screen.getByText('Show cyclomatic complexity metrics in analysis results.')
    ).toBeInTheDocument();
    expect(
      screen.getByText('Used as the filename when starting a new analysis.')
    ).toBeInTheDocument();

    const autoSaveSwitch = screen.getByRole('switch', {
      name: /Automatically Save Analysis History/i,
    });
    const suggestionsSwitch = screen.getByRole('switch', {
      name: /Show Code Quality Suggestions/i,
    });
    const warningDetailsSwitch = screen.getByRole('switch', {
      name: /Show Warning Details/i,
    });
    const complexitySwitch = screen.getByRole('switch', {
      name: /Display Complexity Metrics/i,
    });
    const filenameInput = screen.getByLabelText(/Default Python Filename/i);

    expect(autoSaveSwitch).toHaveAttribute('aria-checked', 'true');
    expect(suggestionsSwitch).toHaveAttribute('aria-checked', 'true');
    expect(warningDetailsSwitch).toHaveAttribute('aria-checked', 'true');
    expect(complexitySwitch).toHaveAttribute('aria-checked', 'true');
    expect(filenameInput).toHaveValue('main.py');

    // Toggle switches OFF
    fireEvent.click(autoSaveSwitch);
    fireEvent.click(complexitySwitch);
    expect(autoSaveSwitch).toHaveAttribute('aria-checked', 'false');
    expect(complexitySwitch).toHaveAttribute('aria-checked', 'false');

    // Update filename to valid value
    fireEvent.change(filenameInput, { target: { value: 'app_runner.py' } });

    const saveBtn = screen.getByRole('button', { name: /Save Analysis Preferences/i });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(mockSavePreferences).toHaveBeenCalledWith({
        analysis: {
          autoSaveHistory: false,
          showCodeQualitySuggestions: true,
          showWarningDetails: true,
          displayComplexityMetrics: false,
          defaultPythonFilename: 'app_runner.py',
        },
      });
      expect(mockToast.success).toHaveBeenCalledWith('Analysis preferences saved successfully!');
      expect(
        screen.queryByText('Analysis preferences saved and synchronized!')
      ).not.toBeInTheDocument();
    });
  });

  it('validates Default Python Filename and rejects empty or invalid filenames', () => {
    renderSettings();

    const analysisTab = screen.getAllByRole('button', { name: /Analysis Preferences/i })[0];
    fireEvent.click(analysisTab);

    const filenameInput = screen.getByLabelText(/Default Python Filename/i);
    const saveBtn = screen.getByRole('button', { name: /Save Analysis Preferences/i });

    // Empty filename
    fireEvent.change(filenameInput, { target: { value: '   ' } });
    expect(screen.getByText('Default Python filename cannot be empty.')).toBeInTheDocument();
    expect(saveBtn).toBeDisabled();

    // Non-.py filename
    fireEvent.change(filenameInput, { target: { value: 'notes.txt' } });
    expect(screen.getByText('Default Python filename must end with .py.')).toBeInTheDocument();
    expect(saveBtn).toBeDisabled();

    // Path separator rejected
    fireEvent.change(filenameInput, { target: { value: 'src/main.py' } });
    expect(
      screen.getByText("Default Python filename cannot contain path separators or '..'.")
    ).toBeInTheDocument();
    expect(saveBtn).toBeDisabled();

    // Valid filename restores save button
    fireEvent.change(filenameInput, { target: { value: 'worker.py' } });
    expect(saveBtn).not.toBeDisabled();
    expect(mockSavePreferences).not.toHaveBeenCalled();
  });

  it('asks for confirmation before resetting Analysis Preferences only', async () => {
    vi.spyOn(preferencesContext, 'usePreferences').mockReturnValue({
      theme: 'dark',
      editor: mockPreferences.editor,
      analysis: {
        autoSaveHistory: false,
        showCodeQualitySuggestions: false,
        showWarningDetails: false,
        displayComplexityMetrics: false,
        defaultPythonFilename: 'custom.py',
      },
      preferences: mockPreferences,
      updateTheme: mockUpdateTheme,
      updateEditor: mockUpdateEditor,
      updateAnalysis: mockUpdateAnalysis,
      resetEditorDefaults: mockResetEditorDefaults,
      resetAnalysisDefaults: mockResetAnalysisDefaults,
      refreshPreferences: mockRefreshPreferences,
      savePreferences: mockSavePreferences,
      isLoading: false,
      loadError: null,
      isSaving: false,
    });

    renderSettings();

    const analysisTab = screen.getAllByRole('button', { name: /Analysis Preferences/i })[0];
    fireEvent.click(analysisTab);

    // Click Reset to Defaults -> opens confirmation modal
    const resetBtn = screen.getByRole('button', { name: /Reset to Defaults/i });
    fireEvent.click(resetBtn);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Reset Analysis Preferences?')).toBeInTheDocument();

    // Cancel does not reset
    fireEvent.click(screen.getByRole('button', { name: /^Cancel$/i }));
    expect(mockResetAnalysisDefaults).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Open again and Confirm Reset
    fireEvent.click(resetBtn);
    fireEvent.click(screen.getByRole('button', { name: /Confirm Reset/i }));

    await waitFor(() => {
      expect(mockResetAnalysisDefaults).toHaveBeenCalledTimes(1);
      expect(mockResetEditorDefaults).not.toHaveBeenCalled();
      expect(mockUpdateTheme).not.toHaveBeenCalled();
      expect(mockToast.success).toHaveBeenCalledWith('Analysis preferences reset to default values.');
      expect(
        screen.queryByText('Analysis preferences reset to default values.')
      ).not.toBeInTheDocument();
    });
  });

  it('displays loading, disabled, and error states in Analysis Preferences', async () => {
    // 1. Loading state disables controls
    vi.spyOn(preferencesContext, 'usePreferences').mockReturnValue({
      theme: 'dark',
      editor: mockPreferences.editor,
      analysis: mockPreferences.analysis,
      preferences: mockPreferences,
      updateTheme: mockUpdateTheme,
      updateEditor: mockUpdateEditor,
      updateAnalysis: mockUpdateAnalysis,
      resetEditorDefaults: mockResetEditorDefaults,
      resetAnalysisDefaults: mockResetAnalysisDefaults,
      refreshPreferences: mockRefreshPreferences,
      savePreferences: mockSavePreferences,
      isLoading: true,
      loadError: 'Unable to load saved preferences.',
      isSaving: false,
    });

    renderSettings();

    const analysisTab = screen.getAllByRole('button', { name: /Analysis Preferences/i })[0];
    fireEvent.click(analysisTab);

    expect(screen.getByText('Loading saved analysis preferences...')).toBeInTheDocument();
    expect(screen.getByText('Unable to load saved preferences.')).toBeInTheDocument();
    expect(
      screen.getByRole('switch', { name: /Automatically Save Analysis History/i })
    ).toBeDisabled();
    expect(screen.getByLabelText(/Default Python Filename/i)).toBeDisabled();
    expect(screen.getByRole('button', { name: /Save Analysis Preferences/i })).toBeDisabled();

    // 2. Save error state
    mockSavePreferences.mockResolvedValueOnce({
      success: false,
      error: 'Database service temporarily unavailable.',
    });

    vi.spyOn(preferencesContext, 'usePreferences').mockReturnValue({
      theme: 'dark',
      editor: mockPreferences.editor,
      analysis: mockPreferences.analysis,
      preferences: mockPreferences,
      updateTheme: mockUpdateTheme,
      updateEditor: mockUpdateEditor,
      updateAnalysis: mockUpdateAnalysis,
      resetEditorDefaults: mockResetEditorDefaults,
      resetAnalysisDefaults: mockResetAnalysisDefaults,
      refreshPreferences: mockRefreshPreferences,
      savePreferences: mockSavePreferences,
      isLoading: false,
      loadError: null,
      isSaving: false,
    });

    renderSettings();
    const analysisTabs = screen.getAllByRole('button', { name: /Analysis Preferences/i });
    fireEvent.click(analysisTabs[analysisTabs.length - 1]);

    const saveButtons = screen.getAllByRole('button', { name: /Save Analysis Preferences/i });
    fireEvent.click(saveButtons[saveButtons.length - 1]);

    await waitFor(() => {
      expect(
        screen.getByText('Database service temporarily unavailable.')
      ).toBeInTheDocument();
    });
  });
});
