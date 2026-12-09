import api from './api.js';

export const fetchDailyReport = async (date) => {
  const response = await api.get('/reports/daily', {
    params: date ? { date } : undefined,
  });
  return response.data?.data?.report;
};

export const fetchMonthToDateReport = async (date) => {
  const response = await api.get('/reports/month-to-date', {
    params: date ? { date } : undefined,
  });
  return response.data?.data?.report;
};

export const fetchMonthlyReport = async (date) => {
  const response = await api.get('/reports/monthly', {
    params: date ? { date } : undefined,
  });
  return response.data?.data?.report;
};

export const fetchPatientReportByType = async (type, date) => {
  const response = await api.get(`/reports/${type}`, {
    params: date ? { date } : undefined,
  });
  return response.data?.data?.report;
};
