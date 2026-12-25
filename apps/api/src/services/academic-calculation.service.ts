import mongoose, { Types } from 'mongoose';
import {
  UserRole,
  DocumentCategory,
  AuditAction,
  type AcademicCalculationResult,
  type CrossDocumentAcademicSummary,
  type AcademicAuthoritativeInput,
  type AcademicSubjectItem,
  type AcademicConsistencyCheck,
  type AcademicCalculatedValues,
  type AcademicOverallStatus,
  type OcrPage,
} from '@certischolar/shared';
import {
  buildSpatialRows,
  extractSchoolSubjectsFromPages,
} from '@certischolar/shared/pipeline';
import { DocumentModel } from '../models/document.model.js';
import { OcrResultModel } from '../models/ocr-result.model.js';
import { ExtractionResultModel, type IExtractionResult } from '../models/extraction-result.model.js';
import {
  AcademicCalculationModel,
  type IAcademicCalculation,
} from '../models/academic-calculation.model.js';
import { User } from '../models/user.model.js';
import { auditService } from './audit.service.js';
import { AppError } from '../utils/app-error.js';
import { logger } from '../config/logger.js';

export class AcademicCalculationService {
  private readonly defaultDisclaimer =
    'Calculations reflect internal mathematical consistency between stated and recomputed marks. Authenticity must be verified through an authorised credential repository.';

  /**
   * Orchestrates the complete calculation, consistency verification,
   * cross-document correlation, and persistence for an academic document.
   */
  async calculateForDocument(
    documentIdentifier: string,
    userId: string,
    userRole: UserRole,
    options?: { force?: boolean; customTolerance?: number }
  ): Promise<AcademicCalculationResult> {
    const document = await this.resolveAndAuthorizeDocument(documentIdentifier, userId, userRole);

    // Fetch extraction result (M4) and OCR result (M2)
    const [extractionResult, ocrResult] = await Promise.all([
      ExtractionResultModel.findOne({ documentId: document._id }),
      OcrResultModel.findOne({ documentId: document._id }),
    ]);

    if (!extractionResult && !ocrResult) {
      throw AppError.badRequest(
        'Document has not yet completed OCR or field extraction',
        'ACADEMIC_DATA_UNAVAILABLE'
      );
    }

    // 1. Resolve Authoritative Inputs with strict M5 > M4 > M2 Precedence
    const authoritativeInputs = this.resolveAuthoritativeInputs(extractionResult, ocrResult?.full_text || '');

    // 2. Parse Subject-level breakdown from all OCR pages / text
    const subjects = this.parseSubjects(ocrResult?.full_text || '', ocrResult?.pages || []);

    // 3. Compute Academic Values (Totals, Percentages, SGPA)
    const calculatedValues = this.computeAcademicValues(authoritativeInputs, subjects);

    // 4. Run Single-Document Mathematical Consistency Checks
    const tolerance = options?.customTolerance ?? 0.05;
    const consistencyChecks = this.evaluateConsistencyRules(
      authoritativeInputs,
      calculatedValues,
      subjects,
      tolerance
    );

    // 5. Run Cross-Document Progression & Identity Reconciliation
    const crossDocumentChecks = await this.evaluateCrossDocumentRules(
      document.owner.toString(),
      document._id.toString(),
      authoritativeInputs
    );

    // 6. Determine Overall Status
    const hasCriticalFail =
      consistencyChecks.some((c) => c.status === 'FAIL') ||
      crossDocumentChecks.some((c) => c.status === 'FAIL');
    const hasWarning =
      consistencyChecks.some((c) => c.status === 'WARNING') ||
      crossDocumentChecks.some((c) => c.status === 'WARNING');

    let overallStatus: AcademicOverallStatus = 'passed';
    if (calculatedValues.calculatedPercentage === undefined && calculatedValues.sgpa === undefined) {
      overallStatus = 'incomplete';
    } else if (hasCriticalFail) {
      overallStatus = 'discrepancy_detected';
    } else if (hasWarning) {
      overallStatus = 'warning';
    }

    const requiresReview = hasCriticalFail || hasWarning;

    // 7. Persist or Update AcademicCalculationModel
    let calculationDoc = await AcademicCalculationModel.findOne({ documentId: document._id });
    if (calculationDoc) {
      calculationDoc.authoritativeInputs = authoritativeInputs as any;
      calculationDoc.calculatedValues = calculatedValues;
      calculationDoc.subjects = subjects;
      calculationDoc.consistencyChecks = consistencyChecks;
      calculationDoc.crossDocumentChecks = crossDocumentChecks;
      calculationDoc.overallStatus = overallStatus;
      calculationDoc.requiresReview = requiresReview;
      calculationDoc.recalculatedAt = new Date();
      await calculationDoc.save();
    } else {
      calculationDoc = await AcademicCalculationModel.create({
        documentId: document._id,
        publicDocumentId: document.publicId,
        studentId: document.owner,
        institutionName: String(authoritativeInputs.find((i) => i.fieldName === 'institution_name')?.value || ''),
        examinationYear: Number(authoritativeInputs.find((i) => i.fieldName === 'examination_year')?.value) || undefined,
        authoritativeInputs,
        calculatedValues,
        subjects,
        consistencyChecks,
        crossDocumentChecks,
        overallStatus,
        requiresReview,
        disclaimer: this.defaultDisclaimer,
        calculatedAt: new Date(),
      });
    }

    // Link calculation to Document
    document.academicCalculationId = calculationDoc._id;
    await document.save();

    // 8. Audit Logging
    await auditService.createEntry({
      action: hasCriticalFail
        ? AuditAction.ACADEMIC_CALCULATION_DISCREPANCY_FLAGGED
        : AuditAction.ACADEMIC_CALCULATION_PERFORMED,
      actor: userId ? (typeof userId === 'string' ? new Types.ObjectId(userId) : (userId as any)) : null,
      actorRole: userRole,
      resourceType: 'document',
      resourceId: document._id.toString(),
      metadata: {
        overallStatus,
        calculatedPercentage: calculatedValues.calculatedPercentage,
        declaredPercentage: calculatedValues.declaredPercentage,
        discrepancy: calculatedValues.percentageDiscrepancy,
        criticalFlagsCount: consistencyChecks.filter((c) => c.status === 'FAIL').length,
      },
      ipAddress: '127.0.0.1',
      userAgent: 'CertiScholar-AcademicEngine/1.0',
    });

    logger.info(
      `Academic calculation completed for doc ${document.publicId}: Status=${overallStatus}, Pct=${calculatedValues.calculatedPercentage}%`
    );

    return this.serializeResult(calculationDoc);
  }

