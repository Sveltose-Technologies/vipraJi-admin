import { apiClient } from './apiClient';

export const getAllHavanContent = async (params = {}) => {
  const response = await apiClient.get('/havan/content', { params });
  return response.data;
};

export const getHavanContentById = async (id) => {
  const response = await apiClient.get(`/havan/content/${id}`);
  return response.data;
};

export const createHavanContent = async (data) => {
  const response = await apiClient.post('/havan/content', data);
  return response.data;
};

export const updateHavanContent = async (id, data) => {
  const response = await apiClient.put(`/havan/content/${id}`, data);
  return response.data;
};

export const updateHavanContentStatus = async (id, isActive) => {
  const response = await apiClient.patch(`/havan/content/${id}/status`, { isActive });
  return response.data;
};

export const deleteHavanContent = async (id) => {
  const response = await apiClient.delete(`/havan/content/${id}`);
  return response.data;
};
