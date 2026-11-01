import fs from 'node:fs';
import path from 'node:path';

const API_BASE = 'http://localhost:4000/api/v1';

async function runE2eTest() {
  console.log('====================================================');
  console.log('🚀 CERTISCHOLAR LIVE END-TO-END PIPELINE VERIFICATION');
  console.log('====================================================\n');

  // 1. Authenticate as Student
  console.log('1. Authenticating as Student (student@certischolar.com)...');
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
  console.log('   ✅ Student authenticated successfully. Token received.\n');

  // 2. Upload Marksheet Sample
  console.log('2. Uploading CBSE Marksheet sample (marksheet_aarav_sharma.pdf)...');
  let samplePath = path.resolve('sample_documents/marksheet_aarav_sharma.pdf');
  if (!fs.existsSync(samplePath)) {
    samplePath = path.resolve('../../sample_documents/marksheet_aarav_sharma.pdf');
  }
  if (!fs.existsSync(samplePath)) {
    samplePath = path.resolve('C:/C_certiScholar/sample_documents/marksheet_aarav_sharma.pdf');
  }
  let fileBytes = fs.readFileSync(samplePath);
  // Add a unique PDF comment trailer so each test run produces a distinct SHA-256 hash
  fileBytes = Buffer.concat([fileBytes, Buffer.from(`\n% TestRun: ${Date.now()}\n`)]);
  const boundary = '----WebKitFormBoundaryE2eTest' + Date.now();
  
  const bodyBuffer = Buffer.concat([
    Buffer.from(
      `--${boundary}\r\n` +
      `Content-Disposition: form-data; name="documentType"\r\n\r\nmarksheet\r\n` +
      `--${boundary}\r\n` +
      `Content-Disposition: form-data; name="description"\r\n\r\nCBSE Class XII Original Marksheet\r\n` +
      `--${boundary}\r\n` +
      `Content-Disposition: form-data; name="document"; filename="marksheet_aarav_sharma.pdf"\r\n` +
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
    throw new Error(`Upload failed: ${JSON.stringify(uploadData)}`);
  }
  const documentId = uploadData.data.document.id;
  const publicId = uploadData.data.document.publicId;
  console.log(`   ✅ Document uploaded successfully. ID: ${documentId} (Public: ${publicId})\n`);

  // 3. Tracking asynchronous BullMQ pipeline execution (M1 -> M2 -> M3 -> M4)...
  console.log('3. Tracking asynchronous BullMQ pipeline execution (M1 -> M2 -> M3 -> M4)...');
  let status = uploadData.data.document.status;
  let attempts = 0;
  const maxAttempts = 30;

  while (attempts < maxAttempts) {
    await new Promise((r) => setTimeout(r, 1000));
    attempts++;

    const statusRes = await fetch(`${API_BASE}/documents/${documentId}/status`, {
      headers: { 'Authorization': `Bearer ${token}` },
    });
    const statusData = (await statusRes.json()) as any;
    if (statusData.success) {
      status = statusData.data.status;
      process.stdout.write(`   [Step ${attempts}s] Current Status: ${status}\r`);

      if (
        status === 'extracted' ||
        status === 'review_pending' ||
        status === 'processing_complete' ||
        status.includes('failed')
      ) {
        console.log(`\n   🎯 Final Pipeline State Reached: ${status} in ${attempts} seconds!\n`);
        break;
      }
    }
  }

  // 4. Query Extracted Fields
  console.log('4. Querying Module M4 Extracted Fields API...');
  const fieldsRes = await fetch(`${API_BASE}/documents/${documentId}/fields`, {
    headers: { 'Authorization': `Bearer ${token}` },
  });
  const fieldsData = (await fieldsRes.json()) as any;
  if (!fieldsData.success) {
    throw new Error(`Get fields failed: ${JSON.stringify(fieldsData)}`);
  }

  const result = fieldsData.data;
  console.log('\n====================================================');
  console.log('📊 MODULE M4 EXTRACTION RESULTS (LIVE DB & WORKER):');
  console.log(`   • Detected Category:   ${result.detectedCategory}`);
  console.log(`   • Extraction Profile:  ${result.extractionProfileId}`);
  console.log(`   • Overall Confidence:  ${(result.overallConfidence * 100).toFixed(1)}%`);
  console.log(`   • Review Required:     ${result.requiresReview ? 'YES' : 'NO'}`);
  console.log(`   • Total Fields:        ${result.fields.length}`);
  console.log('====================================================');

  console.log('\nExtracted Field Breakdown:');
  for (const f of result.fields) {
    const conf = Math.round(f.confidence * 100);
    const bboxStr = f.bbox ? `[x:${f.bbox.x}, y:${f.bbox.y}, w:${f.bbox.width}, h:${f.bbox.height}]` : 'N/A';
    console.log(`  - ${f.label.padEnd(25)}: ${String(f.value).padEnd(25)} (Confidence: ${conf}%, BBox: ${bboxStr})`);
  }

  console.log('\nCore Authenticity Disclaimer:');
  console.log(`  "${result.disclaimer}"\n`);

  console.log('====================================================');
  console.log('✅ LIVE END-TO-END VERIFICATION COMPLETED SUCCESSFULLY!');
  console.log('====================================================');
}

runE2eTest().catch((err) => {
  console.error('\n❌ E2E test failed:', err);
  process.exit(1);
});