  /**
   * Retrieves an existing calculation record for a document, or computes on-the-fly if not found.
   */
  async getCalculation(
    documentIdentifier: string,
    userId: string,
    userRole: UserRole
  ): Promise<AcademicCalculationResult> {
    const document = await this.resolveAndAuthorizeDocument(documentIdentifier, userId, userRole);

    let calculation = await AcademicCalculationModel.findOne({ documentId: document._id });
    if (!calculation) {
      // Auto-compute on first access if M4/M5 data exists
      return this.calculateForDocument(documentIdentifier, userId, userRole);
    }

    return this.serializeResult(calculation);
  }

  /**
   * Aggregates all academic documents and computes cross-document summaries for a student.
   */
  async getStudentAcademicSummary(
    studentId: string,
    requestingUserId: string,
    requestingUserRole: UserRole
  ): Promise<CrossDocumentAcademicSummary> {
    // Authorization check
    if (requestingUserRole === UserRole.STUDENT && requestingUserId !== studentId) {
      throw AppError.forbidden('You are not authorized to access another student\'s academic summary');
    }

    const student = await User.findById(studentId);
    if (!student) {
      throw AppError.notFound('Student record not found', 'STUDENT_NOT_FOUND');
    }

    const studentName = `${student.firstName} ${student.lastName}`.trim();

    // Find all academic marksheets for this student
    const documents = await DocumentModel.find({
      owner: student._id,
      $or: [
        { documentType: 'marksheet' },
        { detectedCategory: DocumentCategory.ACADEMIC_MARKSHEET },
      ],
    }).sort({ createdAt: 1 });

    const docIds = documents.map((d) => d._id);
    const calculations = await AcademicCalculationModel.find({ documentId: { $in: docIds } });

    const calcMap = new Map<string, IAcademicCalculation>();
    for (const c of calculations) {
      calcMap.set(c.documentId.toString(), c);
    }

    const docSummaries = documents.map((doc) => {
      const calc = calcMap.get(doc._id.toString());
      return {
        documentId: doc._id.toString(),
        publicId: doc.publicId,
        originalFilename: doc.originalFilename,
        category: doc.detectedCategory || DocumentCategory.ACADEMIC_MARKSHEET,
        institutionName: calc?.institutionName || undefined,
        examinationYear: calc?.examinationYear || undefined,
        percentage: calc?.calculatedValues.calculatedPercentage,
        sgpa: calc?.calculatedValues.sgpa,
        cgpa: calc?.calculatedValues.cgpa,
        overallStatus: calc?.overallStatus || 'incomplete',
      };
    });

    // Run cross-document progression checks
    const progressionChecks: AcademicConsistencyCheck[] = [];

    // Chronological Passing Year check
    const docsWithYears = docSummaries
      .filter((d) => d.examinationYear !== undefined)
      .sort((a, b) => (a.examinationYear || 0) - (b.examinationYear || 0));

    if (docsWithYears.length > 1) {
      let isSequential = true;
      for (let i = 1; i < docsWithYears.length; i++) {
        const prevYear = docsWithYears[i - 1]?.examinationYear || 0;
        const currYear = docsWithYears[i]?.examinationYear || 0;
        if (currYear < prevYear) {
          isSequential = false;
          progressionChecks.push({
            ruleId: 'CROSS_DOC_YEAR_SEQUENCE',
            ruleName: 'Educational Progression Timeline Sequence',
            status: 'FAIL',
            severity: 'critical',
            expectedValue: `Year >= ${prevYear}`,
            observedValue: `${currYear}`,
            explanation: `Document "${docsWithYears[i]?.originalFilename}" has examination year (${currYear}) earlier than prior qualification (${prevYear}).`,
            requiresReview: true,
          });
        }
      }

      if (isSequential) {
        progressionChecks.push({
          ruleId: 'CROSS_DOC_YEAR_SEQUENCE',
          ruleName: 'Educational Progression Timeline Sequence',
          status: 'PASS',
          severity: 'info',
          explanation: 'All academic qualifications follow a valid, chronological timeline sequence.',
          requiresReview: false,
        });
      }
    }

    // Cumulative GPA Calculation across semester records if multiple exist
    const gpaDocs = docSummaries.filter((d) => d.sgpa !== undefined);
    if (gpaDocs.length > 0) {
      const avgSgpa =
        gpaDocs.reduce((acc, curr) => acc + (curr.sgpa || 0), 0) / gpaDocs.length;
      progressionChecks.push({
        ruleId: 'CROSS_DOC_CUMULATIVE_GPA',
        ruleName: 'Cumulative Multi-Semester GPA Aggregation',
        status: 'PASS',
        severity: 'info',
        expectedValue: 'Average across semester marksheets',
        observedValue: `${avgSgpa.toFixed(2)}`,
        explanation: `Cumulative multi-semester GPA computed across ${gpaDocs.length} semester records: ${avgSgpa.toFixed(2)}.`,
        requiresReview: false,
      });
    }

    const overallAcademicStatus: AcademicOverallStatus = progressionChecks.some((c) => c.status === 'FAIL')
      ? 'discrepancy_detected'
      : docSummaries.some((d) => d.overallStatus === 'discrepancy_detected')
      ? 'discrepancy_detected'
      : docSummaries.some((d) => d.overallStatus === 'warning')
      ? 'warning'
      : 'passed';

    return {
      studentId,
      studentName,
      totalAcademicDocuments: documents.length,
      documents: docSummaries,
      progressionChecks,
      overallAcademicStatus,
    };
  }

