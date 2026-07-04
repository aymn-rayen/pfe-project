import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getPlansDeveloppement, recommendFormations, recommendAdHoc, createPlanDeveloppement, updatePlanDeveloppement, deletePlanDeveloppement } from '../api/plansApi';

export const useAdHocRecommendation = () => {
  return useMutation({
    mutationFn: (query) => recommendAdHoc(query),
  });
};

export const usePlansDeveloppement = () => {
  return useQuery({
    queryKey: ['plans'],
    queryFn: getPlansDeveloppement,
  });
};

export const usePlansByAgent = (matricule) => {
  return useQuery({
    queryKey: ['plans', matricule],
    queryFn: async () => {
      const all = await getPlansDeveloppement();
      return all.filter(p => p.matricule === matricule);
    },
    enabled: !!matricule
  });
};

export const useRecommendations = (matricule) => {
  return useQuery({
    queryKey: ['recommendations', matricule],
    queryFn: () => recommendFormations(matricule),
    enabled: !!matricule,
  });
};

export const useCreatePlan = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createPlanDeveloppement,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['plans'] });
    },
  });
};

export const useUpdatePlan = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updatePlanDeveloppement,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['plans'] });
    },
  });
};

export const useDeletePlan = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deletePlanDeveloppement,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['plans'] });
    },
  });
};
