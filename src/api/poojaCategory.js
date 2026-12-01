import { apiClient } from './apiClient';
export * from './poojaLibrarySubCategory';

// --- Pooja Library Category ---

export const createPoojaCategory = async (data) => {
  const response = await apiClient.post('/pooja-library-category/create', data);
  return response.data;
};

export const getAllPoojaCategories = async () => {
  const response = await apiClient.get('/pooja-library-category/get-all');
  return response.data;
};

export const getPoojaCategoryById = async (id) => {
  const response = await apiClient.get(`/pooja-library-category/get-by-id/${id}`);
  return response.data;
};

export const updatePoojaCategory = async (id, data) => {
  const response = await apiClient.put(`/pooja-library-category/update/${id}`, data);
  return response.data;
};

export const deletePoojaCategory = async (id) => {
  const response = await apiClient.delete(`/pooja-library-category/delete/${id}`);
  return response.data;
};
