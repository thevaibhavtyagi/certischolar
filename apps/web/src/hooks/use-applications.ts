import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { applicationService } from '../services/application.service';
import type {
  QueryApplicationsInput,
  SubmitApplicationInput,
  ApplicationDecisionInput,
  ScholarshipApplicationItem,
} from '@certischolar/shared';

export const APPLICATION_QUERY_KEYS = {
  all: ['applications'] as const,
  list: (params?: QueryApplicationsInput) => [...APPLICATION_QUERY_KEYS.all, 'list', params] as const,
  detail: (id: string) => [...APPLICATION_QUERY_KEYS.all, 'detail', id] as const,
};

export function useApplications(params?: QueryApplicationsInput) {
  return useQuery({
    queryKey: APPLICATION_QUERY_KEYS.list(params),
    queryFn: () => applicationService.listApplications(params),
    staleTime: 15000,
  });
}

export function useApplication(id: string, enabled = true) {
  return useQuery({
    queryKey: APPLICATION_QUERY_KEYS.detail(id),
    queryFn: () => applicationService.getApplicationById(id),
    enabled: Boolean(id) && enabled,
    staleTime: 15000,
  });
}

export function useSubmitApplication() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: SubmitApplicationInput) => applicationService.submitApplication(input),
    onSuccess: (data: ScholarshipApplicationItem) => {
      toast.success('Application Submitted Successfully', {
        description: `Application #${data.applicationNumber} recorded. Initial status: ${data.status}.`,
      });
      queryClient.invalidateQueries({ queryKey: APPLICATION_QUERY_KEYS.all });
    },
    onError: (err: any) => {
      toast.error('Application Submission Failed', {
        description: err?.message || 'Could not submit scholarship application.',
      });
    },
  });
}

export function usePreCheckEligibility() {
  return useMutation({
    mutationFn: ({ scholarshipId, studentId }: { scholarshipId: string; studentId?: string }) =>
      applicationService.preCheckEligibility(scholarshipId, studentId),
    onError: (err: any) => {
      toast.error('Pre-check Evaluation Failed', {
        description: err?.message || 'Could not pre-evaluate student eligibility.',
      });
    },
  });
}

export function useReEvaluateApplication() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (applicationId: string) => applicationService.reEvaluateApplication(applicationId),
    onSuccess: (data: ScholarshipApplicationItem) => {
      toast.success('Application Re-evaluated', {
        description: `Status: ${data.status} based on authoritative M5/M6/M7 records.`,
      });
      queryClient.invalidateQueries({ queryKey: APPLICATION_QUERY_KEYS.all });
    },
    onError: (err: any) => {
      toast.error('Re-evaluation Failed', {
        description: err?.message || 'Could not re-evaluate application.',
      });
    },
  });
}

export function useDecideApplication() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: ApplicationDecisionInput }) =>
      applicationService.decideApplication(id, input),
    onSuccess: (data: ScholarshipApplicationItem) => {
      toast.success(
        data.status === 'AWARDED' ? 'Scholarship Awarded!' : 'Decision Recorded',
        {
          description: `Application #${data.applicationNumber} status set to ${data.status}.`,
        }
      );
      queryClient.invalidateQueries({ queryKey: APPLICATION_QUERY_KEYS.all });
    },
    onError: (err: any) => {
      toast.error('Decision Update Failed', {
        description: err?.message || 'Could not update application decision.',
      });
    },
  });
}
