import api, { clearAuthToken, setAuthToken } from './api.js';

export const registerUser = async ({ name, email, password }) => {
  const response = await api.post('/auth/register', { name, email, password });
  return response.data?.data?.user;
};

export const loginUser = async ({ email, password }) => {
  const response = await api.post('/auth/login', { email, password });
  const { user, token } = response.data?.data || {};
  setAuthToken(token);
  return user;
};

export const logoutUser = async () => {
  try {
    await api.post('/auth/logout');
  } finally {
    clearAuthToken();
  }
};

export const fetchCurrentUser = async () => {
  const response = await api.get('/auth/me');
  return response.data?.data?.user;
};
