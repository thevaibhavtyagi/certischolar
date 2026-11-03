import { Types } from 'mongoose';
import {
  type ReportingOverviewMetrics,
  type ApplicationFunnelMetrics,
  type DocumentProcessingMetrics,
  type VerificationMetrics,
  type OfficerWorkloadMetrics,
  type ScholarshipCapacityMetrics,
  UserRole,
} from '@certischolar/shared';
import { User } from '../models/user.model.js';
import { DocumentModel } from '../models/document.model.js';
import { ScholarshipModel } from '../models/scholarship.model.js';
import { ScholarshipApplicationModel } from '../models/scholarship-application.model.js';
import { VerificationResultModel } from '../models/verification-result.model.js';
import { ReviewRecordModel } from '../models/review-record.model.js';

export class ReportingService {
  /**
   * High-level platform executive KPI metrics computed via database aggregation.
   */
  async getOverviewMetrics(): Promise<ReportingOverviewMetrics> {
    const [
      totalStudents,
      appStats,
      totalDocumentsUploaded,
      totalDocumentsReviewed,
      scholarshipBudgetStats,
    ] = await Promise.all([
      User.countDocuments({ role: UserRole.STUDENT }),
      ScholarshipApplicationModel.aggregate([
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
            totalAwardedAmount: {
              $sum: {
                $cond: [{ $eq: ['$status', 'AWARDED'] }, '$awardedAmount', 0],
              },
            },
          },
        },
      ]),
      DocumentModel.countDocuments(),
      DocumentModel.countDocuments({ status: { $in: ['reviewed', 'verified'] } }),
      ScholarshipModel.aggregate([
        {
          $group: {
            _id: null,
            totalAllocated: { $sum: { $multiply: ['$grantAmount', '$maxRecipients'] } },
          },
        },
      ]),
    ]);

    let totalApplications = 0;
    let totalAwardedApplications = 0;
    let totalRejectedApplications = 0;
    let totalUnderReviewApplications = 0;
    let totalFundingAwarded = 0;

    for (const stat of appStats) {
      totalApplications += stat.count;
      if (stat._id === 'AWARDED') {
        totalAwardedApplications = stat.count;
        totalFundingAwarded = stat.totalAwardedAmount || 0;
      } else if (stat._id === 'REJECTED') {
        totalRejectedApplications = stat.count;
      } else if (stat._id === 'SUBMITTED' || stat._id === 'UNDER_REVIEW') {
        totalUnderReviewApplications += stat.count;
      }
    }

    const totalFundingAllocated = scholarshipBudgetStats[0]?.totalAllocated || 2500000;

    return {
      totalStudents,
      totalApplications,
      totalAwardedApplications,
      totalRejectedApplications,
      totalUnderReviewApplications,
      totalDocumentsUploaded,
      totalDocumentsReviewed,
      totalFundingAllocated,
      totalFundingAwarded,
      generatedAt: new Date().toISOString(),
    };
  }

  /**
   * Computes scholarship application pipeline funnel and status distribution.
   */
  async getApplicationFunnel(): Promise<ApplicationFunnelMetrics> {
    const statusCounts = await ScholarshipApplicationModel.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
        },
      },
    ]);

    const statusDistribution: Record<string, number> = {
      SUBMITTED: 0,
      UNDER_REVIEW: 0,
      ELIGIBLE: 0,
      INELIGIBLE: 0,
      AWARDED: 0,
      REJECTED: 0,
    };

    let totalApplications = 0;
    for (const item of statusCounts) {
      if (item._id) {
        statusDistribution[item._id] = item.count;
        totalApplications += item.count;
      }
    }

    const categoryCounts = await ScholarshipApplicationModel.aggregate([
      {
        $lookup: {
          from: 'scholarships',
          localField: 'scholarshipId',
          foreignField: '_id',
          as: 'scholarship',
        },
      },
      { $unwind: '$scholarship' },
      {
        $group: {
          _id: '$scholarship.category',
          count: { $sum: 1 },
        },
      },
    ]);

    const categoryDistribution: Record<string, number> = {};
    for (const c of categoryCounts) {
      categoryDistribution[c._id || 'General'] = c.count;
    }

    const awardedRatio =
      totalApplications > 0
        ? Math.round(((statusDistribution.AWARDED || 0) / totalApplications) * 100)
        : 0;

    return {
      statusDistribution,
      categoryDistribution,
      totalApplications,
      awardedRatio,
    };
  }

  /**
   * Computes document intake health, status breakdown, and drop-off rates.
   */
  async getDocumentMetrics(): Promise<DocumentProcessingMetrics> {
    const [statusStats, categoryStats, quarantinedCount, totalDocuments] = await Promise.all([
      DocumentModel.aggregate([
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
          },
        },
      ]),
      DocumentModel.aggregate([
        {
          $group: {
            _id: '$detectedCategory',
            count: { $sum: 1 },
          },
        },
      ]),
      DocumentModel.countDocuments({ status: 'quarantined' }),
      DocumentModel.countDocuments(),
    ]);

    const statusDistribution: Record<string, number> = {};
    for (const s of statusStats) {
      if (s._id) statusDistribution[s._id] = s.count;
    }

    const categoryDistribution: Record<string, number> = {};
    for (const c of categoryStats) {
      if (c._id) categoryDistribution[c._id] = c.count;
    }

    const reviewedCount =
      (statusDistribution['reviewed'] || 0) + (statusDistribution['verified'] || 0);
    const reviewedPercentage =
      totalDocuments > 0 ? Math.round((reviewedCount / totalDocuments) * 100) : 0;

    return {
      statusDistribution,
      categoryDistribution,
      totalDocuments,
      reviewedPercentage,
      quarantinedCount,
    };
  }

  /**
   * Computes verification authority performance and registry distribution.
   */
  async getVerificationMetrics(): Promise<VerificationMetrics> {
    const stats = await VerificationResultModel.aggregate([
      {
        $group: {
          _id: {
            adapter: '$adapterIdentifier',
            status: '$status',
            isSimulated: '$isSimulatedData',
          },
          count: { $sum: 1 },
          authenticityConfirmed: {
            $sum: { $cond: [{ $eq: ['$authenticityConfirmed', true] }, 1, 0] },
          },
        },
      },
    ]);

    let totalRequests = 0;
    let verifiedCount = 0;
    let failedCount = 0;
    let pendingCount = 0;
    const adapterDistribution: Record<string, { total: number; verified: number; simulated: boolean }> = {};

    for (const item of stats) {
      const adapter = item._id.adapter || 'UNKNOWN';
      const count = item.count;
      totalRequests += count;

      if (!adapterDistribution[adapter]) {
        adapterDistribution[adapter] = {
          total: 0,
          verified: 0,
          simulated: Boolean(item._id.isSimulated),
        };
      }
      adapterDistribution[adapter].total += count;
      adapterDistribution[adapter].verified += item.authenticityConfirmed;

      if (item._id.status === 'VERIFIED') {
        verifiedCount += count;
      } else if (item._id.status === 'NOT_VERIFIED' || item._id.status === 'FAILED') {
        failedCount += count;
      } else {
        pendingCount += count;
      }
    }

    const successRate = totalRequests > 0 ? Math.round((verifiedCount / totalRequests) * 100) : 0;

    return {
      totalRequests,
      verifiedCount,
      failedCount,
      pendingCount,
      successRate,
      adapterDistribution,
    };
  }

  /**
   * Computes officer review workload, corrections frequency, and turnaround.
   */
  async getOfficerWorkload(): Promise<OfficerWorkloadMetrics> {
    const reviewStats = await ReviewRecordModel.aggregate([
      {
        $group: {
          _id: '$reviewerId',
          totalReviews: { $sum: 1 },
          approvals: {
            $sum: { $cond: [{ $eq: ['$decision', 'approved'] }, 1, 0] },
          },
          rejections: {
            $sum: { $cond: [{ $eq: ['$decision', 'rejected'] }, 1, 0] },
          },
          returnsCount: {
            $sum: { $cond: [{ $eq: ['$decision', 'returned_for_correction'] }, 1, 0] },
          },
          correctionsCount: {
            $sum: { $size: { $ifNull: ['$fieldCorrections', []] } },
          },
        },
      },
    ]);

    const reviewerIds = reviewStats
      .map((s) => s._id)
      .filter((id) => Types.ObjectId.isValid(id))
      .map((id) => new Types.ObjectId(id));

    const officerUsers = await User.find({ _id: { $in: reviewerIds } }).lean();
    const officerMap = new Map(officerUsers.map((u) => [u._id.toString(), u]));

    const officers = reviewStats.map((stat) => {
      const officer = officerMap.get(stat._id?.toString());
      const officerName = officer
        ? `${officer.firstName} ${officer.lastName}`.trim()
        : 'Verification Officer';

      return {
        officerId: stat._id?.toString() || 'unknown',
        officerName,
        role: officer?.role || 'verification_officer',
        totalReviews: stat.totalReviews,
        approvals: stat.approvals,
        rejections: stat.rejections,
        correctionsCount: stat.correctionsCount,
        returnsCount: stat.returnsCount,
      };
    });

    return { officers };
  }

  /**
   * Computes scholarship capacity, funding utilization, and quotas.
   */
  async getScholarshipCapacity(): Promise<ScholarshipCapacityMetrics> {
    const scholarships = await ScholarshipModel.find({ isActive: true }).lean();

    const result = scholarships.map((s) => {
      const maxRecipients = s.maxRecipients || 100;
      const currentAwardedCount = s.currentAwardedCount || 0;
      const grantAmount = s.grantAmount || 50000;
      const totalBudget = maxRecipients * grantAmount;
      const committedBudget = currentAwardedCount * grantAmount;
      const utilizationPercentage = Math.round((currentAwardedCount / maxRecipients) * 100);

      return {
        id: s._id.toString(),
        code: s.code,
        name: s.name,
        maxRecipients,
        currentAwardedCount,
        grantAmount,
        totalBudget,
        committedBudget,
        utilizationPercentage,
      };
    });

    return { scholarships: result };
  }

  /**
   * Generates official CSV awardee roster for scholarship disbursements.
   */
  async exportAwardeeRosterCsv(): Promise<{ content: string; filename: string }> {
    const applications = await ScholarshipApplicationModel.find({ status: 'AWARDED' })
      .populate('scholarshipId', 'name code grantAmount')
      .populate('studentId', 'firstName lastName email')
      .sort({ updatedAt: -1 })
      .lean();

    const headers = [
      'Application Number',
      'Student Name',
      'Student Email',
      'Scholarship Code',
      'Scholarship Name',
      'Awarded Grant Amount (INR)',
      'Decision Date',
      'Officer Remarks',
    ];

    const rows = applications.map((app: any) => {
      const student = app.studentId;
      const studentName = student
        ? `${student.firstName || ''} ${student.lastName || ''}`.trim()
        : 'Student';
      const studentEmail = student?.email || '';
      const scholarship = app.scholarshipId;

      return [
        `"${app.applicationNumber}"`,
        `"${studentName.replace(/"/g, '""')}"`,
        `"${studentEmail}"`,
        `"${scholarship?.code || ''}"`,
        `"${(scholarship?.name || '').replace(/"/g, '""')}"`,
        `"${app.awardedAmount || scholarship?.grantAmount || 0}"`,
        `"${app.updatedAt ? new Date(app.updatedAt).toISOString() : ''}"`,
        `"${(app.officerRemarks || '').replace(/"/g, '""')}"`,
      ];
    });

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
    const timestampStr = new Date().toISOString().replace(/[:.]/g, '-');

    return {
      content: csvContent,
      filename: `certischolar_awarded_roster_${timestampStr}.csv`,
    };
  }
}

export const reportingService = new ReportingService();
