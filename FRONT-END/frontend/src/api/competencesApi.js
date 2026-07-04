import api from './api';

export const getCompetencesCategories = async () => {
  const response = await api.get('/competences/categories/');
  return response.data;
};

export const getCompetences = async () => {
  const response = await api.get('/competences/');
  return response.data;
};

export const createCategory = async (data) => {
  const response = await api.post('/competences/categories/', data);
  return response.data;
};

export const createCompetence = async (data) => {
  const response = await api.post('/competences/', data);
  return response.data;
};

export const deleteCompetence = async (code) => {
  const response = await api.delete(`/competences/${code}`);
  return response.data;
};

export const deleteCategory = async (id) => {
  const response = await api.delete(`/competences/categories/${id}`);
  return response.data;
};
