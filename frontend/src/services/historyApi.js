import { apiClient } from './analyzerApi';

export const getHistory = async ({ page = 1, perPage = 10, sort, category, search } = {}) => {
  try {
    const params = { page, per_page: perPage };
    if (sort) params.sort = sort;
    if (category) params.category = category;
    if (search) params.search = search;
    const response = await apiClient.get('/history', { params });
    return response.data;
  } catch (error) {
    if (error.response?.data?.error) {
      throw new Error(error.response.data.error);
    }
    if (error.request) {
      throw new Error('Unable to connect to the server to fetch history.');
    }
    throw new Error(error.message || 'Failed to fetch analysis history.');
  }
};

export const getHistoryDetail = async (id) => {
  try {
    const response = await apiClient.get(`/history/${id}`);
    return response.data?.record;
  } catch (error) {
    if (error.response?.data?.error) {
      throw new Error(error.response.data.error);
    }
    throw new Error(error.message || 'Failed to fetch analysis details.');
  }
};

export const saveHistory = async ({ code, filename, result }) => {
  try {
    const response = await apiClient.post('/history', {
      code,
      filename,
      result,
    });
    return response.data?.record;
  } catch (error) {
    if (error.response?.data?.error) {
      throw new Error(error.response.data.error);
    }
    throw new Error(error.message || 'Failed to save analysis history.');
  }
};

export const deleteHistory = async (id) => {
  try {
    const response = await apiClient.delete(`/history/${id}`);
    return response.data;
  } catch (error) {
    if (error.response?.data?.error) {
      throw new Error(error.response.data.error);
    }
    throw new Error(error.message || 'Failed to delete history item.');
  }
};

export default {
  getHistory,
  getHistoryDetail,
  saveHistory,
  deleteHistory,
};
