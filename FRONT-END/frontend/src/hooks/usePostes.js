import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { 
  getPostesGpec, getPostesVacants, getEmplois, createPosteGpec, 
  publishPosteVacant, addCompetenceToPoste, updatePosteStatut, 
  saveBulkJobRequirements, getJobRequirements,
  getConditionsPoste, createConditionPoste, updateConditionPoste, 
  deleteConditionPoste, getDiplomesGpec, getRefSanctions 
} from '../api/postesApi';

export const useEmplois = (search = '', skip = 0, limit = 20) => {
  return useQuery({
    queryKey: ['emplois', search, skip, limit],
    queryFn: () => getEmplois(search, skip, limit),
  });
};


export const usePostesGpec = (search = '', skip = 0, limit = 20) => {
  return useQuery({
    queryKey: ['postesGpec', search, skip, limit],
    queryFn: () => getPostesGpec(search, skip, limit),
  });
};

export const usePostesVacants = () => {
  return useQuery({
    queryKey: ['postesVacants'],
    queryFn: getPostesVacants,
  });
};

export const useCreatePosteGpec = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createPosteGpec,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['postesGpec'] });
    },
  });
};

export const usePublishPosteVacant = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: publishPosteVacant,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['postesVacants'] });
    },
  });
};

export const useAddCompetenceToPoste = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ codeemplois, data }) => addCompetenceToPoste(codeemplois, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['postesGpec'] });
    },
  });
};

export const useUpdatePosteStatut = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }) => updatePosteStatut(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['postesVacants'] });
    },
  });
};

export const useSaveBulkJobRequirements = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ codeemplois, skills }) => saveBulkJobRequirements(codeemplois, skills),
    onSuccess: (_, { codeemplois }) => {
      queryClient.invalidateQueries({ queryKey: ['jobRequirements', codeemplois] });
      queryClient.invalidateQueries({ queryKey: ['postesGpec'] });
    },
  });
};

export const useJobRequirements = (codeemplois) => {
  return useQuery({
    queryKey: ['jobRequirements', codeemplois],
    queryFn: () => getJobRequirements(codeemplois),
    enabled: !!codeemplois,
  });
};

// --- Conditions de Poste Hooks ---

export const useRefSanctions = () => {
  return useQuery({
    queryKey: ['refSanctions'],
    queryFn: getRefSanctions,
  });
};

export const useDiplomes = () => {
  return useQuery({
    queryKey: ['diplomesGpec'],
    queryFn: getDiplomesGpec,
  });
};

export const useConditionsPoste = (skip = 0, limit = 20) => {
  return useQuery({
    queryKey: ['conditionsPoste', skip, limit],
    queryFn: () => getConditionsPoste(skip, limit),
  });
};

export const useCreateConditionPoste = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createConditionPoste,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['conditionsPoste'] });
    },
  });
};

export const useUpdateConditionPoste = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }) => updateConditionPoste(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['conditionsPoste'] });
    },
  });
};

export const useDeleteConditionPoste = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteConditionPoste,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['conditionsPoste'] });
    },
  });
};



