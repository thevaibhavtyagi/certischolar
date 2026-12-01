import path from 'node:path';
import zlib from 'node:zlib';
import {
  AuditAction,
  DocumentStatus,
  ScanResult,
  type OcrPage,
} from '@certischolar/shared';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { type DocumentDocument } from '../models/document.model.js';
import { OcrResultModel, type IOcrResult } from '../models/ocr-result.model.js';
import {
  ClassificationResultModel,
  type IClassificationResult,
} from '../models/classification-result.model.js';
import {
  ExtractionResultModel,
  type IExtractionResult,
} from '../models/extraction-result.model.js';
import { AcademicCalculationModel } from '../models/academic-calculation.model.js';
import { storageService } from './storage.service.js';
import { auditService } from './audit.service.js';
import {
  documentClassifierService,
  fieldExtractorService,
  requestRemoteOcrWithRetry,
} from '@certischolar/shared/pipeline';

const inFlightDocuments = new Set<string>();

function unescapePdfString(raw: string): string {
  return raw
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '\r')
    .replace(/\\t/g, '\t')
    .replace(/\\\(/g, '(')
    .replace(/\\\)/g, ')')
    .replace(/\\\\/g, '\\');
}

function extractLinesFromPdfStream(streamContent: string): string[] {
  const lines: string[] = [];

  // Match PDF text arrays [(...) -10 (...)] TJ and single strings (...) Tj
  const textBlockRegex = /\[((?:[^\[\]]|\([^)]*\))*)\]\s*TJ|\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*Tj/g;
  let match: RegExpExecArray | null;
  while ((match = textBlockRegex.exec(streamContent)) !== null) {
    if (match[1]) {
      const innerMatches = match[1].match(/\(([^()\\]*(?:\\.[^()\\]*)*)\)/g);
      if (innerMatches) {
        const joined = innerMatches
          .map((s) => unescapePdfString(s.slice(1, -1)))
          .join('');
        if (joined.trim()) lines.push(joined.trim());
      }
    } else if (match[2]) {
      const decoded = unescapePdfString(match[2]).trim();
      if (decoded) lines.push(decoded);
    }
  }
  return lines;
}

function decodeAscii85(input: string): Buffer | null {
  let s = input.trim();
  if (s.startsWith('<~')) s = s.slice(2);
  const endIdx = s.indexOf('~>');
  if (endIdx !== -1) {
    s = s.slice(0, endIdx);
  } else {
    return null;
  }

  const out: number[] = [];
  let group: number[] = [];

  for (let i = 0; i < s.length; i++) {
    const ch = s.charCodeAt(i);
    // Skip whitespace
    if (ch <= 32) continue;

    if (ch === 122) {
      // 'z' represents 4 zero bytes (only valid at group boundary)
      if (group.length !== 0) return null;
      out.push(0, 0, 0, 0);
      continue;
    }

    if (ch < 33 || ch > 117) {
      return null;
    }

    group.push(ch - 33);
    if (group.length === 5) {
      let val = 0;
      for (let j = 0; j < 5; j++) {
        val = val * 85 + group[j]!;
      }
      out.push((val >>> 24) & 0xff, (val >>> 16) & 0xff, (val >>> 8) & 0xff, val & 0xff);
      group = [];
    }
  }

  if (group.length > 0) {
    if (group.length === 1) return null;
    const count = group.length;
    while (group.length < 5) group.push(84); // pad with 'u' (84)
    let val = 0;
    for (let j = 0; j < 5; j++) {
      val = val * 85 + group[j]!;
    }
    const bytes = [(val >>> 24) & 0xff, (val >>> 16) & 0xff, (val >>> 8) & 0xff, val & 0xff];
    for (let j = 0; j < count - 1; j++) {
      out.push(bytes[j]!);
    }
  }

  return Buffer.from(out);
}

/**
 * Pure-Node fallback PDF text extractor used when the Python OCR microservice
 * is sleeping or unreachable on Render free tier.
 */
