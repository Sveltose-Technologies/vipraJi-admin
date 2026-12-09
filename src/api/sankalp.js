import { apiClient } from './apiClient';

// Sankalp Category
export const createSankalpCategory = async (data) => {
  const response = await apiClient.post('/sankalp-category/create', data);
  return response.data;
};

export const getAllSankalpCategories = async (params = {}) => {
  const response = await apiClient.get('/sankalp-category/get-all', { params });
  return response.data;
};

export const getSankalpCategoryById = async (id) => {
  const response = await apiClient.get(`/sankalp-category/get-by-id/${id}`);
  return response.data;
};

export const updateSankalpCategory = async (id, data) => {
  const response = await apiClient.put(`/sankalp-category/update/${id}`, data);
  return response.data;
};

export const deleteSankalpCategory = async (id) => {
  const response = await apiClient.delete(`/sankalp-category/delete/${id}`);
  return response.data;
};

// Sankalp
export const createSankalp = async (data) => {
  const response = await apiClient.post('/sankalp/create', data);
  return response.data;
};

export const getAllSankalps = async (params = {}) => {
  const response = await apiClient.get('/sankalp/get-all', { params });
  return response.data;
};

export const getSankalpsByCategoryId = async (categoryId) => {
  const response = await apiClient.get(`/sankalp/get-by-category/${categoryId}`);
  return response.data;
};

export const getSankalpById = async (id) => {
  const response = await apiClient.get(`/sankalp/get-by-id/${id}`);
  return response.data;
};

export const updateSankalp = async (id, data) => {
  const response = await apiClient.put(`/sankalp/update/${id}`, data);
  return response.data;
};

export const deleteSankalp = async (id) => {
  const response = await apiClient.delete(`/sankalp/delete/${id}`);
  return response.data;
};
