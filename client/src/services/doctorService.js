import api from './api.js';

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