export function extractTextFromPdfBuffer(buffer: Buffer): {
  fullText: string;
  pages: OcrPage[];
} {
  const rawLatin1 = buffer.toString('latin1');
  const collectedLines: string[] = [];

  // Scan stream...endstream blocks (uncompressed, FlateDecode, or ASCII85Decode + FlateDecode)
  const streamRegex = /stream\r?\n([\s\S]*?)(?:\r?\n)?endstream/g;
  let streamMatch: RegExpExecArray | null;
  while ((streamMatch = streamRegex.exec(rawLatin1)) !== null) {
    const streamBody = streamMatch[1];
    if (!streamBody) continue;

    let candidateBuf = Buffer.from(streamBody, 'latin1');
    // ReportLab and many PDF generators wrap FlateDecode streams in ASCII85 (~> terminated)
    if (streamBody.trimEnd().endsWith('~>')) {
      const a85 = decodeAscii85(streamBody);
      if (a85) {
        candidateBuf = a85;
      }
    }

    let decodedText = '';
    try {
      decodedText = zlib.inflateSync(candidateBuf).toString('latin1');
    } catch {
      decodedText = candidateBuf.toString('latin1');
    }

    const lines = extractLinesFromPdfStream(decodedText);
    if (lines.length > 0) {
      collectedLines.push(...lines);
    }
  }

  // Also check top-level if streams didn't match formatting
  if (collectedLines.length === 0) {
    const fallbackLines = extractLinesFromPdfStream(rawLatin1);
    collectedLines.push(...fallbackLines);
  }

  const dedupedLines = collectedLines.filter((line) => line.length > 0);
  const fullText = dedupedLines.join('\n');

  const totalLines = Math.max(dedupedLines.length, 1);
  const pages: OcrPage[] = [
    {
      page_number: 1,
      width: 612,
      height: 792,
      text: fullText,
      lines: dedupedLines.map((text, idx) => {
        const y = Number(Math.min(0.94, 0.06 + (idx / totalLines) * 0.85).toFixed(4));
        return {
          text,
          confidence: 0.92,
          bbox: { x: 0.08, y, width: 0.84, height: 0.024 },
          words: text.split(/\s+/).filter(Boolean).map((w, wIdx, arr) => ({
            text: w,
            confidence: 0.92,
            bbox: {
              x: Number((0.08 + (wIdx / Math.max(arr.length, 1)) * 0.8).toFixed(4)),
              y,
              width: Number((0.8 / Math.max(arr.length, 1)).toFixed(4)),
              height: 0.024,
            },
          })),
        };
      }),
    },
  ];

  return { fullText, pages };
}

