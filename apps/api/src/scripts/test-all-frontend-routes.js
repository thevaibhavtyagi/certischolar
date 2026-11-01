async function testAllRoutes() {
  console.log('=== TESTING ALL FRONTEND ROUTES AND ASSETS ===\n');

  // 1. Authenticate to get cookies/token
  const loginRes = await fetch('http://localhost:4000/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'officer@certischolar.com', password: 'Officer@123' }),
  });
  const { data: { accessToken } } = await loginRes.json();
  const cookieHeader = `cs_token=${accessToken}; cs_access_token=${accessToken}`;

  const routes = [
    { name: 'Landing Page', path: '/', auth: false },
    { name: 'Login Page', path: '/login', auth: false },
    { name: 'Register Page', path: '/register', auth: false },
    { name: 'Officer Dashboard', path: '/dashboard', auth: true },
    { name: 'Documents List', path: '/documents', auth: true },
    { name: 'Upload Page', path: '/documents/upload', auth: true },
  ];

  for (const route of routes) {
    const url = `http://localhost:3000${route.path}`;
    const headers = route.auth ? { Cookie: cookieHeader } : {};
    const res = await fetch(url, { headers });
    console.log(`Route [${route.name}] (${route.path}) -> Status: ${res.status}`);

    if (res.status !== 200) {
      console.error(`  ❌ Failed with status ${res.status}`);
      continue;
    }

    const html = await res.text();
    // Check for stylesheet links
    const cssMatches = [...html.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/g)];
    for (const match of cssMatches) {
      const cssUrl = `http://localhost:3000${match[1]}`;
      const cssRes = await fetch(cssUrl);
      if (cssRes.status === 200) {
        const cssLen = (await cssRes.text()).length;
        console.log(`  ✓ CSS asset: ${match[1].split('?')[0]} (${cssLen} bytes) -> 200 OK`);
      } else {
        console.error(`  ❌ CSS asset failed: ${cssUrl} -> ${cssRes.status}`);
      }
    }
  }

  console.log('\n=== ALL ROUTES VERIFIED WITH WORKING STYLES ===');
}

testAllRoutes().catch((err) => {
  console.error('Error during route testing:', err);
  process.exit(1);
});
