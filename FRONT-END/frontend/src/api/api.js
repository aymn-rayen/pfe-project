import axios from 'axios';

// Instance Axios pointant vers le backend FastAPI
const api = axios.create({
  baseURL: 'http://127.0.0.1:8000',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor pour logger les requêtes ou gérer les erreurs globales (Optionnel)
api.interceptors.response.use(
  (response) => response,
  (error) => {
    console.error("Erreur API :", error.response || error.message);
    return Promise.reject(error);
  }
);

export default api;
