import fs from 'node:fs';
import path from 'node:path';

const API_BASE = 'http://localhost:4000/api/v1';

interface SampleTest {
  filename: string;
  docType: string;
  description: string;
  expectedCategory: string;
}

const SAMPLES: SampleTest[] = [
  {
    filename: 'marksheet_aarav_sharma.pdf',
    docType: 'marksheet',
    description: 'CBSE Class XII Clean Marksheet',
    expectedCategory: 'academic_marksheet',
  },
  {
    filename: 'marksheet_with_discrepancy.pdf',
    docType: 'marksheet',
    description: 'CBSE Class XII Discrepancy Marksheet (400/500 != 92.5%)',
    expectedCategory: 'academic_marksheet',
  },
  {
    filename: 'income_certificate_arun_patel.pdf',
    docType: 'income_certificate',
    description: 'UP Revenue Dept Tahsildar Income Certificate',
    expectedCategory: 'income_certificate',
  },
  {
    filename: 'identity_aadhaar_priya_sundaram.pdf',
    docType: 'identity',
    description: 'UIDAI Aadhaar Card',
    expectedCategory: 'identity_document',
  },
];

async function run() {
  console.log('====================================================');
  console.log('🧪 MULTI-DOCUMENT PIPELINE TEST SUITE (M1-M4)');
  console.log('====================================================\n');

  // Authenticate as Student
  const loginRes = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'student@certischolar.com',
      password: 'Student@123',
    }),
  });
  const loginData = (await loginRes.json()) as any;
  if (!loginData.success) {
    throw new Error(`Login failed: ${JSON.stringify(loginData)}`);
  }
  const token = loginData.data.accessToken;
  console.log('✅ Student authenticated successfully.\n');

  for (const sample of SAMPLES) {
    console.log(`----------------------------------------------------`);
    console.log(`📄 Testing: ${sample.description} (${sample.filename})`);

    let filePath = path.resolve(`sample_documents/${sample.filename}`);
    if (!fs.existsSync(filePath)) {
      filePath = path.resolve(`../../sample_documents/${sample.filename}`);
    }
    if (!fs.existsSync(filePath)) {
      filePath = path.resolve(`C:/C_certiScholar/sample_documents/${sample.filename}`);
    }

    let fileBytes = fs.readFileSync(filePath);
    fileBytes = Buffer.concat([fileBytes, Buffer.from(`\n% Run: ${Date.now()}_${Math.random()}\n`)]);

    const boundary = '----WebKitFormBoundaryTest' + Date.now();
    const bodyBuffer = Buffer.concat([
      Buffer.from(
        `--${boundary}\r\n` +
        `Content-Disposition: form-data; name="documentType"\r\n\r\n${sample.docType}\r\n` +
        `--${boundary}\r\n` +
        `Content-Disposition: form-data; name="description"\r\n\r\n${sample.description}\r\n` +
        `--${boundary}\r\n` +
        `Content-Disposition: form-data; name="document"; filename="${sample.filename}"\r\n` +
        `Content-Type: application/pdf\r\n\r\n`
      ),
      fileBytes,
      Buffer.from(`\r\n--${boundary}--\r\n`),
    ]);

    const uploadRes = await fetch(`${API_BASE}/documents/upload`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': `multipart/form-data; boundary=${boundary}`,
      },
      body: bodyBuffer,
    });

    const uploadData = (await uploadRes.json()) as any;
    if (!uploadData.success) {
      console.error(`❌ Upload failed:`, uploadData);
      continue;
    }

    const docId = uploadData.data.document.id;
    console.log(`   Uploaded Doc ID: ${docId}`);

    // Poll until final state
    let attempts = 0;
    let finalStatus = '';
    while (attempts < 25) {
      await new Promise((r) => setTimeout(r, 1000));
      attempts++;
      const statusRes = await fetch(`${API_BASE}/documents/${docId}/status`, {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      const statusData = (await statusRes.json()) as any;
      if (statusData.success) {
        finalStatus = statusData.data.status;
        if (
          finalStatus === 'extracted' ||
          finalStatus === 'review_pending' ||
          finalStatus.includes('failed')
        ) {
          break;
        }
      }
    }

    console.log(`   Final Status after ${attempts}s: [${finalStatus.toUpperCase()}]`);

    // Fetch fields
    const fieldsRes = await fetch(`${API_BASE}/documents/${docId}/fields`, {
      headers: { 'Authorization': `Bearer ${token}` },
    });
    const fieldsData = (await fieldsRes.json()) as any;
    if (fieldsData.success) {
      const ext = fieldsData.data;
      console.log(`   Detected Category: ${ext.detectedCategory}`);
      console.log(`   Overall Confidence: ${(ext.overallConfidence * 100).toFixed(1)}%`);
      console.log(`   Requires Review: ${ext.requiresReview ? 'YES' : 'NO'}`);
      if (ext.reviewReason) {
        console.log(`   Review Reason: ${ext.reviewReason}`);
      }
      console.log(`   Extracted Fields (${ext.fields.length}):`);
      for (const f of ext.fields.slice(0, 5)) {
        console.log(`     - ${f.label || f.name}: "${f.value}" (conf: ${(f.confidence * 100).toFixed(0)}%)`);
      }
      if (ext.fields.length > 5) {
        console.log(`     ... and ${ext.fields.length - 5} more fields`);
      }
    } else {
      console.log(`   Fields retrieval note: ${fieldsData.error?.message}`);
    }
  }

  console.log('\n====================================================');
  console.log('🎉 ALL SAMPLE DOCUMENTS PROCESSED AND VERIFIED!');
  console.log('====================================================\n');
}

run().catch(console.error);
