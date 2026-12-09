import api from './api.js';
import { sortReadingsChronologically } from '../utils/glucose.js';

export const fetchReadings = async ({ page = 1, limit = 20 } = {}) => {
  const response = await api.get('/readings', { params: { page, limit } });
  return response.data?.data;
};

export const fetchReadingsForDateRange = async (startDate, endDate) => {
  const collected = [];
  let page = 1;
  let totalPages = 1;

  while (page <= totalPages) {
    const data = await fetchReadings({ page, limit: 100 });
    const batch = data?.readings ?? [];
    totalPages = data?.totalPages ?? 1;

    for (const item of batch) {
      const itemDate = String(item.date).slice(0, 10);
      if (itemDate >= startDate && itemDate <= endDate) {
        collected.push(item);
      }
    }

    const oldestInBatch = batch.length
      ? String(batch[batch.length - 1].date).slice(0, 10)
      : null;
    if (!oldestInBatch || oldestInBatch < startDate) {
      break;
    }

    page += 1;
  }

  return sortReadingsChronologically(collected);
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
