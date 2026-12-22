import axios from "axios";

export const isAxiosError = axios.isAxiosError;

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  withCredentials: true,
  withXSRFToken: true,
  headers: {
    'Accept': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  },
});

export const api_url = import.meta.env.VITE_API_URL;

api.defaults.xsrfCookieName = 'XSRF-TOKEN';
api.defaults.xsrfHeaderName = 'X-XSRF-TOKEN';

export const getUser = async () => {
  const res = await api.get('/user');
  return res.data.user;
};

let csrf = '';

api.interceptors.response.use((res) => {
  csrf = res.headers['x-csrf-token'] ?? csrf;
  return res;
});

api.interceptors.request.use((config) => {
  if (csrf) config.headers['X-CSRF-TOKEN'] = csrf;
  return config;
});