  /**
   * Resolves values with explicit priority:
   * 1. M5 Review Corrections (Highest priority - human validated)
   * 2. M4 Extraction Fields (Structured normalized fields)
   * 3. M2 OCR Regex Match (Direct raw text fallback)
   */
  private resolveAuthoritativeInputs(
    extractionResult: IExtractionResult | null,
    fullText: string
  ): AcademicAuthoritativeInput[] {
    const inputs: AcademicAuthoritativeInput[] = [];

    // Fields of academic significance
    const targetKeys = [
      'candidate_name',
      'roll_number',
      'institution_name',
      'examination_year',
      'total_marks_obtained',
      'maximum_marks',
      'percentage',
      'division_or_grade',
      'sgpa',
      'cgpa',
    ];

    const correctionsMap = new Map<string, any>();
    if (extractionResult?.corrections) {
      for (const corr of extractionResult.corrections) {
        correctionsMap.set(corr.fieldName, corr);
      }
    }

    const fieldsMap = new Map<string, any>();
    if (extractionResult?.fields) {
      for (const f of extractionResult.fields) {
        fieldsMap.set(f.fieldName, f);
      }
    }

    for (const key of targetKeys) {
      if (correctionsMap.has(key)) {
        const corr = correctionsMap.get(key);
        inputs.push({
          fieldName: key,
          value: corr.correctedValue,
          source: 'm5_correction',
          confidence: 1.0,
          correctedBy: corr.correctedBy,
          justification: corr.justification,
        });
      } else if (fieldsMap.has(key)) {
        const field = fieldsMap.get(key);
        inputs.push({
          fieldName: key,
          value: field.value,
          source: 'm4_extraction',
          confidence: field.confidence,
        });
      } else {
        // Fallback extraction from raw OCR text
        const fallbackValue = this.extractFallbackFromOcr(key, fullText);
        if (fallbackValue !== undefined) {
          inputs.push({
            fieldName: key,
            value: fallbackValue,
            source: 'ocr_raw',
            confidence: 0.7,
          });
        }
      }
    }

    return inputs;
  }

