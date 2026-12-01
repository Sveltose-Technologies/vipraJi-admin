import { apiClient } from './apiClient';

/**
 * Aarti Sub Category API Service
 * Supports 4-level nesting:
 * Level 1 (Root): parentSubCategoryId is null/omitted
 * Level 2, 3, 4: parentSubCategoryId is required
 */

// Create SubCategory (Level 1 Root or Level 2-4 Nested)
export const createAartiSubCategory = async (data) => {
  const payload = {
    categoryId: data.categoryId,
    subCategoryName: data.subCategoryName?.trim(),
    description: data.description || '',
    isActive: data.isActive !== undefined ? Boolean(data.isActive) : true,
  };
  if (data.parentSubCategoryId) {
    payload.parentSubCategoryId = data.parentSubCategoryId;
  }
  const response = await apiClient.post('/aarti-sub-category/create', payload);
  return response.data;
};

// Get All Aarti SubCategories (Returns full nested tree hierarchy with all levels)
export const getAllAartiSubCategories = async (params = {}) => {
  const queryParams = { tree: true, ...params };
  const response = await apiClient.get('/aarti-sub-category/get-all', { params: queryParams });
  return response.data;
};

// Get Complete Aarti Hierarchy Tree for a Category (Dedicated endpoint with fallback to query option)
export const getAartiSubCategoryTree = async (categoryId) => {
  try {
    const params = categoryId && categoryId !== 'all' ? { categoryId } : {};
    const response = await apiClient.get('/aarti-sub-category/tree', {
      params,
    });
    return response.data;
  } catch {
    // Fallback to get-all?categoryId=:categoryId&tree=true
    const fallbackParams = { tree: true };
    if (categoryId && categoryId !== 'all') {
      fallbackParams.categoryId = categoryId;
    }
    const fallbackRes = await apiClient.get('/aarti-sub-category/get-all', {
      params: fallbackParams,
    });
    return fallbackRes.data;
  }
};

// Get Aarti SubCategory By ID
export const getAartiSubCategoryById = async (id) => {
  const response = await apiClient.get(`/aarti-sub-category/get-by-id/${id}`);
  return response.data;
};

// Get Immediate Aarti Children
export const getAartiSubCategoryChildren = async (id, recursive = false) => {
  const response = await apiClient.get(`/aarti-sub-category/${id}/children`, {
    params: recursive ? { recursive: true } : {},
  });
  return response.data;
};

// Update / Move Aarti SubCategory
export const updateAartiSubCategory = async (id, data) => {
  const payload = {
    subCategoryName: data.subCategoryName?.trim(),
    description: data.description || '',
    isActive: data.isActive !== undefined ? Boolean(data.isActive) : true,
  };
  if (data.parentSubCategoryId !== undefined) {
    payload.parentSubCategoryId = data.parentSubCategoryId || null;
  }
  const response = await apiClient.put(`/aarti-sub-category/update/${id}`, payload);
  return response.data;
};

// Delete Aarti SubCategory (Safeguarded)
export const deleteAartiSubCategory = async (id) => {
  const response = await apiClient.delete(`/aarti-sub-category/delete/${id}`);
  return response.data;
};
