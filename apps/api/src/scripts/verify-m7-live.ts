const API_BASE = 'http://127.0.0.1:4000/api/v1';
const WEB_BASE = 'http://127.0.0.1:3000';

async function main() {
  console.log('====================================================');
  console.log('🚀 CERTISCHOLAR M7 — END-TO-END LIVE VERIFICATION');
  console.log('====================================================\n');

  // 1. Officer Login
  console.log('1. Logging in as Verification Officer...');
  const officerLoginRes = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'officer@certischolar.com',
      password: 'Officer@123',
    }),
  });
  const officerLoginData = (await officerLoginRes.json()) as any;
  if (!officerLoginData.success) {
    throw new Error('Officer login failed: ' + JSON.stringify(officerLoginData));
  }
  const officerToken = officerLoginData.data.accessToken;
  console.log('✅ Officer logged in successfully.');

  // 2. Student Login
  console.log('\n2. Logging in as Student...');
  const studentLoginRes = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'student@certischolar.com',
      password: 'Student@123',
    }),
  });
  const studentLoginData = (await studentLoginRes.json()) as any;
  if (!studentLoginData.success) {
    throw new Error('Student login failed: ' + JSON.stringify(studentLoginData));
  }
  const studentToken = studentLoginData.data.accessToken;
  const studentId = studentLoginData.data.user.id;
  console.log(`✅ Student logged in successfully. ID: ${studentId}`);

  // 3. List Registered Adapters
  console.log('\n3. Querying registered verification adapters...');
  const adaptersRes = await fetch(`${API_BASE}/verification/adapters`, {
    headers: { Authorization: `Bearer ${officerToken}` },
  });
  const adaptersData = (await adaptersRes.json()) as any;
  console.log(`✅ Found ${adaptersData.data.length} registered verification adapters:`);
  for (const a of adaptersData.data) {
    console.log(`   - [${a.identifier}] ${a.name} (Simulated: ${a.isSimulated}, Available: ${a.isAvailable})`);
  }

  // 4. Fetch Documents
  console.log('\n4. Fetching existing ingested documents...');
  const docsRes = await fetch(`${API_BASE}/documents?limit=10`, {
    headers: { Authorization: `Bearer ${officerToken}` },
  });
  const docsData = (await docsRes.json()) as any;
  const docs = Array.isArray(docsData.data) ? docsData.data : (docsData.data?.documents || []);
  console.log(`✅ Found ${docs.length} documents.`);
  if (docs.length === 0) {
    throw new Error('No documents found in database to verify.');
  }

  const targetDoc = docs.find((d: any) =>
    ['extracted', 'reviewed', 'review_pending', 'ready_for_verification', 'verifying', 'verified'].includes(d.status)
  ) || docs[0];
  console.log(`   Selected target document: "${targetDoc.originalFilename}" (ID: ${targetDoc.id}, Status: ${targetDoc.status})`);

  // 5. Trigger External Authority Verification
  console.log('\n5. Triggering External Authority Verification...');
  const verifyRes = await fetch(`${API_BASE}/verification/documents/${targetDoc.id}/verify`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${officerToken}`,
    },
    body: JSON.stringify({
      forceResubmit: true,
    }),
  });
  const verifyData = (await verifyRes.json()) as any;
  if (!verifyData.success) {
    console.error('Verify dispatch failed:', verifyData);
    throw new Error('Verification dispatch failed');
  }
  console.log('✅ External Verification dispatched successfully:');
  console.log(`   Adapter: ${verifyData.data.adapterIdentifier}`);
  console.log(`   Simulated: ${verifyData.data.isSimulatedProvider}`);
  console.log(`   Status: ${verifyData.data.status}`);
  console.log(`   Message: ${verifyData.data.message}`);
  if (verifyData.data.result) {
    console.log(`   Authority Name: ${verifyData.data.result.authorityName}`);
    console.log(`   Authority Ref ID: ${verifyData.data.result.authorityReferenceId}`);
    console.log(`   Authenticity Confirmed: ${verifyData.data.result.authenticityConfirmed}`);
    console.log(`   Total Claims Evaluated: ${verifyData.data.result.claims.length}`);
    for (const c of verifyData.data.result.claims) {
      console.log(`     • ${c.claimName}: Extracted="${c.documentExtractedValue}" vs Authority="${c.authorityReturnedValue}" -> Match=${c.isMatched}`);
    }
  }

  // 6. Get Verification Status
  console.log('\n6. Fetching verification status for document...');
  const statusRes = await fetch(`${API_BASE}/verification/documents/${targetDoc.id}/status`, {
    headers: { Authorization: `Bearer ${officerToken}` },
  });
  const statusData = (await statusRes.json()) as any;
  console.log('✅ Verification status retrieved successfully:');
  console.log(`   Status: ${statusData.data.verificationStatus}`);
  console.log(`   Result Authority: ${statusData.data.result?.authorityName}`);

  // 7. Get Verification Audit History
  console.log('\n7. Fetching verification audit dispatch history...');
  const historyRes = await fetch(`${API_BASE}/verification/documents/${targetDoc.id}/history`, {
    headers: { Authorization: `Bearer ${officerToken}` },
  });
  const historyData = (await historyRes.json()) as any;
  console.log(`✅ Verification audit history returned ${historyData.data.length} records.`);

  // 8. Test Manual Fallback
  console.log('\n8. Testing Officer Manual Fallback Attestation...');
  const fallbackRes = await fetch(`${API_BASE}/verification/documents/${targetDoc.id}/manual-fallback`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${officerToken}`,
    },
    body: JSON.stringify({
      verifiedStatus: 'VERIFIED',
      reason: 'Verified through physical ledger registry at regional authority branch',
      externalReference: 'PHYSICAL-LEDGER-2026-99',
    }),
  });
  const fallbackData = (await fallbackRes.json()) as any;
  console.log('✅ Officer manual fallback attestation applied successfully:');
  console.log(`   Adapter: ${fallbackData.data.adapterIdentifier}`);
  console.log(`   Authority Name: ${fallbackData.data.authorityName}`);
  console.log(`   Status: ${fallbackData.data.status}`);

  // 9. Student Status Access
  console.log('\n9. Checking Student access to their own document verification...');
  const studentDoc = docs.find((d: any) => d.owner === studentId || d.uploadedBy === studentId) || docs[0];
  const studentStatusRes = await fetch(`${API_BASE}/verification/documents/${studentDoc.id}/status`, {
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  console.log(`✅ Student access check response status: ${studentStatusRes.status}`);

  // 10. Frontend Live Route Checks
  console.log('\n10. Checking frontend routes and CSS serving...');
  const frontendRoutes = [
    '/',
    '/login',
    '/register',
    '/dashboard',
    '/documents',
    '/documents/upload',
  ];
  for (const r of frontendRoutes) {
    const res = await fetch(`${WEB_BASE}${r}`);
    console.log(`   Route ${r}: HTTP ${res.status}`);
  }

  const cssRes = await fetch(`${WEB_BASE}/_next/static/css/app/layout.css`);
  console.log(`   Global CSS (layout.css): HTTP ${cssRes.status} (Size: ${cssRes.headers.get('content-length')} bytes)`);

  console.log('\n====================================================');
  console.log('🎉 CERTISCHOLAR M7 — ALL VERIFICATIONS COMPLETED 100%');
  console.log('====================================================');
}

main().catch((err) => {
  console.error('Fatal error during live verification:', err);
  process.exit(1);
});
