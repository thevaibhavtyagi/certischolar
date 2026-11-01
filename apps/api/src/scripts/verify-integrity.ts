import mongoose from 'mongoose';
import { DocumentModel } from '../models/document.model.js';
import { OcrResultModel } from '../models/ocr-result.model.js';
import { ClassificationResultModel } from '../models/classification-result.model.js';
import { ExtractionResultModel } from '../models/extraction-result.model.js';
import { storageService } from '../services/storage.service.js';

async function verify() {
  await mongoose.connect('mongodb://localhost:27017/certischolar');
  const docs = await DocumentModel.find({}).sort({ createdAt: -1 }).limit(10);
  console.log(`\n=== VERIFYING ${docs.length} DOCUMENTS IN DATABASE ===`);
  for (const d of docs) {
    const ocr = await OcrResultModel.findOne({ documentId: d._id });
    const cls = await ClassificationResultModel.findOne({ documentId: d._id });
    const ext = await ExtractionResultModel.findOne({ documentId: d._id });
    const fileExists = d.storageKey ? await storageService.fileExists(d.storageKey) : false;
    console.log({
      id: d._id.toString(),
      publicId: d.publicId,
      filename: d.originalFilename,
      status: d.status,
      hasOcr: Boolean(ocr),
      ocrTextLen: ocr?.full_text?.length || 0,
      hasCls: Boolean(cls),
      category: cls?.detectedCategory,
      hasExt: Boolean(ext),
      fieldsCount: ext?.fields?.length || 0,
      fileExistsInStorage: fileExists,
      storageKey: d.storageKey,
    });
  }
  await mongoose.disconnect();
}

verify().catch(console.error);
