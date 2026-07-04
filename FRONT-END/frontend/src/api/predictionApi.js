import api from './api';

export const getModelInfo = async () => {
  const response = await api.get('/prediction/model-info');
  return response.data;
};

export const predictAgent = async (matricule) => {
  const response = await api.get(`/prediction/agent/${matricule}`);
  return response.data;
};

export const predictBatch = async (agents) => {
  const response = await api.post('/prediction/batch', { agents });
  return response.data;
};
