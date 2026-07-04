import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getCompetencesCategories, getCompetences, createCategory, createCompetence, deleteCompetence, deleteCategory } from '../api/competencesApi';

export const useCompetencesCategories = () => {
  return useQuery({
    queryKey: ['categories'],
    queryFn: getCompetencesCategories,
  });
};

export const useCompetences = () => {
  return useQuery({
    queryKey: ['competences'],
    queryFn: getCompetences,
  });
};

export const useCreateCategory = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createCategory,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
    },
  });
};

export const useCreateCompetence = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createCompetence,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['competences'] });
    },
  });
};

export const useDeleteCompetence = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteCompetence,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['competences'] });
    },
  });
};

export const useDeleteCategory = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteCategory,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      queryClient.invalidateQueries({ queryKey: ['competences'] });
    },
  });
};
