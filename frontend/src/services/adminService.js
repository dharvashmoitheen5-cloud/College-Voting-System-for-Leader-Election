import api from './api';

export const studentService = {
  async getDashboard() {
    const { data } = await api.get('/students/dashboard');
    return data;
  },

  async getProfile() {
    const { data } = await api.get('/students/profile');
    return data;
  },

  async listStudents(params = {}) {
    const { data } = await api.get('/students', { params });
    return data;
  },

  async createStudent(payload) {
    const { data } = await api.post('/students', payload);
    return data;
  },

  async updateStudent(studentId, payload) {
    const { data } = await api.put(`/students/${studentId}`, payload);
    return data;
  },

  async toggleStudent(studentId) {
    const { data } = await api.patch(`/students/${studentId}/toggle`);
    return data;
  },

  async uploadCsv(file) {
    const formData = new FormData();
    formData.append('csv_file', file);
    const { data } = await api.post('/students/upload-csv', formData);
    return data;
  },
};

export const adminService = {
  async getDashboard() {
    const { data } = await api.get('/admins/dashboard');
    return data;
  },

  async listAdmins() {
    const { data } = await api.get('/admins');
    return data;
  },

  async createAdmin(payload) {
    const { data } = await api.post('/admins', payload);
    return data;
  },

  async toggleAdmin(adminId) {
    const { data } = await api.patch(`/admins/${adminId}/toggle`);
    return data;
  },

  async listAuditLogs(params = {}) {
    const { data } = await api.get('/audit', { params });
    return data;
  },
};
