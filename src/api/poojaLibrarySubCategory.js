import { apiClient } from './apiClient';

/**
 * Pooja Library Sub Category API Service
 * Supports 4-level nesting:
 * Level 1 (Root): parentSubCategoryId is null/omitted
 * Level 2, 3, 4: parentSubCategoryId is required
 */

// Create SubCategory (Level 1 Root or Level 2-4 Nested)
export const createPoojaSubCategory = async (data) => {
  const payload = {
    categoryId: data.categoryId,
    subCategoryName: data.subCategoryName?.trim(),
    description: data.description || '',
    isActive: data.isActive !== undefined ? Boolean(data.isActive) : true,
  };
  if (data.parentSubCategoryId) {
    payload.parentSubCategoryId = data.parentSubCategoryId;
  }
  const response = await apiClient.post('/pooja-library-sub-category/create', payload);
  return response.data;
};

// Get All SubCategories (Returns full nested tree hierarchy with all levels)
export const getAllPoojaSubCategories = async (params = {}) => {
  const queryParams = { tree: true, ...params };
  const response = await apiClient.get('/pooja-library-sub-category/get-all', { params: queryParams });
  return response.data;
};

// Get Complete Hierarchy Tree for a Category (Dedicated endpoint with fallback to query option)
export const getPoojaSubCategoryTree = async (categoryId) => {
  try {
    const params = categoryId && categoryId !== 'all' ? { categoryId } : {};
    const response = await apiClient.get('/pooja-library-sub-category/tree', {
      params,
    });
    return response.data;
  } catch {
    // Fallback to get-all?categoryId=:categoryId&tree=true
    const fallbackParams = { tree: true };
    if (categoryId && categoryId !== 'all') {
      fallbackParams.categoryId = categoryId;
    }
    const fallbackRes = await apiClient.get('/pooja-library-sub-category/get-all', {
      params: fallbackParams,
    });
    return fallbackRes.data;
  }
};

// Get SubCategory By ID
export const getPoojaSubCategoryById = async (id) => {
  const response = await apiClient.get(`/pooja-library-sub-category/get-by-id/${id}`);
  return response.data;
};

// Get Immediate Children of a SubCategory
export const getPoojaSubCategoryChildren = async (id, recursive = false) => {
  const response = await apiClient.get(`/pooja-library-sub-category/${id}/children`, {
    params: recursive ? { recursive: true } : {},
  });
  return response.data;
};

// Update / Move SubCategory
export const updatePoojaSubCategory = async (id, data) => {
  const payload = {
    subCategoryName: data.subCategoryName?.trim(),
    description: data.description || '',
    isActive: data.isActive !== undefined ? Boolean(data.isActive) : true,
  };
  // Explicitly handle parentSubCategoryId: null or empty string to move to Root (Level 1)
  if (data.parentSubCategoryId !== undefined) {
    payload.parentSubCategoryId = data.parentSubCategoryId || null;
  }
  const response = await apiClient.put(`/pooja-library-sub-category/update/${id}`, payload);
  return response.data;
};

// Delete SubCategory (Safeguarded)
export const deletePoojaSubCategory = async (id) => {
  const response = await apiClient.delete(`/pooja-library-sub-category/delete/${id}`);
  return response.data;
};