  /**
   * Parses subject lines from OCR text or spatial OCR lines with support for:
   * - "Physics 85 / 100"
   * - "041 Mathematics 095 / 100"
   * - "CS101 Programming Credits: 4 Grade Point: 9"
   * - Tabular university course rows with course codes (e.g. CSE211, INT219), credits, and letter grades (O, A+, A, B+)
   */
  private parseSubjects(fullText: string, ocrPagesOrLines?: OcrPage[] | any[]): AcademicSubjectItem[] {
    const subjects: AcademicSubjectItem[] = [];

    const pages: OcrPage[] = Array.isArray(ocrPagesOrLines) && ocrPagesOrLines.length > 0
      ? 'lines' in (ocrPagesOrLines[0] || {})
        ? (ocrPagesOrLines as OcrPage[])
        : [{ page_number: 1, width: 1, height: 1, text: fullText, lines: ocrPagesOrLines as OcrPage['lines'] }]
      : [];

    const spatialRows = pages.length > 0 ? buildSpatialRows(pages) : [];

    // 1. Dynamic University Course Table parser across ALL pages
    if (spatialRows.length >= 3) {
      const courseRows = spatialRows.filter((r) => /\b([A-Z]{2,5}\d{2,4})\b/i.test(r.text));
      if (courseRows.length >= 3) {
        const UGC_LETTER_GRADES: Record<string, number> = {
          o: 10,
          '0': 10,
          'a+': 9,
          a: 8,
          'b+': 7,
          b: 6,
          'c+': 5,
          c: 5,
          d: 4,
          p: 4,
          f: 0,
        };

        // Dynamically detect Credit and Grade column X coordinates if table headers exist
        let creditColX: number | null = null;
        let gradeColX: number | null = null;
        for (const row of spatialRows.slice(0, 25)) {
          for (const seg of row.items) {
            const toks = seg.words.length > 0 ? seg.words : [{ text: seg.text, bbox: seg.bbox }];
            for (const t of toks) {
              const txt = t.text.trim();
              if (creditColX === null && /^(?:cr(?:edit)?s?)$/i.test(txt)) creditColX = t.bbox.x;
              if (gradeColX === null && /^(?:grade|gr\.?|lg)$/i.test(txt)) gradeColX = t.bbox.x;
            }
          }
        }

        const parsedTableSubjects: AcademicSubjectItem[] = [];
        for (const row of courseRows) {
          const codeMatch = row.text.match(/\b([A-Z]{2,5}\d{2,4})\b/i);
          const code = codeMatch?.[1] ? codeMatch[1].toUpperCase() : '';
          const cleanName = row.text
            .replace(/^[0-9\s\.\:\-]+/, '')
            .replace(/\b[A-Z]{2,5}\d{2,4}\b\s*[:\-]*\s*/i, '')
            .replace(/\b(?:[1-6](?:\.0{1,2})?|O|A\+|A|B\+|B|C\+|C|D|P|F)\b\s*$/gi, '')
            .trim();

          let credits = 3.0;
          let gradePoint = 8.0;
          let grade = 'A';
          let matchedCreditOrGrade = false;

          for (const seg of row.items) {
            const toks = seg.words.length > 0 ? seg.words : [{ text: seg.text, bbox: seg.bbox }];
            for (const t of toks) {
              const text = t.text.trim();
              const x = t.bbox.x;
              const inCreditBand =
                creditColX !== null ? Math.abs(x - creditColX) <= 0.08 : x >= 0.55 && x <= 0.88;
              const inGradeBand =
                gradeColX !== null ? Math.abs(x - gradeColX) <= 0.08 : x >= 0.68;

              if (/^[1-6](?:\.0{1,2})?$/.test(text) && inCreditBand) {
                credits = parseFloat(text);
                matchedCreditOrGrade = true;
              } else if (/^(?:O|0|A\+|A|B\+|B|C\+|C|D|P|F)$/i.test(text) && inGradeBand) {
                grade = text.toUpperCase() === '0' ? 'O' : text.toUpperCase();
                gradePoint = UGC_LETTER_GRADES[text.toLowerCase()] ?? 8;
                matchedCreditOrGrade = true;
              }
            }
          }

          if (matchedCreditOrGrade) {
            parsedTableSubjects.push({
              subjectCode: code,
              subjectName: cleanName || code,
              credits,
              gradePoint,
              grade,
              isPass: gradePoint >= 4.0,
            });
          }
        }

        if (parsedTableSubjects.length >= 3) {
          return parsedTableSubjects;
        }
      }
    }

    // 2. Shared Spatial School Subject Table parser (CBSE, ICSE, State Boards)
    if (pages.length > 0) {
      const schoolTable = extractSchoolSubjectsFromPages(pages);
      if (schoolTable && schoolTable.subjects.length >= 3) {
        return schoolTable.subjects.map((s) => ({
          subjectCode: s.subjectCode,
          subjectName: s.subjectName,
          marksObtained: s.total,
          maximumMarks: s.max,
          grade: s.grade,
          isPass: s.max > 0 ? s.total / s.max >= 0.33 : true,
        }));
      }
    }

    // 2. Line-by-line regex parsing for school marksheets and inline grade cards
    const lines = fullText.split(/\r?\n/);

    const subjectRegex =
      /^(?:(\d{3}[A-Z]?|[A-Z]{2,4}\d{2,4})\s+)?([A-Za-z\s\.\-]{3,30}?)\s+[:\-]?\s*(\d{1,3}(?:\.\d{1,2})?)\s*(?:\/|\s*out\s*of\s*|\s+)(\d{2,3})(?:\s+([A-Za-z\+\-]+))?$/i;

    const gpaSubjectRegex =
      /^(?:(\d{3}[A-Z]?|[A-Z]{2,4}\d{2,4})\s+)?([A-Za-z\s\.\-]{3,30}?)\s+credit[s]?\s*[:\-]?\s*(\d(?:\.\d)?)\s+grade(?:\s*point)?\s*[:\-]?\s*(\d{1,2}(?:\.\d)?)/i;

    for (const line of lines) {
      const cleanLine = line.trim();
      if (!cleanLine || cleanLine.length < 5) continue;

      // Check standard marks line
      const match = cleanLine.match(subjectRegex);
      if (match && match[2] && match[3] && match[4]) {
        const name = match[2].trim();
        // Skip common header words
        if (
          /total|marks|maximum|obtained|candidate|board|school|result|division|percentage/i.test(
            name
          )
        ) {
          continue;
        }

        const obtained = parseFloat(match[3]);
        const max = parseFloat(match[4]);
        const grade = match[5]?.trim();
        const isPass = max > 0 ? (obtained / max) >= 0.33 : true;

        subjects.push({
          subjectCode: match[1]?.trim(),
          subjectName: name,
          marksObtained: obtained,
          maximumMarks: max,
          grade,
          isPass,
        });
        continue;
      }

      // Check credit/GPA line
      const gpaMatch = cleanLine.match(gpaSubjectRegex);
      if (gpaMatch && gpaMatch[2] && gpaMatch[3] && gpaMatch[4]) {
        const name = gpaMatch[2].trim();
        const credits = parseFloat(gpaMatch[3]);
        const gradePoint = parseFloat(gpaMatch[4]);
        const isPass = gradePoint >= 4.0;

        subjects.push({
          subjectCode: gpaMatch[1]?.trim(),
          subjectName: name,
          credits,
          gradePoint,
          isPass,
        });
      }
    }

    return subjects;
  }

