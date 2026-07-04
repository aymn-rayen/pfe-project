import { useQuery } from '@tanstack/react-query';
import { getAgents, getAgentById, getAgentFormations, getAgentsStats } from '../api/agentsApi';

export const useAgents = (q = '') => {
  return useQuery({
    queryKey: ['agents', q],
    queryFn: () => getAgents(q),
    keepPreviousData: true,
  });
};

export const useAgent = (id) => {
  return useQuery({
    queryKey: ['agent', id],
    queryFn: () => getAgentById(id),
    enabled: !!id,
  });
};

export const useAgentFormations = (matricule) => {
  return useQuery({
    queryKey: ['agent-formations', matricule],
    queryFn: () => getAgentFormations(matricule),
    enabled: !!matricule,
  });
};

export const useAgentsStats = () => {
  return useQuery({
    queryKey: ['agents-stats'],
    queryFn: getAgentsStats,
  });
};
