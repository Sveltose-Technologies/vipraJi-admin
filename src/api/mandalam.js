import { apiClient } from './apiClient';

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
