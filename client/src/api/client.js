import axios from 'axios';

export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/$/, '');
export const TOKEN_KEY = 'kinora_token';

const api = axios.create({ baseURL: `${API_URL}/api`, timeout: 60000 });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const url = err.config?.url || '';
    if (err.response?.status === 401 && localStorage.getItem(TOKEN_KEY) && !url.includes('/auth/login')) {
      localStorage.removeItem(TOKEN_KEY);
      window.dispatchEvent(new Event('kinora:logout'));
    }
    return Promise.reject(err);
  }
);

export const errMsg = (err) =>
  err?.response?.data?.message ||
  (err?.code === 'ECONNABORTED' ? 'The server is taking long to respond (it may be waking up). Try again.' : null) ||
  err?.message ||
  'Something went wrong';

export default api;
