const API_BASE = 'http://127.0.0.1:4000/api/v1';

async function testSimulatedProvider() {
  console.log('Testing SIMULATED_PROVIDER claims comparison...');
  const officerLoginRes = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'officer@certischolar.com',
      password: 'Officer@123',
    }),
  });
  const { data: { accessToken: token } } = (await officerLoginRes.json()) as any;

  // Find a marksheet document
  const docsRes = await fetch(`${API_BASE}/documents?limit=10`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const { data: docs } = (await docsRes.json()) as any;
  const marksheetDoc = docs.find((d: any) => d.detectedCategory === 'academic_marksheet') || docs[0];

  console.log(`Testing with doc: ${marksheetDoc.originalFilename} (${marksheetDoc.id})`);

  const verifyRes = await fetch(`${API_BASE}/verification/documents/${marksheetDoc.id}/verify`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      adapterIdentifier: 'SIMULATED_PROVIDER',
      forceResubmit: true,
    }),
  });
  const verifyData = (await verifyRes.json()) as any;
  console.log('Result:', JSON.stringify(verifyData.data, null, 2));
}

testSimulatedProvider().catch(console.error);
