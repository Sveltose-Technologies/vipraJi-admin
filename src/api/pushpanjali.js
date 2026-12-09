import { apiClient } from './apiClient';

// Pushpanjali Category
export const createPushpanjaliCategory = async (data) => {
  const response = await apiClient.post('/pushpanjali-category/create', data);
  return response.data;
};

export const getAllPushpanjaliCategories = async (params = {}) => {
  const response = await apiClient.get('/pushpanjali-category/get-all', { params });
  return response.data;
};

export const getPushpanjaliCategoryById = async (id) => {
  const response = await apiClient.get(`/pushpanjali-category/get-by-id/${id}`);
  return response.data;
};

export const updatePushpanjaliCategory = async (id, data) => {
  const response = await apiClient.put(`/pushpanjali-category/update/${id}`, data);
  return response.data;
};

export const deletePushpanjaliCategory = async (id) => {
  const response = await apiClient.delete(`/pushpanjali-category/delete/${id}`);
  return response.data;
};

// Pushpanjali
export const createPushpanjali = async (data) => {
  const response = await apiClient.post('/pushpanjali/create', data);
  return response.data;
};

export const getAllPushpanjalis = async (params = {}) => {
  const response = await apiClient.get('/pushpanjali/get-all', { params });
  return response.data;
};

export const getPushpanjalisByCategoryId = async (categoryId) => {
  const response = await apiClient.get(`/pushpanjali/get-by-category/${categoryId}`);
  return response.data;
};

export const getPushpanjaliById = async (id) => {
  const response = await apiClient.get(`/pushpanjali/get-by-id/${id}`);
  return response.data;
};

export const updatePushpanjali = async (id, data) => {
  const response = await apiClient.put(`/pushpanjali/update/${id}`, data);
  return response.data;
};

export const deletePushpanjali = async (id) => {
  const response = await apiClient.delete(`/pushpanjali/delete/${id}`);
  return response.data;
};
