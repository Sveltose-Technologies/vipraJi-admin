import { apiClient } from './apiClient';

/**
 * Stotram Sub Category API Service
 * Supports 4-level nesting:
 * Level 1 (Root): parentSubCategoryId is null/omitted
 * Level 2, 3, 4: parentSubCategoryId is required
 */

// Create Stotram SubCategory (Level 1 Root or Level 2-4 Nested)
export const createStotramSubCategory = async (data) => {
  const payload = {
    categoryId: data.categoryId,
    subCategoryName: (data.subCategoryName || data.title)?.trim(),
    description: data.description || '',
    isActive: data.isActive !== undefined ? Boolean(data.isActive) : true,
  };
  if (data.parentSubCategoryId) {
    payload.parentSubCategoryId = data.parentSubCategoryId;
  }
  // Optional content fields if passed
  if (data.textEditor !== undefined) payload.textEditor = data.textEditor;
  if (data.audioFile !== undefined) payload.audioFile = data.audioFile;
  if (data.pdf !== undefined) payload.pdf = data.pdf;
  if (data.isFavorite !== undefined) payload.isFavorite = Boolean(data.isFavorite);

  const response = await apiClient.post('/stotram-sub-category/create', payload);
  return response.data;
};

// Get All Stotram SubCategories (Returns full nested tree hierarchy with all levels)
export const getAllStotramSubCategories = async (params = {}) => {
  const queryParams = { tree: true, ...params };
  const response = await apiClient.get('/stotram-sub-category/get-all', { params: queryParams });
  return response.data;
};

// Get Complete Stotram Hierarchy Tree for a Category (Dedicated endpoint with fallback to query option)
export const getStotramSubCategoryTree = async (categoryId) => {
  try {
    const params = categoryId && categoryId !== 'all' ? { categoryId } : {};
    const response = await apiClient.get('/stotram-sub-category/tree', {
      params,
    });
    return response.data;
  } catch {
    // Fallback to get-all?categoryId=:categoryId&tree=true
    const fallbackParams = { tree: true };
    if (categoryId && categoryId !== 'all') {
      fallbackParams.categoryId = categoryId;
    }
    const fallbackRes = await apiClient.get('/stotram-sub-category/get-all', {
      params: fallbackParams,
    });
    return fallbackRes.data;
  }
};

// Get Stotram SubCategory By ID
export const getStotramSubCategoryById = async (id) => {
  const response = await apiClient.get(`/stotram-sub-category/get-by-id/${id}`);
  return response.data;
};

// Get Immediate Stotram Children
export const getStotramSubCategoryChildren = async (id, recursive = false) => {
  const response = await apiClient.get(`/stotram-sub-category/${id}/children`, {
    params: recursive ? { recursive: true } : {},
  });
  return response.data;
};

// Update / Move Stotram SubCategory
export const updateStotramSubCategory = async (id, data) => {
  const payload = {
    subCategoryName: (data.subCategoryName || data.title)?.trim(),
    description: data.description || '',
    isActive: data.isActive !== undefined ? Boolean(data.isActive) : true,
  };
  if (data.parentSubCategoryId !== undefined) {
    payload.parentSubCategoryId = data.parentSubCategoryId || null;
  }
  if (data.textEditor !== undefined) payload.textEditor = data.textEditor;
  if (data.audioFile !== undefined) payload.audioFile = data.audioFile;
  if (data.pdf !== undefined) payload.pdf = data.pdf;
  if (data.isFavorite !== undefined) payload.isFavorite = Boolean(data.isFavorite);

  const response = await apiClient.put(`/stotram-sub-category/update/${id}`, payload);
  return response.data;
};

// Delete Stotram SubCategory (Safeguarded)
export const deleteStotramSubCategory = async (id) => {
  const response = await apiClient.delete(`/stotram-sub-category/delete/${id}`);
  return response.data;
};
