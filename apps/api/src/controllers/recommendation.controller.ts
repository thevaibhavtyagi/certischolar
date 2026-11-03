import type { Request, Response, NextFunction } from 'express';
import { StatusCodes } from 'http-status-codes';
import { recommendationService } from '../services/recommendation.service.js';
import { AppError } from '../utils/app-error.js';

export async function getRecommendations(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const studentId = req.user?.id;
    if (!studentId) {
      throw AppError.unauthorized('Authentication required');
    }

    const { batch, filteredRecommendations } = await recommendationService.getRecommendationsForStudent(
      studentId,
      req.query as any
    );

    res.status(StatusCodes.OK).json({
      success: true,
      data: {
        batch: {
          id: batch.id,
          studentId: batch.studentId,
          generatedAt: batch.generatedAt,
          lastRefreshedAt: batch.lastRefreshedAt,
          triggerEvent: batch.triggerEvent,
          profileSnapshot: batch.profileSnapshot,
          totalEvaluated: batch.totalEvaluated,
          totalEligible: batch.totalEligible,
        },
        recommendations: filteredRecommendations,
        total: filteredRecommendations.length,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function refreshRecommendations(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const studentId = req.user?.id;
    if (!studentId) {
      throw AppError.unauthorized('Authentication required');
    }

    const batch = await recommendationService.refreshRecommendations(
      studentId,
      'ON_DEMAND'
    );

    res.status(StatusCodes.OK).json({
      success: true,
      data: {
        message: 'Recommendations refreshed successfully',
        batch,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function compareRecommendations(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const studentId = req.user?.id;
    if (!studentId) {
      throw AppError.unauthorized('Authentication required');
    }

    const idsParam = String(req.query.ids || '');
    const ids = idsParam
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean);

    if (ids.length < 2 || ids.length > 4) {
      throw AppError.badRequest('Must provide between 2 and 4 scholarship IDs to compare');
    }

    const matrix = await recommendationService.compareScholarships(studentId, ids);

    res.status(StatusCodes.OK).json({
      success: true,
      data: matrix,
    });
  } catch (error) {
    next(error);
  }
}

export async function getSingleExplainability(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const studentId = req.user?.id;
    if (!studentId) {
      throw AppError.unauthorized('Authentication required');
    }

    const scholarshipId = String(req.params.scholarshipId || '');
    if (!scholarshipId) {
      throw AppError.badRequest('Scholarship ID is required');
    }
    const recommendation = await recommendationService.getScholarshipExplainability(
      studentId,
      scholarshipId
    );

    if (!recommendation) {
      throw AppError.notFound(`Recommendation not found for scholarship: ${scholarshipId}`);
    }

    res.status(StatusCodes.OK).json({
      success: true,
      data: recommendation,
    });
  } catch (error) {
    next(error);
  }
}

export async function getStudentRecommendationsForOfficer(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const studentId = String(req.params.studentId || '');
    if (!studentId) {
      throw AppError.badRequest('Student ID is required');
    }
    const { batch, filteredRecommendations } = await recommendationService.getRecommendationsForStudent(
      studentId,
      req.query as any
    );

    res.status(StatusCodes.OK).json({
      success: true,
      data: {
        batch: {
          id: batch.id,
          studentId: batch.studentId,
          generatedAt: batch.generatedAt,
          lastRefreshedAt: batch.lastRefreshedAt,
          triggerEvent: batch.triggerEvent,
          profileSnapshot: batch.profileSnapshot,
          totalEvaluated: batch.totalEvaluated,
          totalEligible: batch.totalEligible,
        },
        recommendations: filteredRecommendations,
        total: filteredRecommendations.length,
      },
    });
  } catch (error) {
    next(error);
  }
}
