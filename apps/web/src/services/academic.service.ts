import { apiClient } from '../lib/api.js';
import type {
  AcademicCalculationResult,
  CrossDocumentAcademicSummary,
  RecalculateAcademicInput,
} from '@certischolar/shared';

export const academicService = {
  /**
   * Retrieves academic calculation breakdown and consistency checks for a document
   */
  async getAcademicCalculation(documentId: string): Promise<AcademicCalculationResult> {
    const res = await apiClient.get<any>(`/academic/calculations/${documentId}`);
    const data = res?.data ?? res;
    if (!data || typeof data !== 'object') {
      throw new Error(res?.error?.message || 'Failed to retrieve academic calculation');
    }
    return data as AcademicCalculationResult;
  },

  /**
   * Re-evaluates mathematical rules and consistency checks on-demand
   */
  async recalculateAcademic(
    documentId: string,
    options?: RecalculateAcademicInput
  ): Promise<AcademicCalculationResult> {
    const res = await apiClient.post<any>(
      `/academic/calculations/${documentId}/recalculate`,
      options
    );
    const data = res?.data ?? res;
    if (!data || typeof data !== 'object') {
      throw new Error(res?.error?.message || 'Failed to recalculate academic data');
    }
    return data as AcademicCalculationResult;
  },

  /**
   * Retrieves cross-document progression and multi-semester academic summary for a student
   */
  async getStudentAcademicSummary(studentId: string): Promise<CrossDocumentAcademicSummary> {
    const res = await apiClient.get<any>(`/academic/student/${studentId}/summary`);
    const data = res?.data ?? res;
    if (!data || typeof data !== 'object') {
      throw new Error(res?.error?.message || 'Failed to retrieve student academic summary');
    }
    return data as CrossDocumentAcademicSummary;
  },
};
