import { useQuery, useMutation } from '@tanstack/react-query';
import * as predictionApi from '../api/predictionApi';

export const useModelInfo = () => {
  return useQuery({
    queryKey: ['modelInfo'],
    queryFn: predictionApi.getModelInfo,
    retry: 1,
    staleTime: 5 * 60 * 1000,
  });
};

export const usePredictAgent = (matricule) => {
  return useQuery({
    queryKey: ['predictAgent', matricule],
    queryFn: () => predictionApi.predictAgent(matricule),
    enabled: !!matricule,
    retry: 1,
  });
};
