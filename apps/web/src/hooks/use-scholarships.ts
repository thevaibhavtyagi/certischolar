import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { scholarshipService } from '../services/scholarship.service';
import type {
  QueryScholarshipsInput,
  CreateScholarshipInput,
  UpdateScholarshipInput,
  HypotheticalEvaluationInput,
  ScholarshipItem,
} from '@certischolar/shared';

export const SCHOLARSHIP_QUERY_KEYS = {
  all: ['scholarships'] as const,
  list: (params?: QueryScholarshipsInput) => [...SCHOLARSHIP_QUERY_KEYS.all, 'list', params] as const,
  detail: (id: string) => [...SCHOLARSHIP_QUERY_KEYS.all, 'detail', id] as const,
};

export function useScholarships(params?: QueryScholarshipsInput) {
  return useQuery({
    queryKey: SCHOLARSHIP_QUERY_KEYS.list(params),
    queryFn: () => scholarshipService.listScholarships(params),
    staleTime: 30000,
  });
}

export function useScholarship(id: string, enabled = true) {
  return useQuery({
    queryKey: SCHOLARSHIP_QUERY_KEYS.detail(id),
    queryFn: () => scholarshipService.getScholarshipById(id),
    enabled: Boolean(id) && enabled,
    staleTime: 30000,
  });
}

export function useCreateScholarship() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateScholarshipInput) => scholarshipService.createScholarship(input),
    onSuccess: (data: ScholarshipItem) => {
      toast.success('Scholarship Created', {
        description: `"${data.name}" (${data.code}) has been published successfully.`,
      });
      queryClient.invalidateQueries({ queryKey: SCHOLARSHIP_QUERY_KEYS.all });
    },
    onError: (err: any) => {
      toast.error('Failed to Create Scholarship', {
        description: err?.message || 'Could not save scholarship definition.',
      });
    },
  });
}

export function useUpdateScholarship() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateScholarshipInput }) =>
      scholarshipService.updateScholarship(id, input),
    onSuccess: (data: ScholarshipItem) => {
      toast.success('Scholarship Updated', {
        description: `"${data.name}" (v${data.rulesVersion}) rules updated successfully.`,
      });
      queryClient.invalidateQueries({ queryKey: SCHOLARSHIP_QUERY_KEYS.all });
    },
    onError: (err: any) => {
      toast.error('Failed to Update Scholarship', {
        description: err?.message || 'Could not update scholarship rules.',
      });
    },
  });
}

export function useToggleScholarshipActive() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => scholarshipService.toggleActive(id),
    onSuccess: (data: ScholarshipItem) => {
      toast.success(
        data.isActive ? 'Scholarship Activated' : 'Scholarship Deactivated',
        {
          description: `"${data.name}" status updated to ${data.isActive ? 'Active' : 'Inactive'}.`,
        }
      );
      queryClient.invalidateQueries({ queryKey: SCHOLARSHIP_QUERY_KEYS.all });
    },
    onError: (err: any) => {
      toast.error('Failed to Change Status', {
        description: err?.message || 'Could not toggle scholarship active status.',
      });
    },
  });
}

export function useHypotheticalEvaluation(scholarshipId: string) {
  return useMutation({
    mutationFn: (input: HypotheticalEvaluationInput) =>
      scholarshipService.evaluateHypothetical(scholarshipId, input),
    onError: (err: any) => {
      toast.error('Simulation Failed', {
        description: err?.message || 'Could not evaluate hypothetical sandbox inputs.',
      });
    },
  });
}
