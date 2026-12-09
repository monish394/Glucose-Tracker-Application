import api from './api.js';
import { sortReadingsChronologically } from '../utils/glucose.js';

export const fetchAssignedPatients = async () => {
  const response = await api.get('/doctor/patients');
  return response.data?.data?.patients ?? [];
};

export const fetchAssignedPatientById = async (patientId) => {
  const response = await api.get(`/doctor/patients/${patientId}`);
  return response.data?.data?.patient;
};

export const fetchAssignedPatientReadings = async (patientId, { page = 1, limit = 20 } = {}) => {
  const response = await api.get(`/doctor/patients/${patientId}/readings`, {
    params: { page, limit },
  });
  return response.data?.data;
};

export const fetchAssignedPatientReadingsForDateRange = async (
  patientId,
  startDate,
  endDate
) => {
  const collected = [];
  let page = 1;
  let totalPages = 1;

  while (page <= totalPages) {
    const data = await fetchAssignedPatientReadings(patientId, { page, limit: 100 });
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

export const fetchAssignedPatientReport = async (patientId, type, date) => {
  const response = await api.get(`/doctor/patients/${patientId}/reports/${type}`, {
    params: date ? { date } : undefined,
  });
  return response.data?.data;
};
