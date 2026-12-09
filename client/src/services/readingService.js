import api from './api.js';

export const fetchReadings = async ({ page = 1, limit = 20 } = {}) => {
  const response = await api.get('/readings', { params: { page, limit } });
  return response.data?.data;
};

export const fetchReadingById = async (id) => {
  const response = await api.get(`/readings/${id}`);
  return response.data?.data?.reading;
};

export const createReading = async ({ date, timeSlot, value }) => {
  const response = await api.post('/readings', { date, timeSlot, value });
  return response.data?.data?.reading;
};

export const updateReading = async (id, payload) => {
  const response = await api.put(`/readings/${id}`, payload);
  return response.data?.data?.reading;
};

export const deleteReading = async (id) => {
  await api.delete(`/readings/${id}`);
};
