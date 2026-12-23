import api from './api';

export const electionService = {
  async listElections() {
    const { data } = await api.get('/elections');
    return data;
  },

  async createElection(payload) {
    const { data } = await api.post('/elections', payload);
    return data;
  },

  async updateElection(electionId, payload) {
    const { data } = await api.put(`/elections/${electionId}`, payload);
    return data;
  },

  async deleteDraft(electionId) {
    const { data } = await api.delete(`/elections/${electionId}`);
    return data;
  },

  async transitionStatus(electionId, status) {
    const { data } = await api.post(`/elections/${electionId}/status`, { status });
    return data;
  },

  async reopenElection(electionId, endTime = '') {
    const { data } = await api.post(`/elections/${electionId}/reopen`, { end_time: endTime });
    return data;
  },

  async listPosts(electionId = '') {
    const { data } = await api.get('/posts', {
      params: electionId ? { election_id: electionId } : {},
    });
    return data;
  },

  async createPost(payload) {
    const { data } = await api.post('/posts', payload);
    return data;
  },

  async seedDefaultPosts(electionId) {
    const { data } = await api.post('/posts/seed', { election_id: electionId });
    return data;
  },

  async updatePost(postId, payload) {
    const { data } = await api.put(`/posts/${postId}`, payload);
    return data;
  },

  async togglePost(postId) {
    const { data } = await api.patch(`/posts/${postId}/toggle`);
    return data;
  },

  async deletePost(postId) {
    const { data } = await api.delete(`/posts/${postId}`);
    return data;
  },

  async listCandidates(params = {}) {
    const { data } = await api.get('/candidates', { params });
    return data;
  },

  async createCandidate(formData) {
    const { data } = await api.post('/candidates', formData);
    return data;
  },

  async updateCandidate(candidateId, formData) {
    const { data } = await api.put(`/candidates/${candidateId}`, formData);
    return data;
  },

  async toggleCandidate(candidateId) {
    const { data } = await api.patch(`/candidates/${candidateId}/toggle`);
    return data;
  },

  async deleteCandidate(candidateId) {
    const { data } = await api.delete(`/candidates/${candidateId}`);
    return data;
  },
};

export const votingService = {
  async getBallot(electionId) {
    const { data } = await api.get(`/voting/elections/${electionId}`);
    return data;
  },

  async submitVote(postId, candidateId) {
    const { data } = await api.post(`/voting/vote/${postId}`, { candidate_id: candidateId });
    return data;
  },
};

export const resultsService = {
  async getStudentResults(electionId) {
    const { data } = await api.get(`/results/student/${electionId}`);
    return data;
  },

  async getAdminResults(electionId) {
    const { data } = await api.get(`/results/admin/${electionId}`);
    return data;
  },

  async adjustVotes(electionId, payload) {
    const { data } = await api.post(`/results/admin/${electionId}/adjust`, payload);
    return data;
  },

  getAdminCsvUrl(electionId) {
    return `/api/results/admin/${electionId}/csv`;
  },

  getStudentCsvUrl(electionId) {
    return `/api/results/student/${electionId}/csv`;
  },
};
