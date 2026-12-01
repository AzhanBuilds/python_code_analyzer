import { apiClient } from './analyzerApi';

/**
 * Fetch settings including user profile and preferences.
 */
export const getSettings = async () => {
  try {
    const response = await apiClient.get('/settings');
    return response.data;
  } catch (error) {
    if (error.response?.data?.error) {
      throw new Error(error.response.data.error);
    }
    if (error.request) {
      throw new Error('Unable to connect to the server. Please ensure the backend is running.');
    }
    throw new Error(error.message || 'Failed to load user settings.');
  }
};

/**
 * Update user display name.
 */
export const updateProfile = async ({ display_name }) => {
  try {
    const response = await apiClient.put('/settings/profile', { display_name });
    return response.data;
  } catch (error) {
    if (error.response?.data?.error) {
      throw new Error(error.response.data.error);
    }
    if (error.request) {
      throw new Error('Unable to connect to the server to update profile.');
    }
    throw new Error(error.message || 'Failed to update profile.');
  }
};

/**
 * Change authenticated user password.
 */
export const changePassword = async ({ current_password, new_password, confirm_password }) => {
  try {
    const response = await apiClient.put('/settings/password', {
      current_password,
      new_password,
      confirm_password,
    });
    return response.data;
  } catch (error) {
    if (error.response?.data?.error) {
      throw new Error(error.response.data.error);
    }
    if (error.request) {
      throw new Error('Unable to connect to the server to change password.');
    }
    throw new Error(error.message || 'Failed to change password.');
  }
};

/**
 * Fetch user preferences (theme, editor, and analysis preferences).
 */
export const getPreferences = async () => {
  try {
    const response = await apiClient.get('/settings/preferences');
    return response.data?.preferences;
  } catch (error) {
    if (error.response?.data?.error) {
      throw new Error(error.response.data.error);
    }
    throw new Error(error.message || 'Failed to load preferences.');
  }
};

/**
 * Update user preferences (theme, editor, and analysis preferences).
 */
export const updatePreferences = async (preferences) => {
  try {
    const response = await apiClient.put('/settings/preferences', preferences);
    return response.data;
  } catch (error) {
    if (error.response?.data?.error) {
      throw new Error(error.response.data.error);
    }
    if (error.request) {
      throw new Error('Unable to connect to the server to save preferences.');
    }
    throw new Error(error.message || 'Failed to save preferences.');
  }
};

/**
 * Delete account with password confirmation.
 */
export const deleteAccount = async ({ password }) => {
  try {
    const response = await apiClient.delete('/settings/account', {
      data: { password },
    });
    return response.data;
  } catch (error) {
    if (error.response?.data?.error) {
      throw new Error(error.response.data.error);
    }
    if (error.request) {
      throw new Error('Unable to connect to the server to delete account.');
    }
    throw new Error(error.message || 'Failed to delete account.');
  }
};

export default {
  getSettings,
  updateProfile,
  changePassword,
  getPreferences,
  updatePreferences,
  deleteAccount,
};