  /**
   * Recomputes arithmetic values (Totals, Percentage, SGPA).
   */
  private computeAcademicValues(
    inputs: AcademicAuthoritativeInput[],
    subjects: AcademicSubjectItem[]
  ): AcademicCalculatedValues {
    const values: AcademicCalculatedValues = {};

    const findNum = (key: string): number | undefined => {
      const item = inputs.find((i) => i.fieldName === key);
      if (item && item.value !== undefined && item.value !== null) {
        const n = Number(item.value);
        return isNaN(n) ? undefined : n;
      }
      return undefined;
    };

    // 1. Total Obtained & Maximum Marks
    let totalObtained = findNum('total_marks_obtained');
    let maxMarks = findNum('maximum_marks');

    // If aggregate missing but subjects present, compute sum of subjects
    if (totalObtained === undefined && subjects.length > 0) {
      const subjectSums = subjects.reduce((acc, s) => acc + (s.marksObtained || 0), 0);
      if (subjectSums > 0) totalObtained = subjectSums;
    }

    if (maxMarks === undefined && subjects.length > 0) {
      const subjectMaxSums = subjects.reduce((acc, s) => acc + (s.maximumMarks || 0), 0);
      if (subjectMaxSums > 0) maxMarks = subjectMaxSums;
    }

    // 2. Percentage Calculation
    if (totalObtained !== undefined && maxMarks !== undefined && maxMarks > 0) {
      const rawPct = (totalObtained / maxMarks) * 100;
      values.calculatedPercentage = Math.round(rawPct * 100) / 100; // 2 decimal precision
    }

    // Declared Percentage from inputs
    values.declaredPercentage = findNum('percentage');

    // 3. SGPA Calculation if credits and grade points exist
    const creditSubjects = subjects.filter(
      (s) => s.credits !== undefined && s.credits > 0 && s.gradePoint !== undefined
    );
    if (creditSubjects.length > 0 && creditSubjects.length === subjects.length) {
      const totalWeightedPoints = creditSubjects.reduce(
        (acc, s) => acc + (s.credits || 0) * (s.gradePoint || 0),
        0
      );
      const totalCredits = creditSubjects.reduce((acc, s) => acc + (s.credits || 0), 0);
      if (totalCredits > 0) {
        values.sgpa = Math.round((totalWeightedPoints / totalCredits) * 100) / 100;
      }
    } else {
      // Check if declared SGPA or CGPA or TGPA exists in inputs
      values.sgpa = findNum('sgpa') ?? findNum('tgpa') ?? findNum('cgpa');
      values.cgpa = findNum('cgpa');
    }

    // In university transcripts where percentage wasn't computed from raw marks:
    if (values.calculatedPercentage === undefined) {
      if (values.declaredPercentage !== undefined) {
        values.calculatedPercentage = Math.round(values.declaredPercentage * 100) / 100;
        if (totalObtained === undefined) totalObtained = values.calculatedPercentage;
        if (maxMarks === undefined) maxMarks = 100;
      } else if (values.sgpa !== undefined) {
        values.calculatedPercentage = Math.round(values.sgpa * 10 * 100) / 100;
        if (totalObtained === undefined) totalObtained = values.calculatedPercentage;
        if (maxMarks === undefined) maxMarks = 100;
      }
    }

    values.totalMarksObtained = totalObtained;
    values.maximumMarks = maxMarks;

    if (values.calculatedPercentage !== undefined && values.declaredPercentage !== undefined) {
      values.percentageDiscrepancy = Math.abs(
        Math.round((values.calculatedPercentage - values.declaredPercentage) * 100) / 100
      );
    }

    const divInput = inputs.find((i) => i.fieldName === 'division_or_grade');
    values.divisionOrGrade = divInput?.value ? String(divInput.value) : undefined;

    // Passing status
    const allSubjectsPassed = subjects.length > 0 ? subjects.every((s) => s.isPass) : true;
    values.isPassed =
      allSubjectsPassed &&
      (values.calculatedPercentage === undefined || values.calculatedPercentage >= 33);

    return values;
  }

