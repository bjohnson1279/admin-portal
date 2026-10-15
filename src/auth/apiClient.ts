import axios from 'axios';
import { accessToken, setSession } from './session';
const api = axios.create();
api.interceptors.request.use(config => {
  const token = accessToken();
  if (token) config.headers.set('Authorization', `Bearer ${token}`);
  else config.headers.delete('Authorization');
  return config;
});
api.interceptors.response.use(response => response, error => {
  if (error.response?.status === 401) setSession();
  return Promise.reject(error);
});
export default api;
export async function apiFetch(input: RequestInfo | URL, init?: RequestInit) {
  const headers = new Headers(init?.headers);
  const token = accessToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  else headers.delete('Authorization');
  const response = await fetch(input, { ...init, headers });
  if (response.status === 401) setSession();
  return response;
}
