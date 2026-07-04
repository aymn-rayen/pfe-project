import api from './api';

export const getEvaluations = async (skip = 0, limit = 20) => {
  const response = await api.get('/evaluations/', { params: { skip, limit } });
  return response.data;
};

export const createEvaluation = async (data) => {
  const response = await api.post('/evaluations/', data);
  return response.data;
};

export const calculateGaps = async (evalId) => {
  const response = await api.post(`/evaluations/${evalId}/calculer-ecarts`);
  return response.data;
};

export const getGaps = async (evalId) => {
  const response = await api.get(`/evaluations/${evalId}/ecarts`);
  return response.data;
};

// Peut-être utile pour récupérer l'historique plus tard
export const getEvaluationsByAgent = async (agentId) => {
  const response = await api.get(`/evaluations/agent/${agentId}`);
  return response.data;
};

export const updateEvaluation = async ({ id, data }) => {
  const response = await api.put(`/evaluations/${id}`, data);
  return response.data;
};

export const deleteEvaluation = async (id) => {
  const response = await api.delete(`/evaluations/${id}`);
  return response.data;
};