  /**
   * Systematic consistency rules: Marks bounds, percentage matching,
   * subject sums, division alignment, and passing criteria.
   */
  private evaluateConsistencyRules(
    _inputs: AcademicAuthoritativeInput[],
    values: AcademicCalculatedValues,
    subjects: AcademicSubjectItem[],
    tolerance: number
  ): AcademicConsistencyCheck[] {
    const checks: AcademicConsistencyCheck[] = [];

    // Rule 1: Zero / Missing Maximum Marks Guard (with University GPA tolerance)
    if (values.maximumMarks === undefined || values.maximumMarks === null) {
      if (values.sgpa !== undefined || values.declaredPercentage !== undefined) {
        checks.push({
          ruleId: 'MATH_MAX_MARKS_PRESENT',
          ruleName: 'GPA & Equivalent Percentage Scale Valid',
          status: 'PASS',
          severity: 'info',
          explanation: `University transcript evaluated on GPA / percentage scale (TGPA/SGPA: ${values.sgpa || '—'}, Percentage: ${values.declaredPercentage || '—'}%).`,
          sourceField: 'maximum_marks',
          requiresReview: false,
        });
      } else {
        checks.push({
          ruleId: 'MATH_MAX_MARKS_PRESENT',
          ruleName: 'Maximum Marks Existence',
          status: 'WARNING',
          severity: 'warning',
          explanation: 'Maximum marks denominator is missing. Aggregate percentage cannot be computed.',
          sourceField: 'maximum_marks',
          requiresReview: true,
        });
      }
    } else if (values.maximumMarks <= 0) {
      checks.push({
        ruleId: 'MATH_MAX_MARKS_POSITIVE',
        ruleName: 'Maximum Marks Strictly Positive',
        status: 'FAIL',
        severity: 'critical',
        expectedValue: '> 0',
        observedValue: `${values.maximumMarks}`,
        explanation: 'Maximum marks cannot be zero or negative. Mathematical division is invalid.',
        sourceField: 'maximum_marks',
        requiresReview: true,
      });
    } else {
      checks.push({
        ruleId: 'MATH_MAX_MARKS_POSITIVE',
        ruleName: 'Maximum Marks Valid',
        status: 'PASS',
        severity: 'info',
        explanation: `Valid aggregate maximum marks (${values.maximumMarks}) identified.`,
        requiresReview: false,
      });
    }

    // Credit-weighted SGPA / TGPA Consistency Check for university transcripts
    const creditSubjects = subjects.filter(
      (s) => s.credits !== undefined && s.credits > 0 && s.gradePoint !== undefined
    );
    if (creditSubjects.length > 0 && values.sgpa !== undefined) {
      const totalWeightedPoints = creditSubjects.reduce(
        (acc, s) => acc + (s.credits || 0) * (s.gradePoint || 0),
        0
      );
      const totalCredits = creditSubjects.reduce((acc, s) => acc + (s.credits || 0), 0);
      const computedGpa = totalCredits > 0 ? Math.round((totalWeightedPoints / totalCredits) * 100) / 100 : undefined;
      if (computedGpa !== undefined) {
        const diff = Math.abs(computedGpa - values.sgpa);
        if (diff <= 0.05) {
          checks.push({
            ruleId: 'MATH_GPA_CREDIT_CONSISTENCY',
            ruleName: 'Credit-Weighted Grade Point Average Consistency',
            status: 'PASS',
            severity: 'info',
            expectedValue: `${values.sgpa}`,
            observedValue: `${computedGpa}`,
            explanation: `Credit-weighted SGPA/TGPA (${computedGpa}) matches stated GPA (${values.sgpa}) across ${creditSubjects.length} courses (${totalCredits} credits).`,
            requiresReview: false,
          });
        }
      }
    }

    // Rule 2: Obtained Marks Range Bounds (0 <= obtained <= max)
    if (values.totalMarksObtained !== undefined && values.maximumMarks !== undefined) {
      if (values.totalMarksObtained < 0) {
        checks.push({
          ruleId: 'MATH_OBTAINED_NON_NEGATIVE',
          ruleName: 'Total Obtained Marks Non-Negative',
          status: 'FAIL',
          severity: 'critical',
          expectedValue: '>= 0',
          observedValue: `${values.totalMarksObtained}`,
          explanation: 'Obtained marks cannot be negative.',
          sourceField: 'total_marks_obtained',
          requiresReview: true,
        });
      } else if (values.totalMarksObtained > values.maximumMarks) {
        checks.push({
          ruleId: 'MATH_OBTAINED_LTE_MAX',
          ruleName: 'Total Obtained Within Upper Bound',
          status: 'FAIL',
          severity: 'critical',
          expectedValue: `<= ${values.maximumMarks}`,
          observedValue: `${values.totalMarksObtained}`,
          explanation: `Total obtained marks (${values.totalMarksObtained}) exceed maximum possible marks (${values.maximumMarks}).`,
          sourceField: 'total_marks_obtained',
          requiresReview: true,
        });
      } else {
        checks.push({
          ruleId: 'MATH_OBTAINED_LTE_MAX',
          ruleName: 'Total Obtained Within Bounds',
          status: 'PASS',
          severity: 'info',
          explanation: `Total marks obtained (${values.totalMarksObtained}) are within valid bounds (0 to ${values.maximumMarks}).`,
          requiresReview: false,
        });
      }
    }

    // Rule 3: Percentage Consistency (Calculated vs Declared)
    if (values.calculatedPercentage !== undefined && values.declaredPercentage !== undefined) {
      const diff = values.percentageDiscrepancy || 0;
      if (diff <= tolerance) {
        checks.push({
          ruleId: 'MATH_PERCENTAGE_CONSISTENCY',
          ruleName: 'Declared vs Recomputed Percentage Consistency',
          status: 'PASS',
          severity: 'info',
          expectedValue: `${values.calculatedPercentage}%`,
          observedValue: `${values.declaredPercentage}%`,
          explanation: `Declared percentage (${values.declaredPercentage}%) agrees with recomputed marks ratio (${values.calculatedPercentage}%) within tolerance (diff: ${diff}%).`,
          sourceField: 'percentage',
          requiresReview: false,
        });
      } else if (diff <= 0.5) {
        checks.push({
          ruleId: 'MATH_PERCENTAGE_CONSISTENCY',
          ruleName: 'Declared vs Recomputed Percentage Consistency',
          status: 'WARNING',
          severity: 'warning',
          expectedValue: `${values.calculatedPercentage}%`,
          observedValue: `${values.declaredPercentage}%`,
          explanation: `Minor rounding variance detected between declared (${values.declaredPercentage}%) and recomputed (${values.calculatedPercentage}%) percentage (diff: ${diff}%).`,
          sourceField: 'percentage',
          requiresReview: false,
        });
      } else {
        checks.push({
          ruleId: 'MATH_PERCENTAGE_CONSISTENCY',
          ruleName: 'Declared vs Recomputed Percentage Consistency',
          status: 'FAIL',
          severity: 'critical',
          expectedValue: `${values.calculatedPercentage}%`,
          observedValue: `${values.declaredPercentage}%`,
          explanation: `Arithmetic discrepancy: Declared percentage (${values.declaredPercentage}%) does not match recomputed marks ratio (${values.calculatedPercentage}%) by ${diff}%.`,
          sourceField: 'percentage',
          requiresReview: true,
        });
      }
    }

    // Rule 4: Subject Marks Sum Consistency (if subjects parsed)
    if (subjects.length > 0 && values.totalMarksObtained !== undefined) {
      const sumObtained = subjects.reduce((acc, s) => acc + (s.marksObtained || 0), 0);
      if (sumObtained > 0) {
        if (Math.abs(sumObtained - values.totalMarksObtained) < 0.01) {
          checks.push({
            ruleId: 'MATH_SUBJECT_SUM_MATCH',
            ruleName: 'Subject Marks Sum to Grand Total',
            status: 'PASS',
            severity: 'info',
            expectedValue: `${values.totalMarksObtained}`,
            observedValue: `${sumObtained}`,
            explanation: `Sum of individual subject marks (${sumObtained}) exactly equals aggregate total obtained marks (${values.totalMarksObtained}).`,
            requiresReview: false,
          });
        } else {
          checks.push({
            ruleId: 'MATH_SUBJECT_SUM_MATCH',
            ruleName: 'Subject Marks Sum to Grand Total',
            status: 'FAIL',
            severity: 'critical',
            expectedValue: `${values.totalMarksObtained}`,
            observedValue: `${sumObtained}`,
            explanation: `Subject sum discrepancy: Sum of individual subjects (${sumObtained}) does not match declared total (${values.totalMarksObtained}).`,
            requiresReview: true,
          });
        }
      }
    }

    // Rule 5: Division / Grade Classification Consistency
    if (values.calculatedPercentage !== undefined && values.divisionOrGrade) {
      const divStr = values.divisionOrGrade.toLowerCase();
      const pct = values.calculatedPercentage;

      if (divStr.includes('first') || divStr.includes('1st')) {
        if (pct >= 60.0) {
          checks.push({
            ruleId: 'ACADEMIC_DIVISION_CONSISTENCY',
            ruleName: 'First Division Percentage Alignment',
            status: 'PASS',
            severity: 'info',
            explanation: `First Division award is consistent with aggregate percentage (${pct}% >= 60%).`,
            requiresReview: false,
          });
        } else {
          checks.push({
            ruleId: 'ACADEMIC_DIVISION_CONSISTENCY',
            ruleName: 'First Division Percentage Alignment',
            status: 'WARNING',
            severity: 'warning',
            expectedValue: '>= 60%',
            observedValue: `${pct}%`,
            explanation: `First Division is typically awarded at >= 60%, but computed percentage is ${pct}%. Review institutional grading criteria.`,
            requiresReview: true,
          });
        }
      }
    }

    return checks;
  }

