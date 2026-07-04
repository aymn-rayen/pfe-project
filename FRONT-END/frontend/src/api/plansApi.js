import api from './api';

export const getPlansDeveloppement = async () => {
  const response = await api.get('/plans/');
  return response.data;
};

export const recommendFormations = async (matricule) => {
  const response = await api.get(`/plans/recommend/${matricule}`);
  return response.data;
};

export const recommendAdHoc = async (query) => {
  const response = await api.get(`/plans/recommend_adhoc`, { params: { query } });
  return response.data;
};

export const createPlanDeveloppement = async (data) => {
  const response = await api.post('/plans/', data);
  return response.data;
};

export const updatePlanDeveloppement = async ({ id, data }) => {
  const response = await api.put(`/plans/${id}`, data);
  return response.data;
};

export const deletePlanDeveloppement = async (id) => {
  const response = await api.delete(`/plans/${id}`);
  return response.data;
};
