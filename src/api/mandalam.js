import { apiClient } from './apiClient';

// Mandalam Category APIs
export const createMandalamCategory = async (data) => {
  const response = await apiClient.post('/mandalam-category/create', data);
  return response.data;
};

export const getAllMandalamCategories = async (params = {}) => {
  const response = await apiClient.get('/mandalam-category/get-all', { params });
  return response.data;
};

export const getMandalamCategoryById = async (id) => {
  const response = await apiClient.get(`/mandalam-category/get-by-id/${id}`);
  return response.data;
};

export const updateMandalamCategory = async (id, data) => {
  const response = await apiClient.put(`/mandalam-category/update/${id}`, data);
  return response.data;
};

export const deleteMandalamCategory = async (id) => {
  const response = await apiClient.delete(`/mandalam-category/delete/${id}`);
  return response.data;
};

// Mandalam Item APIs
export const createMandalam = async (formData) => {
  const isFormData = typeof FormData !== 'undefined' && formData instanceof FormData;
  const response = await apiClient.post('/mandalam/create', formData, {
    headers: isFormData ? { 'Content-Type': 'multipart/form-data' } : {},
  });
  return response.data;
};

export const getAllMandalams = async (params = {}) => {
  const response = await apiClient.get('/mandalam/get-all', { params });
  return response.data;
};

export const getMandalamById = async (id) => {
  const response = await apiClient.get(`/mandalam/get-by-id/${id}`);
  return response.data;
};

export const updateMandalam = async (id, formData) => {
  const isFormData = typeof FormData !== 'undefined' && formData instanceof FormData;
  const response = await apiClient.put(`/mandalam/update/${id}`, formData, {
    headers: isFormData ? { 'Content-Type': 'multipart/form-data' } : {},
  });
  return response.data;
};

export const deleteMandalam = async (id) => {
  const response = await apiClient.delete(`/mandalam/delete/${id}`);
  return response.data;
};
