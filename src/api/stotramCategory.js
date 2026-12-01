import { apiClient } from './apiClient';
export * from './stotramSubCategory';

// --- Stotram Category ---

export const createStotramCategory = async (data) => {
  const response = await apiClient.post('/stotram-category/create', data);
  return response.data;
};

export const getAllStotramCategories = async () => {
  const response = await apiClient.get('/stotram-category/get-all');
  return response.data;
};

export const getStotramCategoryById = async (id) => {
  const response = await apiClient.get(`/stotram-category/get-by-id/${id}`);
  return response.data;
};

export const updateStotramCategory = async (id, data) => {
  try {
    const response = await apiClient.put(`/stotram-category/update/${id}`, data);
    return response.data;
  } catch (err) {
    if (err.response?.status === 404) {
      // Fallback in case backend route uses alternative spelling
      const fallbackResponse = await apiClient.put(`/stotram-categoryy/update/${id}`, data);
      return fallbackResponse.data;
    }
    throw err;
  }
};

export const deleteStotramCategory = async (id) => {
  const response = await apiClient.delete(`/stotram-category/delete/${id}`);
  return response.data;
};
