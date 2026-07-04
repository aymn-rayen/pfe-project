import api from './api';

export const getEmplois = async (search = '', skip = 0, limit = 20) => {
  const response = await api.get('/postes/', { params: { q: search, skip, limit } });
  return response.data;
};

export const getPostesGpec = async (search = '', skip = 0, limit = 20) => {
  const response = await api.get('/postes/', { params: { q: search, skip, limit } });
  return response.data;
};

export const getPostesVacants = async () => {
  const response = await api.get('/postes/vacants/');
  return response.data;
};

export const createPosteGpec = async (data) => {
  const response = await api.post('/postes/vacants/', data);
  return response.data;
};

export const publishPosteVacant = async (data) => {
  const response = await api.post('/postes/vacants/', data);
  return response.data;
};

export const updatePosteStatut = async (id, data) => {
  const response = await api.patch(`/postes/vacants/${id}/statut`, data);
  return response.data;
};

export const addCompetenceToPoste = async (codeemplois, data) => {
  const response = await api.post(`/postes/${codeemplois}/competences`, data);
  return response.data;
};

export const getJobRequirements = async (codeemplois) => {
  const response = await api.get(`/postes/${codeemplois}/competences`);
  return response.data;
};

export const saveBulkJobRequirements = async (codeemplois, skills) => {
  const response = await api.post(`/postes/${codeemplois}/competences/bulk`, { skills });
  return response.data;
};

export const removeJobRequirement = async (codeemplois, reqId) => {
  const response = await api.delete(`/postes/${codeemplois}/competences/${reqId}`);
  return response.data;
};

// --- Conditions de Poste ---
export const getConditionsPoste = async (skip = 0, limit = 20) => {
  const response = await api.get('/postes/conditions/', { params: { skip, limit } });
  return response.data;
};

export const createConditionPoste = async (data) => {
  const response = await api.post('/postes/conditions/', data);
  return response.data;
};

export const updateConditionPoste = async (id, data) => {
  const response = await api.put(`/postes/conditions/${id}`, data);
  return response.data;
};

export const deleteConditionPoste = async (id) => {
  const response = await api.delete(`/postes/conditions/${id}`);
  return response.data;
};

// --- Diplômes ---
export const getDiplomesGpec = async () => {
  const response = await api.get('/postes/diplomes/all');
  return response.data;
};

// --- Sanctions de Référence ---
export const getRefSanctions = async () => {
  const response = await api.get('/postes/sanctions/ref');
  return response.data;
};


