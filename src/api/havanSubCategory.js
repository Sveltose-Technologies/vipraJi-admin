import { apiClient } from './apiClient';

export const getAllHavanSubCategories = async (params = {}) => {
  const response = await apiClient.get('/havan/subcategories', { params });
  return response.data;
};

export const getHavanSubCategoriesByCategoryId = async (categoryId, params = {}) => {
  const response = await apiClient.get(`/havan/categories/${categoryId}/subcategories`, { params });
  return response.data;
};

export const getHavanSubCategoryTree = async (params = {}) => {
  const response = await apiClient.get('/havan/subcategories/tree', { params });
  return response.data;
};

export const getHavanSubCategoryById = async (id) => {
  const response = await apiClient.get(`/havan/subcategories/${id}`);
  return response.data;
};

export const getHavanSubCategoryChildren = async (id, params = {}) => {
  const response = await apiClient.get(`/havan/subcategories/${id}/children`, { params });
  return response.data;
};

export const createHavanSubCategory = async (data) => {
  const response = await apiClient.post('/havan/subcategories', data);
  return response.data;
};

export const updateHavanSubCategory = async (id, data) => {
  const response = await apiClient.put(`/havan/subcategories/${id}`, data);
  return response.data;
};

export const updateHavanSubCategoryStatus = async (id, isActive) => {
  const response = await apiClient.patch(`/havan/subcategories/${id}/status`, { isActive });
  return response.data;
};

export const deleteHavanSubCategory = async (id) => {
  const response = await apiClient.delete(`/havan/subcategories/${id}`);
  return response.data;
};