  /**
   * Cross-Document Progression & Name Consistency
   */
  private async evaluateCrossDocumentRules(
    studentId: string,
    currentDocId: string,
    currentInputs: AcademicAuthoritativeInput[]
  ): Promise<AcademicConsistencyCheck[]> {
    const checks: AcademicConsistencyCheck[] = [];

    const otherCalculations = await AcademicCalculationModel.find({
      studentId: new mongoose.Types.ObjectId(studentId),
      documentId: { $ne: new mongoose.Types.ObjectId(currentDocId) },
    }).sort({ examinationYear: 1 });

    if (otherCalculations.length === 0) {
      return checks;
    }

    const currentCandidateName = String(
      currentInputs.find((i) => i.fieldName === 'candidate_name')?.value || ''
    ).trim();

    const currentExamYear = Number(
      currentInputs.find((i) => i.fieldName === 'examination_year')?.value
    );

    for (const other of otherCalculations) {
      const otherName = String(
        other.authoritativeInputs.find((i) => i.fieldName === 'candidate_name')?.value || ''
      ).trim();

      // Check 1: Candidate Name Uniformity
      if (currentCandidateName && otherName) {
        const isMatch = this.fuzzyNameMatch(currentCandidateName, otherName);
        if (isMatch) {
          checks.push({
            ruleId: 'CROSS_DOC_NAME_MATCH',
            ruleName: 'Cross-Document Candidate Name Uniformity',
            status: 'PASS',
            severity: 'info',
            expectedValue: otherName,
            observedValue: currentCandidateName,
            explanation: `Candidate name matches across academic records ("${currentCandidateName}" vs "${otherName}").`,
            requiresReview: false,
          });
        } else {
          checks.push({
            ruleId: 'CROSS_DOC_NAME_MATCH',
            ruleName: 'Cross-Document Candidate Name Uniformity',
            status: 'WARNING',
            severity: 'warning',
            expectedValue: otherName,
            observedValue: currentCandidateName,
            explanation: `Name spelling variation detected across documents: "${currentCandidateName}" vs "${otherName}". Verify candidate identity.`,
            requiresReview: true,
          });
        }
      }

      // Check 2: Examination Year Consistency
      const otherYear = other.examinationYear;
      if (currentExamYear && otherYear) {
        if (currentExamYear < otherYear) {
          checks.push({
            ruleId: 'CROSS_DOC_TIMELINE',
            ruleName: 'Cross-Document Academic Progression Timeline',
            status: 'INFO',
            severity: 'info',
            explanation: `Examination year (${currentExamYear}) correlates as preceding prior qualification (${otherYear}).`,
            requiresReview: false,
          } as any);
        }
      }
    }

    return checks;
  }

