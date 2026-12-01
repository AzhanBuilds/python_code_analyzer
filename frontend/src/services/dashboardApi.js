import { apiClient } from './analyzerApi';

/**
 * Fetch aggregated dashboard statistics and recent activity for the authenticated user.
 */
export const getDashboardStats = async (params = {}) => {
  try {
    const response = await apiClient.get('/dashboard', { params });
    return response.data;
  } catch (error) {
    if (error.response?.data?.error) {
      throw new Error(error.response.data.error);
    }
    if (error.request) {
      throw new Error('Unable to connect to the server to fetch dashboard statistics.');
    }
    throw new Error(error.message || 'Failed to fetch dashboard data.');
  }
};

export default {
  getDashboardStats,
};
