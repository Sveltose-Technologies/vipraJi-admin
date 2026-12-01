import { apiClient } from './apiClient';

export const getAllHavanCategories = async (params = {}) => {
  const response = await apiClient.get('/havan/categories', { params });
  return response.data;
};

export const getHavanCategoryById = async (id) => {
  const response = await apiClient.get(`/havan/categories/${id}`);
  return response.data;
};

export const createHavanCategory = async (data) => {
  const response = await apiClient.post('/havan/categories', data);
  return response.data;
};

export const updateHavanCategory = async (id, data) => {
  const response = await apiClient.put(`/havan/categories/${id}`, data);
  return response.data;
};

export const updateHavanCategoryStatus = async (id, isActive) => {
  const response = await apiClient.patch(`/havan/categories/${id}/status`, { isActive });
  return response.data;
};

export const deleteHavanCategory = async (id) => {
  const response = await apiClient.delete(`/havan/categories/${id}`);
  return response.data;
};
