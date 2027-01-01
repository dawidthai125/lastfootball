// Stand-in for /api/v1: replays recorded answers of a local test club. No real account or player.
import http from 'node:http';
import fs from 'node:fs';
const here = new URL('.', import.meta.url).pathname;
const read = (name) => JSON.parse(fs.readFileSync(here + name, 'utf8'));
const rec = read('rec.json');
const live = read('live.json');
const next = rec['/matches'].nextMatchId;
const state = { log: [], going: false, result: null, puts: 0 };
const match = (m) => m.id === next ? {
  ...m, isHome: false, opponent: { ...m.opponent, name: live.home.name, shortName: live.home.shortName },
  stadium: `Stadion ${live.home.name}`,
  ...(state.result ? { status: 'played', homeScore: state.result.home, awayScore: state.result.away } : {}),
} : m;
function answer(method, path, query, body) {
  const ok = (data) => [200, { data }];
  const err = (status, code, message) => [status, { error: { code, message } }];
  if (path === '/auth/login') {
    return body.password === 'probne-haslo-1'
      ? ok({ session: { accessToken: 'fake', refreshToken: 'fake', expiresAt: Math.floor(Date.now() / 1000) + 7200 } })
      : err(400, 'invalid_credentials', 'Nieprawidłowy e-mail lub hasło.');
  }
  if (path === '/auth/logout') return ok({});
  if (method === 'GET' && path === '/matches') {
    return ok({ matches: rec[path].matches.map(match), nextMatchId: state.result ? null : next, nextMatchBlock: null });
  }
  if (path === `/matches/${next}`) {
    return ok({ match: match(rec['/matches'].matches.find((m) => m.id === next)), block: null, going: state.going });
  }
  if (path === `/matches/${next}/live`) {
    if (method === 'PUT') { state.going = true; state.log = body.log; state.puts += 1; return ok({}); }
    if (!body.order) return ok({ ...live, log: state.log });
    state.going = true;
    state.log = [...body.log, { t: body.tick, ...body.order }];
    return ok({ ...live, log: state.log, fromTick: body.tick, frames: live.frames.filter((f) => f[0] >= body.tick) });
  }
  if (path === `/matches/${next}/play`) {
    state.result = live.score; state.going = false;
    return ok({ score: live.score, isHome: false });
  }
  if (path === '/actions/tactic') {
    if (body.intent === 'save') rec['/tactics'].current = JSON.parse(body.tactic);
    if (body.intent === 'store') rec['/tactics'].saved.push({ name: body.name, tactic: JSON.parse(body.tactic) });
    return ok({ message: 'Taktyka zapisana.' });
  }
  if (path === '/actions/look') return ok({ message: 'Wygląd zapisany.' });
  if (path.startsWith('/actions/')) return ok({ message: 'Zapisano.' });
  if (path === '/squad/lineup' || path === '/training') { if (method !== 'GET') return ok({ skipped: false }); }
  if (method === 'GET') {
    const found = rec[path + query] ?? rec[path];
    if (found) return ok(found);
  }
  return err(404, 'not_found', `Brak: ${method} ${path}`);
}
http.createServer(async (request, response) => {
  let text = '';
  for await (const part of request) text += part;
  const [path, query] = request.url.replace(/^\/api\/v1/, '').split('?');
  const [status, data] = answer(request.method, path, query ? `?${query}` : '', text ? JSON.parse(text) : {});
  fs.appendFileSync('api.log', `${status} ${request.method} ${request.url} ${path === '/auth/login' ? '' : text.slice(0, 160)}\n`);
  response.writeHead(status, { 'content-type': 'application/json' });
  response.end(JSON.stringify(data));
}).listen(4010, '127.0.0.1');
