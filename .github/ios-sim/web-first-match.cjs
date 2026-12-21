// First match -> club screen on the web export, with the invented server on port 4010. node web-first-match.cjs <export dir>
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const D = path.resolve(process.argv[2]);
const T = { '.html': 'text/html', '.js': 'text/javascript', '.ttf': 'font/ttf', '.png': 'image/png' };
(async () => {



  await fetch('http://127.0.0.1:4010/reset');
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 402, height: 874 } });
  p.setDefaultTimeout(10000);
  const calls = [];
  await p.route('**/*', async (r) => {
    const q = r.request(), u = new URL(q.url());
    if (u.pathname.startsWith('/api')) {
      calls.push(`${q.method()} ${u.pathname.replace('/api/v1', '')}`);
      const h = { 'content-type': 'application/json' }; const a = q.headers().authorization; if (a) h.authorization = a;
      const x = await fetch('http://127.0.0.1:4010' + u.pathname, { method: q.method(), headers: h, body: q.postData() ?? undefined });
      return r.fulfill({ status: x.status, contentType: 'application/json', body: await x.text() });
    }
    let f = path.join(D, decodeURIComponent(u.pathname));
    if (!f.startsWith(D) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = D + '/index.html';
    return r.fulfill({ body: fs.readFileSync(f), contentType: T[path.extname(f)] || 'application/octet-stream' });
  });
  const see = (t) => p.getByText(t, { exact: true }).last().waitFor();
  const tap = (t) => p.getByRole('button', { name: t }).last().click();
  await p.goto('http://lf.test/');
  await p.getByLabel('E-mail').last().fill('kibic@example.test');
  await p.getByLabel('Hasło').last().fill('probne-haslo-1');
  await tap('Zaloguj się');
  await p.getByLabel('Nazwa klubu').last().fill('Klub Symulator');
  await p.getByLabel('Skrót').last().fill('SYM');
  await tap('Załóż klub'); await tap('Zagraj pierwszy mecz'); await tap('Wejdź do klubu');
  await see('Kasa klubu');
  const ok = await see('Przejdź do meczu').then(() => true, () => false);
  console.log(ok ? 'PASS next match shown' : 'FAIL no next match', '| calls:', calls.slice(-5).join(', '));
  await b.close(); process.exit(ok ? 0 : 1);
})().catch((e) => { console.log('ERROR', e.message); process.exit(2); });