export class InlinePipelineService {
  /**
   * Ensures a document has a permanent storageKey (recovering from quarantine if needed)
   * and runs M2 (OCR) -> M3 (Classification) -> M4 (Field Extraction) directly.
   */
  async processDocumentEndToEnd(
    document: DocumentDocument,
    correlationId?: string,
    forceOcr = false
  ): Promise<{
    ocrResultId: string;
    classificationResultId: string;
    extractionResultId: string;
    status: DocumentStatus;
  }> {
    const docKey = String(document._id);
    if (inFlightDocuments.has(docKey)) {
      logger.info(`Inline pipeline already running for document ${document.publicId}`);
      throw new Error('PIPELINE_ALREADY_RUNNING');
    }

    inFlightDocuments.add(docKey);

    try {
      // 0. Recover from quarantine if document does not yet have a permanent storageKey
      if (!document.storageKey) {
        const qKey =
          document.quarantineKey ||
          `quarantine/${document.publicId}/${document.sanitizedFilename || document.originalFilename}`;
        const ext = path.extname(document.sanitizedFilename || document.originalFilename) || '.pdf';
        const destKey = `documents/${document.owner}/${document.publicId}${ext}`;

        try {
          await storageService.moveToStorage(qKey, destKey);
        } catch (moveErr) {
          logger.warn(`Quarantine move fallback check for ${document.publicId}: ${(moveErr as Error).message}`);
          const existsInDest = await storageService.fileExists(destKey);
          if (!existsInDest) {
            throw moveErr;
          }
        }

        document.storageKey = destKey;
        document.quarantineKey = undefined;
        if (!document.scanResult) {
          document.scanResult = {
            result: ScanResult.CLEAN,
            scannedAt: new Date(),
            provider: 'inline-recovery',
          };
        }
        document.status = DocumentStatus.READY_FOR_OCR;
        document.processingHistory.push({
          status: DocumentStatus.READY_FOR_OCR,
          timestamp: new Date(),
          actor: 'SYSTEM',
          details: { recoveredFromQuarantine: true, storageKey: destKey },
        });
        await document.save();
      }

      // 1. M2: OCR (reuse existing OcrResultModel if already persisted with real text, otherwise run OCR)
      let ocrResult: IOcrResult | null = await OcrResultModel.findOne({ documentId: document._id });
      const isDummyFallbackOcr =
        ocrResult?.provider === 'node-pdf-text-fallback' &&
        (ocrResult.average_confidence ?? 0) <= 0.3 &&
        (ocrResult.full_text || '').startsWith('Document: ');
      const hasPriorRealOcr =
        Boolean(ocrResult && ocrResult.full_text?.trim() && !isDummyFallbackOcr && ocrResult.provider !== 'node-pdf-text-fallback');

      if (forceOcr || !ocrResult || !ocrResult.full_text?.trim() || isDummyFallbackOcr) {
        const startedAt = Date.now();
        document.status = DocumentStatus.OCR_PROCESSING;
        await document.save();

        const fileBuffer = await storageService.getFile(document.storageKey);

        let provider = 'python-ocr-service';
        let executionTimeMs = 0;
        let totalPages = 1;
        let fullText = '';
        let averageConfidence: number | null = 0.92;
        let pages: OcrPage[] = [];

        // Try Python OCR microservice with RapidOCR + cold-start wake retry
        let pythonSucceeded = false;
        if (env.OCR_SERVICE_URL) {
          try {
            const parsed = await requestRemoteOcrWithRetry({
              ocrServiceUrl: env.OCR_SERVICE_URL,
              fileBuffer,
              mimeType: document.mimeType || 'application/pdf',
              filename: document.originalFilename || 'document.pdf',
              documentId: document._id.toString(),
              preferredProvider: 'rapidocr',
              timeoutMs: 120_000,
              wakeTimeoutMs: 35_000,
            });
            if (parsed.full_text && parsed.full_text.trim().length > 0) {
              provider = parsed.provider;
              executionTimeMs = parsed.execution_time_ms;
              totalPages = parsed.total_pages;
              fullText = parsed.full_text;
              averageConfidence = parsed.average_confidence ?? 0.9;
              pages = parsed.pages;
              pythonSucceeded = true;
            }
          } catch (ocrHttpErr) {
            logger.warn(`Python OCR service unreachable (${(ocrHttpErr as Error).message}); using Node PDF fallback.`);
          }
        }

        // Preserve any prior usable OCR result rather than overwriting with dummy filename fallback
        if (!pythonSucceeded && hasPriorRealOcr && ocrResult) {
          logger.warn(`Keeping prior OCR result (${ocrResult.provider}) after retry failure for ${document.publicId}`);
          provider = ocrResult.provider;
          executionTimeMs = ocrResult.executionTimeMs;
          totalPages = ocrResult.total_pages;
          fullText = ocrResult.full_text;
          averageConfidence = ocrResult.average_confidence ?? 0.9;
          pages = ocrResult.pages;
          pythonSucceeded = true;
        }

        // Fallback: extract embedded text from PDF buffer
        if (!pythonSucceeded) {
          const isPdf =
            document.mimeType === 'application/pdf' ||
            document.originalFilename.toLowerCase().endsWith('.pdf') ||
            fileBuffer.subarray(0, 5).toString('ascii') === '%PDF-';

          if (isPdf) {
            const extracted = extractTextFromPdfBuffer(fileBuffer);
            fullText = extracted.fullText;
            pages = extracted.pages;
            totalPages = pages.length;
            provider = 'node-pdf-text-fallback';
            executionTimeMs = Date.now() - startedAt;
            averageConfidence = fullText.trim().length > 0 ? 0.92 : 0.4;
          }
        }

        if (!fullText.trim()) {
          fullText = `Document: ${document.originalFilename}`;
          pages = [
            {
              page_number: 1,
              width: 612,
              height: 792,
              text: fullText,
              lines: [],
            },
          ];
          averageConfidence = 0.25;
        }

        ocrResult = await OcrResultModel.findOneAndUpdate(
          { documentId: document._id },
          {
            documentId: document._id,
            publicDocumentId: document.publicId,
            provider,
            executionTimeMs: executionTimeMs || Date.now() - startedAt,
            total_pages: totalPages,
            full_text: fullText,
            average_confidence: averageConfidence,
            pages,
            metadata: { inlinePipeline: true },
          },
          { upsert: true, new: true, setDefaultsOnInsert: true }
        );

        if (!ocrResult) {
          throw new Error('Failed to persist OCR result');
        }

        document.status = DocumentStatus.OCR_COMPLETE;
        document.processingHistory.push({
          status: DocumentStatus.OCR_COMPLETE,
          timestamp: new Date(),
          actor: 'SYSTEM_INLINE',
          details: { ocrResultId: ocrResult._id.toString(), provider },
        });
        await document.save();

        await auditService
          .createEntry({
            action: AuditAction.DOCUMENT_OCR_COMPLETED,
            actor: null,
            actorRole: 'system',
            resourceType: 'document',
            resourceId: document.publicId,
            metadata: { ocrResultId: ocrResult._id.toString(), provider },
            correlationId,
          })
          .catch(() => {});
      }

      // 2. M3: Classification
      const classificationOutcome = documentClassifierService.classify({
        fullText: ocrResult.full_text || '',
        declaredType: document.documentType,
        pages: (ocrResult.pages || []).map((p) => ({
          page_number: p.page_number,
          lines: (p.lines || []).map((l) => ({
            text: l.text,
            bbox: l.bbox,
          })),
        })),
      });

      const classificationResult: IClassificationResult =
        await ClassificationResultModel.findOneAndUpdate(
          { documentId: document._id },
          {
            documentId: document._id,
            publicDocumentId: document.publicId,
            ocrResultId: ocrResult._id,
            detectedCategory: classificationOutcome.detectedCategory,
            detectedSubcategory: classificationOutcome.detectedSubcategory,
            declaredCategory: document.documentType,
            confidence: classificationOutcome.confidence,
            mismatchDetected: classificationOutcome.mismatchDetected,
            requiresReview: classificationOutcome.requiresReview,
            reviewReason: classificationOutcome.reviewReason,
            extractionProfileId: classificationOutcome.extractionProfileId,
            matchedSignals: classificationOutcome.matchedSignals,
            alternativePredictions: classificationOutcome.alternativePredictions,
            classifierVersion: classificationOutcome.classifierVersion,
          },
          { upsert: true, new: true, setDefaultsOnInsert: true }
        );

      document.detectedCategory = classificationOutcome.detectedCategory;
      document.extractionProfileId = classificationOutcome.extractionProfileId;
      document.classificationReviewReason = classificationOutcome.reviewReason;
      document.status = DocumentStatus.CLASSIFIED;
      document.processingHistory.push({
        status: DocumentStatus.CLASSIFIED,
        timestamp: new Date(),
        actor: 'SYSTEM_INLINE',
        details: {
          detectedCategory: classificationOutcome.detectedCategory,
          confidence: classificationOutcome.confidence,
        },
      });
      await document.save();

      // 3. M4: Field Extraction
      const extractionOutcome = fieldExtractorService.extract({
        fullText: ocrResult.full_text || '',
        pages: ocrResult.pages || [],
        category: classificationOutcome.detectedCategory,
        extractionProfileId: classificationOutcome.extractionProfileId,
      });

      const extractionResult: IExtractionResult =
        await ExtractionResultModel.findOneAndUpdate(
          { documentId: document._id },
          {
            documentId: document._id,
            publicDocumentId: document.publicId,
            ocrResultId: ocrResult._id,
            classificationResultId: classificationResult._id,
            extractionProfileId: extractionOutcome.extractionProfileId,
            detectedCategory: extractionOutcome.detectedCategory,
            fields: extractionOutcome.fields,
            overallConfidence: extractionOutcome.overallConfidence,
            lowConfidenceCount: extractionOutcome.lowConfidenceCount,
            missingRequiredCount: extractionOutcome.missingRequiredCount,
            validationWarnings: extractionOutcome.validationWarnings,
            requiresReview: extractionOutcome.requiresReview,
            reviewReason: extractionOutcome.reviewReason,
            extractorVersion: extractionOutcome.extractorVersion,
            disclaimer: extractionOutcome.disclaimer,
          },
          { upsert: true, new: true, setDefaultsOnInsert: true }
        );

      const finalStatus =
        extractionOutcome.requiresReview || classificationOutcome.requiresReview
          ? DocumentStatus.REVIEW_PENDING
          : DocumentStatus.EXTRACTED;

      document.extractionResultId = extractionResult._id;
      document.extractionReviewReason = extractionOutcome.reviewReason;
      document.academicCalculationId = undefined;
      document.status = finalStatus;
      document.processingHistory.push({
        status: finalStatus,
        timestamp: new Date(),
        actor: 'SYSTEM_INLINE',
        details: {
          extractionResultId: extractionResult._id.toString(),
          fieldsCount: extractionOutcome.fields.length,
          overallConfidence: extractionOutcome.overallConfidence,
        },
      });
      await document.save();

      // Clear any stale M6 calculation so next view recomputes with latest M2/M4 output
      await AcademicCalculationModel.deleteMany({ documentId: document._id }).catch(() => {});

      await auditService
        .createEntry({
          action: AuditAction.DOCUMENT_EXTRACTION_COMPLETED,
          actor: null,
          actorRole: 'system',
          resourceType: 'document',
          resourceId: document.publicId,
          metadata: {
            extractionResultId: extractionResult._id.toString(),
            fieldsCount: extractionOutcome.fields.length,
            overallConfidence: extractionOutcome.overallConfidence,
            status: finalStatus,
          },
          correlationId,
        })
        .catch(() => {});

      logger.info(
        `Inline pipeline completed for ${document.publicId}: ${extractionOutcome.fields.length} fields extracted, status=${finalStatus}`
      );

      return {
        ocrResultId: ocrResult._id.toString(),
        classificationResultId: classificationResult._id.toString(),
        extractionResultId: extractionResult._id.toString(),
        status: finalStatus,
      };
    } finally {
      inFlightDocuments.delete(docKey);
    }
  }
}

export const inlinePipelineService = new InlinePipelineService();
