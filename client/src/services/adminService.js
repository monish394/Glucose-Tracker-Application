import api from './api.js';

export const fetchAdminUsers = async () => {
  const response = await api.get('/admin/users');
  return response.data?.data?.users ?? [];
};

export const createDoctorAccount = async ({ name, email, password }) => {
  const response = await api.post('/admin/users', { name, email, password });
  return response.data?.data?.user;
};

export const fetchDoctorAssignments = async () => {
  const response = await api.get('/admin/doctor-assignments');
  return response.data?.data?.assignments ?? [];
};

export const createDoctorAssignment = async ({ doctorId, patientId }) => {
  const response = await api.post('/admin/doctor-assignments', { doctorId, patientId });
  return response.data?.data?.assignment;
};

export const deleteDoctorAssignment = async (id) => {
  await api.delete(`/admin/doctor-assignments/${id}`);
};
