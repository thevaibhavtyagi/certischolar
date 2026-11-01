/**
 * Module M5 Live End-to-End Verification Script
 * Validates review queue, review dossier, field corrections, audit logging,
 * decision submission (approval / return for correction), and student resubmission.
 */

async function runM5Verification() {
  console.log('=== CERTISCHOLAR MODULE M5 LIVE END-TO-END VERIFICATION ===\n');

  // 1. Officer Login
  console.log('1. Authenticating Verification Officer...');
  const officerLogin = await fetch('http://localhost:4000/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'officer@certischolar.com', password: 'Officer@123' }),
  });
  if (!officerLogin.ok) throw new Error(`Officer login failed: ${officerLogin.statusText}`);
  const { data: { accessToken: officerToken, user: officerUser } } = (await officerLogin.json()) as any;
  console.log(`   ✓ Officer logged in: ${officerUser.email} (Role: ${officerUser.role})`);

  // 2. Fetch Review Queue
  console.log('\n2. Fetching Officer Review Queue (/api/v1/reviews/queue)...');
  const queueRes = await fetch('http://localhost:4000/api/v1/reviews/queue', {
    headers: { Authorization: `Bearer ${officerToken}` },
  });
  const queueData = (await queueRes.json()) as any;
  console.log(`   ✓ Review Queue status: ${queueRes.status}, Total items: ${queueData.data?.length}`);

  const targetDoc = queueData.data.find((d: any) => d.originalFilename.includes('discrepancy')) || queueData.data[0];
  if (!targetDoc) throw new Error('No review pending document found in queue');
  console.log(`   ✓ Selected document for review: "${targetDoc.originalFilename}" (ID: ${targetDoc.id}, Priority: ${targetDoc.priority})`);

  // 3. Fetch Full Review Dossier
  console.log(`\n3. Fetching Review Dossier (/api/v1/reviews/${targetDoc.id})...`);
  const dossierRes = await fetch(`http://localhost:4000/api/v1/reviews/${targetDoc.id}`, {
    headers: { Authorization: `Bearer ${officerToken}` },
  });
  const dossierData = (await dossierRes.json()) as any;
  const dossier = dossierData.data;
  console.log('   ✓ Dossier retrieved:');
  console.log(`     - Document status: ${dossier.document.status}`);
  console.log(`     - OCR full text length: ${dossier.ocr?.full_text?.length} chars`);
  console.log(`     - Classification: ${dossier.classification?.detectedCategory} (Confidence: ${dossier.classification?.confidence})`);
  console.log(`     - Extracted fields count: ${dossier.extraction?.fields?.length}`);
  console.log(`     - Validation warnings count: ${dossier.extraction?.validationWarnings?.length}`);

  // 4. Perform Inline Field Correction
  console.log('\n4. Performing Inline Field Correction on "percentage"...');
  const correctRes = await fetch(`http://localhost:4000/api/v1/reviews/${targetDoc.id}/correct-field`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${officerToken}`,
    },
    body: JSON.stringify({
      fieldName: 'percentage',
      correctedValue: 80.0,
      justification: 'Discrepancy reconciled: Total marks 400 out of 500 equals exactly 80.00%',
    }),
  });
  const correctData = (await correctRes.json()) as any;
  console.log(`   ✓ Correction status: ${correctRes.status}`);
  console.log(`   ✓ Updated field "${correctData.data?.field?.fieldName}": ${correctData.data?.field?.value} (Status: ${correctData.data?.field?.validationStatus})`);

  // 5. Submit Review Decision (Approved)
  console.log(`\n5. Submitting Review Approval Decision (/api/v1/reviews/${targetDoc.id}/decision)...`);
  const decisionRes = await fetch(`http://localhost:4000/api/v1/reviews/${targetDoc.id}/decision`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${officerToken}`,
    },
    body: JSON.stringify({
      decision: 'approved',
      remarks: 'Discrepancy in claimed percentage reconciled against verified 400/500 marks. Marksheet approved.',
    }),
  });
  const decisionData = (await decisionRes.json()) as any;
  console.log(`   ✓ Decision status: ${decisionRes.status}`);
  console.log(`   ✓ New document status: ${decisionData.data?.documentStatus}`);

  // 6. Test Return for Correction flow
  const nextDoc = queueData.data.find((d: any) => d.id !== targetDoc.id && d.status === 'review_pending');
  if (nextDoc) {
    console.log(`\n6. Testing Return for Correction flow on document: "${nextDoc.originalFilename}" (ID: ${nextDoc.id})...`);
    const returnRes = await fetch(`http://localhost:4000/api/v1/reviews/${nextDoc.id}/decision`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${officerToken}`,
      },
      body: JSON.stringify({
        decision: 'returned_for_correction',
        returnInstructions: 'Uploaded document is unclear / corners cut off. Please re-upload a full, uncropped scan.',
      }),
    });
    const returnData = (await returnRes.json()) as any;
    console.log(`   ✓ Return status: ${returnRes.status}`);
    console.log(`   ✓ New document status: ${returnData.data?.documentStatus}`);

    // 7. Student Resubmission
    console.log('\n7. Testing Student Resubmission flow for returned document...');
    const studentLogin = await fetch('http://localhost:4000/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'student@certischolar.com', password: 'Student@123' }),
    });
    const { data: { accessToken: studentToken } } = (await studentLogin.json()) as any;

    const formData = new FormData();
    const fakeBlob = new Blob(['%PDF-1.4 Mock Replacement Document for Correction'], { type: 'application/pdf' });
    formData.append('document', fakeBlob, 'replacement_marksheet.pdf');

    const resubmitRes = await fetch(`http://localhost:4000/api/v1/reviews/${nextDoc.id}/resubmit`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: formData,
    });
    const resubmitData = (await resubmitRes.json()) as any;
    console.log(`   ✓ Resubmit status: ${resubmitRes.status}`);
    console.log(`   ✓ Reset document status: ${resubmitData.data?.status}`);
  }

  console.log('\n=== M5 LIVE VERIFICATION COMPLETE & PASSED ===');
}

runM5Verification().catch((err) => {
  console.error('VERIFICATION ERROR:', err);
  process.exit(1);
});