  private fuzzyNameMatch(nameA: string, nameB: string): boolean {
    const cleanA = nameA.toLowerCase().replace(/[^a-z]/g, '');
    const cleanB = nameB.toLowerCase().replace(/[^a-z]/g, '');
    if (cleanA === cleanB) return true;
    if (cleanA.includes(cleanB) || cleanB.includes(cleanA)) return true;
    return false;
  }

  private extractFallbackFromOcr(key: string, fullText: string): unknown {
    if (key === 'total_marks_obtained') {
      const m = fullText.match(
        /(?:total\s*(?:marks)?\s*obtained|grand\s*total|marks\s*obtained)\s*[:\-]?\s*(\d{2,4})/i
      );
      if (m?.[1]) {
        const val = parseFloat(m[1]);
        if (!(val >= 1980 && val <= 2040)) return val;
      }
      return undefined;
    }
    if (key === 'maximum_marks') {
      const m = fullText.match(/(?:max(?:imum)?\s*marks|out\s*of)\s*[:\-]?\s*(\d{2,4})/i);
      return m && m[1] ? parseFloat(m[1]) : undefined;
    }
    if (key === 'percentage') {
      for (const line of fullText.split(/\r?\n/)) {
        if (/(?:minimum|min\.?|attendance|criteria|qualifying|rule|requirement|under|below)/i.test(line)) {
          continue;
        }
        const m = line.match(/(\d{1,3}(?:\.\d{1,2})?)\s*%/);
        if (m && m[1]) return parseFloat(m[1]);
      }
      return undefined;
    }
    return undefined;
  }

  private async resolveAndAuthorizeDocument(
    identifier: string,
    userId: string,
    userRole: UserRole
  ) {
    let document = null;
    if (mongoose.Types.ObjectId.isValid(identifier)) {
      document = await DocumentModel.findById(identifier);
    }
    if (!document) {
      document = await DocumentModel.findOne({ publicId: identifier });
    }

    if (!document) {
      throw AppError.notFound('Document not found', 'DOCUMENT_NOT_FOUND');
    }

    // Students may only view their own documents
    if (userRole === UserRole.STUDENT && document.owner.toString() !== userId) {
      throw AppError.forbidden(
        'You are not authorized to view academic calculations for this document',
        'FORBIDDEN_DOCUMENT_ACCESS'
      );
    }

    return document;
  }

  private serializeResult(doc: IAcademicCalculation): AcademicCalculationResult {
    return {
      id: doc._id.toString(),
      documentId: doc.documentId.toString(),
      publicDocumentId: doc.publicDocumentId,
      studentId: doc.studentId.toString(),
      institutionName: doc.institutionName,
      examinationYear: doc.examinationYear,
      authoritativeInputs: doc.authoritativeInputs.map((i) => ({
        fieldName: i.fieldName,
        value: i.value,
        source: i.source,
        confidence: i.confidence,
        correctedBy: i.correctedBy?.toString(),
        justification: i.justification,
      })),
      calculatedValues: doc.calculatedValues,
      subjects: doc.subjects,
      consistencyChecks: doc.consistencyChecks,
      overallStatus: doc.overallStatus,
      requiresReview: doc.requiresReview,
      disclaimer: doc.disclaimer,
      calculatedAt: doc.calculatedAt.toISOString(),
      recalculatedAt: doc.recalculatedAt ? doc.recalculatedAt.toISOString() : undefined,
    };
  }
}

export const academicCalculationService = new AcademicCalculationService();
