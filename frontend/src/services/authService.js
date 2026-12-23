import api, { setCsrfToken } from './api';

export const authService = {
  async getPublicOverview() {
    const { data } = await api.get('/auth/public-overview');
    return data;
  },

  async me() {
    const { data } = await api.get('/auth/me');
    if (data.csrf_token) setCsrfToken(data.csrf_token);
    return data;
  },

  async login(roll_no, password) {
    const { data } = await api.post('/auth/login', { roll_no, password });
    if (data.csrf_token) setCsrfToken(data.csrf_token);
    return data;
  },

  async logout() {
    const { data } = await api.post('/auth/logout');
    if (data.csrf_token) setCsrfToken(data.csrf_token);
    return data;
  },

  async changePassword(payload) {
    const { data } = await api.post('/auth/change-password', payload);
    return data;
  },
};
