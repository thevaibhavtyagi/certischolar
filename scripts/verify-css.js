async function run() {
  const res = await fetch('http://localhost:3000/login');
  const html = await res.text();
  console.log('HTML Status:', res.status, 'HTML length:', html.length);

  const regex = /href="([^"]+\.css[^"]*)"/g;
  let match;
  let found = 0;
  while ((match = regex.exec(html)) !== null) {
    found++;
    const url = match[1];
    const cssRes = await fetch('http://localhost:3000' + url);
    const css = await cssRes.text();
    console.log(`\n[CSS #${found}]`);
    console.log('URL:   ', url);
    console.log('Status:', cssRes.status);
    console.log('Bytes: ', css.length);
    console.log('Tailwind styles present?');
    console.log(' • border-border:     ', css.includes('border-color:hsl(var(--border))') || css.includes('border-color: hsl(var(--border))') || css.includes('--border'));
    console.log(' • bg-background:     ', css.includes('--background'));
    console.log(' • primary indigo:    ', css.includes('--primary'));
    console.log(' • flex / grid:       ', css.includes('display:flex') || css.includes('display: flex'));
    console.log('Snippet:', css.substring(0, 250).replace(/\n/g, ' '));
  }
}

run().catch(console.error);
