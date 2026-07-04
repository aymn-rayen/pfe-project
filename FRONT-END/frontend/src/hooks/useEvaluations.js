import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createEvaluation, calculateGaps, getGaps, getEvaluations, getEvaluationsByAgent, updateEvaluation, deleteEvaluation } from '../api/evaluationsApi';

export const useEvaluations = (skip = 0, limit = 20) => {
  return useQuery({
    queryKey: ['evaluations', skip, limit],
    queryFn: () => getEvaluations(skip, limit),
  });
};

export const useEvaluationsByAgent = (matricule) => {
  return useQuery({
    queryKey: ['evaluations-agent', matricule],
    queryFn: () => getEvaluationsByAgent(matricule),
    enabled: !!matricule,
  });
};


export const useCreateEvaluation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createEvaluation,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['evaluations'] });
    },
  });
};

export const useCalculateGaps = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: calculateGaps,
    onSuccess: (data, evalId) => {
      queryClient.invalidateQueries({ queryKey: ['evaluations'] });
      queryClient.invalidateQueries({ queryKey: ['evaluations-agent'] });
      queryClient.invalidateQueries({ queryKey: ['gaps', evalId] });
    },
  });
};

export const useGaps = (evalId) => {
  return useQuery({
    queryKey: ['gaps', evalId],
    queryFn: () => getGaps(evalId),
    enabled: !!evalId,
  });
};

export const useUpdateEvaluation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateEvaluation,
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['evaluations'] });
    },
  });
};

export const useDeleteEvaluation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteEvaluation,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['evaluations'] });
    },
  });
};
