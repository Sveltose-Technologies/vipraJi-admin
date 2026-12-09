import { apiClient } from './apiClient';

// Prathna Category
export const createPrathnaCategory = async (data) => {
  const response = await apiClient.post('/prathna-category/create', data);
  return response.data;
};

export const getAllPrathnaCategories = async (params = {}) => {
  const response = await apiClient.get('/prathna-category/get-all', { params });
  return response.data;
};

export const getPrathnaCategoryById = async (id) => {
  const response = await apiClient.get(`/prathna-category/get-by-id/${id}`);
  return response.data;
};

export const updatePrathnaCategory = async (id, data) => {
  const response = await apiClient.put(`/prathna-category/update/${id}`, data);
  return response.data;
};

export const deletePrathnaCategory = async (id) => {
  const response = await apiClient.delete(`/prathna-category/delete/${id}`);
  return response.data;
};

// Prathna
export const createPrathna = async (data) => {
  const response = await apiClient.post('/prathna/create', data);
  return response.data;
};

export const getAllPrathnas = async (params = {}) => {
  const response = await apiClient.get('/prathna/get-all', { params });
  return response.data;
};

export const getPrathnasByCategoryId = async (categoryId) => {
  const response = await apiClient.get(`/prathna/get-by-category/${categoryId}`);
  return response.data;
};

export const getPrathnaById = async (id) => {
  const response = await apiClient.get(`/prathna/get-by-id/${id}`);
  return response.data;
};

export const updatePrathna = async (id, data) => {
  const response = await apiClient.put(`/prathna/update/${id}`, data);
  return response.data;
};

export const deletePrathna = async (id) => {
  const response = await apiClient.delete(`/prathna/delete/${id}`);
  return response.data;
};
