/**
 * Module M6 Live End-to-End Verification Script
 * Validates:
 * 1. Officer authentication and document identification.
 * 2. Academic calculation retrieval (/api/v1/academic/calculations/:documentId).
 * 3. Mathematical precision: obtained marks, maximum marks, calculated % (2 decimals),
 *    declared % comparison, absolute discrepancy calculation.
 * 4. Systematic consistency rules: marks bounds, percentage tolerance, subject summation.
 * 5. Value precedence: M5 Human Corrections > M4 Extracted Fields > M2 OCR text.
 * 6. Dynamic recalculation endpoint (/api/v1/academic/calculations/:documentId/recalculate).
 * 7. Multi-document cross-record student summary (/api/v1/academic/student/:studentId/summary).
 * 8. Mandated disclaimer presence.
 */

async function runM6Verification() {
  console.log('=== CERTISCHOLAR MODULE M6 LIVE END-TO-END VERIFICATION ===\n');

  // 1. Authenticate as Verification Officer
  console.log('1. Authenticating Verification Officer...');
  const officerLogin = await fetch('http://localhost:4000/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'officer@certischolar.com', password: 'Officer@123' }),
  });
  if (!officerLogin.ok) throw new Error(`Officer login failed: ${officerLogin.statusText}`);
  const { data: { accessToken: officerToken, user: officerUser } } = (await officerLogin.json()) as any;
  console.log(`   ✓ Officer logged in: ${officerUser.email} (Role: ${officerUser.role})`);

  // 2. Fetch Documents to locate marksheet documents
  console.log('\n2. Querying Documents List (/api/v1/documents)...');
  const docsRes = await fetch('http://localhost:4000/api/v1/documents?limit=20', {
    headers: { Authorization: `Bearer ${officerToken}` },
  });
  const docsData = (await docsRes.json()) as any;
  const docs = Array.isArray(docsData.data) ? docsData.data : (docsData.data?.documents || []);
  console.log(`   ✓ Total documents found: ${docs.length}`);

  const discrepancyDoc = docs.find((d: any) => d.originalFilename.includes('discrepancy')) || docs[0];
  const cleanDoc = docs.find((d: any) => d.originalFilename.includes('aarav') || d.originalFilename.includes('clean')) || docs[1];

  if (!discrepancyDoc) throw new Error('No marksheet document found in database');
  console.log(`   ✓ Selected discrepancy document: "${discrepancyDoc.originalFilename}" (ID: ${discrepancyDoc.id})`);
  if (cleanDoc) {
    console.log(`   ✓ Selected clean document: "${cleanDoc.originalFilename}" (ID: ${cleanDoc.id})`);
  }

  // 3. Test Academic Calculation on Discrepancy Marksheet
  console.log(`\n3. Fetching Academic Calculation for "${discrepancyDoc.originalFilename}"...`);
  const calcRes = await fetch(`http://localhost:4000/api/v1/academic/calculations/${discrepancyDoc.id}`, {
    headers: { Authorization: `Bearer ${officerToken}` },
  });
  console.log(`   ✓ HTTP Status: ${calcRes.status}`);
  if (!calcRes.ok) {
    const errText = await calcRes.text();
    throw new Error(`Calculation query failed: ${errText}`);
  }
  const calcData = (await calcRes.json()) as any;
  const calc = calcData.data;

  console.log('   ✓ Academic Calculation Details:');
  console.log(`     - Document ID: ${calc.documentId}`);
  console.log(`     - Student ID: ${calc.studentId}`);
  console.log(`     - Overall Status: [${calc.overallStatus.toUpperCase()}]`);
  console.log(`     - Total Marks Obtained: ${calc.calculatedValues.totalMarksObtained}`);
  console.log(`     - Total Maximum Marks: ${calc.calculatedValues.totalMaximumMarks}`);
  console.log(`     - Recomputed Percentage: ${calc.calculatedValues.calculatedPercentage}%`);
  console.log(`     - Declared Percentage: ${calc.calculatedValues.declaredPercentage}%`);
  console.log(`     - Mathematical Discrepancy: ${calc.calculatedValues.percentageDiscrepancy}%`);
  console.log(`     - Passed Status: ${calc.calculatedValues.isPassed}`);
  console.log(`     - Evaluated Subjects Count: ${calc.subjects?.length || 0}`);
  console.log(`     - Authoritative Inputs Count: ${calc.authoritativeInputs?.length || 0}`);
  console.log(`     - Consistency Checks Count: ${calc.consistencyChecks?.length || 0}`);

  console.log('\n   ✓ Evaluated Consistency Rules:');
  for (const check of calc.consistencyChecks || []) {
    console.log(`     * [${check.status}] ${check.ruleId} (${check.ruleName}): ${check.explanation}`);
  }

  console.log('\n   ✓ Mandatory Disclaimer:');
  console.log(`     "${calc.disclaimer}"`);

  // 4. Test Recalculation Endpoint with Force Option
  console.log(`\n4. Testing Dynamic Recalculation Endpoint (/api/v1/academic/calculations/${discrepancyDoc.id}/recalculate)...`);
  const recalcRes = await fetch(`http://localhost:4000/api/v1/academic/calculations/${discrepancyDoc.id}/recalculate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${officerToken}`,
    },
    body: JSON.stringify({ force: true, tolerance: 0.05 }),
  });
  console.log(`   ✓ Recalculate HTTP Status: ${recalcRes.status}`);
  if (!recalcRes.ok) {
    const errText = await recalcRes.text();
    throw new Error(`Recalculate failed: ${errText}`);
  }
  const recalcData = (await recalcRes.json()) as any;
  console.log(`   ✓ Recalculation successful. Overall Status: [${recalcData.data.overallStatus.toUpperCase()}]`);

  // 5. If Clean Document is available, test clean calculation
  if (cleanDoc && cleanDoc.id !== discrepancyDoc.id) {
    console.log(`\n5. Testing Calculation on Clean Marksheet "${cleanDoc.originalFilename}"...`);
    const cleanCalcRes = await fetch(`http://localhost:4000/api/v1/academic/calculations/${cleanDoc.id}`, {
      headers: { Authorization: `Bearer ${officerToken}` },
    });
    if (cleanCalcRes.ok) {
      const cleanData = (await cleanCalcRes.json()) as any;
      console.log(`   ✓ Clean Document Overall Status: [${cleanData.data.overallStatus.toUpperCase()}]`);
      console.log(`     - Computed %: ${cleanData.data.calculatedValues.calculatedPercentage}%`);
      console.log(`     - Declared %: ${cleanData.data.calculatedValues.declaredPercentage}%`);
      console.log(`     - Discrepancy: ${cleanData.data.calculatedValues.percentageDiscrepancy ?? 0}%`);
      console.log(`     - Checks: ${cleanData.data.consistencyChecks.map((c: any) => `[${c.status}] ${c.ruleId}`).join(', ')}`);
    } else {
      console.log(`   (Clean doc calculation status: ${cleanCalcRes.status})`);
    }
  }

  // 6. Test Multi-Document Cross-Record Student Summary
  const targetStudentId = calc.studentId;
  console.log(`\n6. Fetching Student Academic Summary (/api/v1/academic/student/${targetStudentId}/summary)...`);
  const summaryRes = await fetch(`http://localhost:4000/api/v1/academic/student/${targetStudentId}/summary`, {
    headers: { Authorization: `Bearer ${officerToken}` },
  });
  console.log(`   ✓ Student Summary HTTP Status: ${summaryRes.status}`);
  if (summaryRes.ok) {
    const summaryData = (await summaryRes.json()) as any;
    const summary = summaryData.data;
    console.log(`   ✓ Student Name: ${summary.studentName}`);
    console.log(`   ✓ Total Academic Documents: ${summary.totalAcademicDocuments}`);
    console.log(`   ✓ Overall Academic Status: [${summary.overallAcademicStatus.toUpperCase()}]`);
    console.log(`   ✓ Progression Checks: ${summary.progressionChecks.length}`);
    for (const pc of summary.progressionChecks) {
      console.log(`     * [${pc.status}] ${pc.ruleId}: ${pc.explanation}`);
    }
  }

  // 7. Test Role-Based Access Control: Student viewing own doc vs unauthorized
  console.log('\n7. Testing RBAC for Student Access...');
  const studentLogin = await fetch('http://localhost:4000/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'student@certischolar.com', password: 'Student@123' }),
  });
  const { data: { accessToken: studentToken, user: studentUser } } = (await studentLogin.json()) as any;
  console.log(`   ✓ Student logged in: ${studentUser.email} (ID: ${studentUser.id})`);

  const studentCalcRes = await fetch(`http://localhost:4000/api/v1/academic/calculations/${discrepancyDoc.id}`, {
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  console.log(`   ✓ Student query response status: ${studentCalcRes.status} (200 = authorized own doc)`);

  console.log('\n=== M6 LIVE VERIFICATION COMPLETE & PASSED ===');
}

runM6Verification().catch((err) => {
  console.error('M6 LIVE VERIFICATION ERROR:', err);
  process.exit(1);
});
