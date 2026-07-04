import api from './api';

export const getAgents = async (q = '') => {
  const response = await api.get('/agents/', { params: { q } });
  return response.data;
};

export const getAgentById = async (id) => {
  const response = await api.get(`/agents/${id}`);
  return response.data;
};

export const getAgentFormations = async (matricule) => {
  const response = await api.get(`/agents/${matricule}/formations`);
  return response.data;
};

export const getAgentsStats = async () => {
  const response = await api.get('/agents/stats/global');
  return response.data;
};
