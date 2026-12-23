import axios from 'axios';

let csrfToken = '';

export function setCsrfToken(token) {
  if (token) {
    csrfToken = token;
  }
}

export function getCsrfToken() {
  return csrfToken;
}

const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
  headers: {
    Accept: 'application/json',
  },
});

export async function ensureCsrfToken() {
  if (csrfToken) return csrfToken;
  const { data } = await api.get('/auth/csrf-token');
  csrfToken = data.csrf_token || '';
  return csrfToken;
}

api.interceptors.request.use(async (config) => {
  const method = (config.method || 'get').toLowerCase();
  if (['post', 'put', 'patch', 'delete'].includes(method)) {
    if (!csrfToken && !config.url?.includes('/auth/csrf-token')) {
      try {
        await ensureCsrfToken();
      } catch {
        // Proceed; server will respond if token missing
      }
    }
    if (csrfToken) {
      config.headers['X-CSRFToken'] = csrfToken;
    }
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (
      error.response?.status === 400 &&
      error.response?.data?.code === 'CSRF_ERROR' &&
      !originalRequest?._csrfRetried
    ) {
      originalRequest._csrfRetried = true;
      const { data } = await api.get('/auth/csrf-token');
      csrfToken = data.csrf_token || '';
      originalRequest.headers['X-CSRFToken'] = csrfToken;
      return api(originalRequest);
    }
    return Promise.reject(error);
  }
);

export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  return error?.response?.data?.error || error?.message || fallback;
}

export default api;
