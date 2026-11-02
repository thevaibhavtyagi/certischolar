import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { academicService } from '../services/academic.service.js';
import type {
  AcademicCalculationResult,
  CrossDocumentAcademicSummary,
  RecalculateAcademicInput,
} from '@certischolar/shared';

export const ACADEMIC_QUERY_KEYS = {
  all: ['academic'] as const,
  calculation: (documentId: string) => [...ACADEMIC_QUERY_KEYS.all, 'calculation', documentId] as const,
  studentSummary: (studentId: string) => [...ACADEMIC_QUERY_KEYS.all, 'student-summary', studentId] as const,
};

export function useAcademicCalculation(documentId: string, enabled = true) {
  return useQuery<AcademicCalculationResult>({
    queryKey: ACADEMIC_QUERY_KEYS.calculation(documentId),
    queryFn: () => academicService.getAcademicCalculation(documentId),
    enabled: Boolean(documentId) && enabled,
    staleTime: 30000,
  });
}

export function useRecalculateAcademic() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      documentId,
      options,
    }: {
      documentId: string;
      options?: RecalculateAcademicInput;
    }) => academicService.recalculateAcademic(documentId, options),
    onSuccess: (data, variables) => {
      toast.success('Academic Re-calculation Completed', {
        description: `Percentage: ${data.calculatedValues.calculatedPercentage ?? 'N/A'}% | Status: ${data.overallStatus}`,
      });
      queryClient.invalidateQueries({
        queryKey: ACADEMIC_QUERY_KEYS.calculation(variables.documentId),
      });
      queryClient.invalidateQueries({
        queryKey: ['documents'],
      });
    },
    onError: (err: any) => {
      toast.error('Re-calculation Failed', {
        description: err?.message || 'Unable to re-evaluate academic calculations.',
      });
    },
  });
}

export function useStudentAcademicSummary(studentId: string, enabled = true) {
  return useQuery<CrossDocumentAcademicSummary>({
    queryKey: ACADEMIC_QUERY_KEYS.studentSummary(studentId),
    queryFn: () => academicService.getStudentAcademicSummary(studentId),
    enabled: Boolean(studentId) && enabled,
    staleTime: 60000,
  });
}
