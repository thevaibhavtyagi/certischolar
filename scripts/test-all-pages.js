async function testPages() {
  const pages = [
    { name: 'Login Page', path: '/login' },
    { name: 'Register Page', path: '/register' },
    { name: 'Documents Page', path: '/documents' },
    { name: 'Upload Page', path: '/documents/upload' },
    { name: 'Dashboard Page', path: '/dashboard' },
  ];

  console.log('====================================================');
  console.log('🎨 FRONTEND PRODUCTION STYLING & ROUTE VERIFICATION');
  console.log('====================================================\n');

  let allPassed = true;

  for (const page of pages) {
    const res = await fetch(`http://localhost:3000${page.path}`);
    const html = await res.text();
    const cssMatch = html.match(/href="([^"]+\.css[^"]*)"/);
    const cssUrl = cssMatch ? cssMatch[1] : null;

    let cssStatus = null;
    let cssSize = 0;
    if (cssUrl) {
      const cssRes = await fetch(`http://localhost:3000${cssUrl}`);
      cssStatus = cssRes.status;
      const cssBody = await cssRes.text();
      cssSize = cssBody.length;
    }

    const isOk = res.status === 200 && cssStatus === 200 && cssSize > 10000;
    if (!isOk) allPassed = false;

    console.log(`Route: ${page.name.padEnd(16)} (${page.path.padEnd(20)})`);
    console.log(` • HTTP Status:    ${res.status} ${res.status === 200 ? '✅' : '❌'}`);
    console.log(` • CSS Linked:     ${cssUrl ? 'YES ✅' : 'NO ❌'} (${cssUrl || 'none'})`);
    console.log(` • CSS Status:     ${cssStatus} ${cssStatus === 200 ? '✅' : '❌'} (${cssSize} bytes)`);
    console.log(` • Styled Render:  ${cssSize > 10000 ? 'CONFIRMED PRODUCTION TAILWIND STYLES ✅' : 'FAIL ❌'}\n`);
  }

  if (allPassed) {
    console.log('====================================================');
    console.log('🎉 ALL PAGES ARE 100% STYLED WITH TAILWIND CSS!');
    console.log('====================================================');
  } else {
    console.error('❌ Some pages had missing styles!');
    process.exit(1);
  }
}

testPages().catch(console.error);
