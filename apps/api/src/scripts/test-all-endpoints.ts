import mongoose from 'mongoose';
import { DocumentModel } from '../models/document.model.js';
import { ocrService } from '../services/ocr.service.js';
import { classificationService } from '../services/classification.service.js';
import { extractionService } from '../services/extraction.service.js';
import { documentService } from '../services/document.service.js';
import { User } from '../models/user.model.js';
import { UserRole } from '@certischolar/shared';

async function testAll() {
  await mongoose.connect('mongodb://localhost:27017/certischolar');

  const student = await User.findOne({ role: UserRole.STUDENT });
  const officer = await User.findOne({ role: UserRole.VERIFICATION_OFFICER });
  const admin = await User.findOne({ role: UserRole.ADMIN });

  if (!student || !officer || !admin) {
    throw new Error('Seed users not found in database');
  }

  console.log('✅ Found seed users:');
  console.log(` • Student: ${student.email} (${student._id})`);
  console.log(` • Officer: ${officer.email} (${officer._id})`);
  console.log(` • Admin:   ${admin.email} (${admin._id})`);

  const documents = await DocumentModel.find({
    status: { $in: ['extracted', 'review_pending'] },
  }).limit(3);

  console.log(`\n✅ Testing ${documents.length} processed sample documents:`);

  for (const doc of documents) {
    console.log(`\n--- Testing Document: ${doc.originalFilename} (${doc.publicId}) ---`);

    // 1. OCR Result test
    try {
      const ocr = await ocrService.getOcrResult(doc.publicId, String(student._id), UserRole.STUDENT);
      console.log(` [OCR] Success! Provider: ${ocr.provider}, Text length: ${ocr.full_text?.length}, Pages: ${ocr.pages?.length}`);
    } catch (err: any) {
      console.error(` [OCR] Failed:`, err.message);
    }

    // 2. Classification Result test
    try {
      const cls = await classificationService.getClassificationResult(doc.publicId, String(student._id), UserRole.STUDENT);
      console.log(` [Classification] Success! Category: ${cls.detectedCategory}, Confidence: ${cls.confidence * 100}%, Signals: ${cls.matchedSignals?.length}`);
    } catch (err: any) {
      console.error(` [Classification] Failed:`, err.message);
    }

    // 3. Extraction Result test
    try {
      const ext = await extractionService.getExtractedFields(doc.publicId, String(student._id), UserRole.STUDENT);
      console.log(` [Extraction] Success! RequiresReview: ${ext.requiresReview}, Fields count: ${ext.fields?.length}`);
    } catch (err: any) {
      console.error(` [Extraction] Failed:`, err.message);
    }

    // 4. Access (View & Download) test
    try {
      const viewAccess = await documentService.requestAccess(doc.publicId, student, 'view');
      const dlAccess = await documentService.requestAccess(doc.publicId, student, 'download');
      console.log(` [Access] View URL: ${viewAccess.url.substring(0, 80)}...`);
      console.log(` [Access] Download URL: ${dlAccess.url.substring(0, 80)}...`);

      // Test real HTTP request against the Express server
      const httpRes = await fetch(viewAccess.url);
      console.log(` [HTTP File Access] Status: ${httpRes.status}, Content-Type: ${httpRes.headers.get('content-type')}, Content-Disposition: ${httpRes.headers.get('content-disposition')}`);
      const fileBytes = await httpRes.arrayBuffer();
      console.log(` [HTTP File Access] Received ${fileBytes.byteLength} bytes`);
    } catch (err: any) {
      console.error(` [Access] Failed:`, err.message);
    }
  }

  await mongoose.disconnect();
}

testAll().catch(console.error);
