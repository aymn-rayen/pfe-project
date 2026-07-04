import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getJobRequirements, addCompetenceToPoste, removeJobRequirement } from '../api/postesApi';
import { getCompetences } from '../api/competencesApi';

export const useJobRequirements = (codeemplois) => {
  const queryClient = useQueryClient();

  const requirementsQuery = useQuery({
    queryKey: ['jobRequirements', codeemplois],
    queryFn: () => getJobRequirements(codeemplois),
    enabled: !!codeemplois,
  });

  const competencesQuery = useQuery({
    queryKey: ['competences'],
    queryFn: getCompetences,
  });

  const addMutation = useMutation({
    mutationFn: (data) => addCompetenceToPoste(codeemplois, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['jobRequirements', codeemplois] });
      queryClient.invalidateQueries({ queryKey: ['postesGpec'] }); // Invalidate job list for counts
    },
  });

  const removeMutation = useMutation({
    mutationFn: (reqId) => removeJobRequirement(codeemplois, reqId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['jobRequirements', codeemplois] });
      queryClient.invalidateQueries({ queryKey: ['postesGpec'] });
    },
  });

  return {
    requirements: requirementsQuery.data || [],
    isLoadingReqs: requirementsQuery.isLoading,
    competences: competencesQuery.data || [],
    isLoadingComps: competencesQuery.isLoading,
    addRequirement: addMutation.mutateAsync,
    isAdding: addMutation.isPending,
    removeRequirement: removeMutation.mutateAsync,
    isRemoving: removeMutation.isPending,
  };
};
