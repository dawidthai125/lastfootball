// Stand-in for /api/v1 with invented data, only for the simulator check. No real account or player.
import http from 'node:http';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
const trips = new Map();
let linked = [];
const proven = (b, purpose) => {
  const t = trips.get(b.code); trips.delete(b.code);
  return Boolean(t && t.purpose === purpose && createHash('sha256').update(b.verifier).digest('base64url') === t.challenge) && t;
};
const opts = {
  colors: [
    { id: 'gold', label: 'Złoto-czarne', primary: '#C4A35A', secondary: '#0A0C10' },
    { id: 'blue', label: 'Niebiesko-białe', primary: '#1D4ED8', secondary: '#FFFFFF' },
  ],
  crests: [{ id: 'FCL', label: 'Gwiazda' }, { id: 'ORG', label: 'Płomień' }, { id: 'LPD', label: 'Szczyt' }],
};
const pos = ['BR', 'LO', 'ŚO', 'ŚO', 'PO', 'LP', 'ŚP', 'ŚP', 'PP', 'N', 'N', 'BR', 'ŚO', 'ŚP', 'N', 'PP'];
let db;
const RIVAL = '11111111-1111-4111-8111-111111111111';
const fresh = () => ({
  exists: true, club: null, first: false, hidden: false, trained: false, next: null,
  players: pos.map((position, i) => ({
    id: `p${i}`, name: `Zawodnik Próbny ${i + 1}`, shirtNumber: i + 1, position, age: 20 + i,
    skill: 50 + i, form: 70, energy: 95 - i, status: 'READY', injuryMatches: 0, suspensionMatches: 0,
    onLoan: false, starter: i < 11, captain: i === 6,
  })),
});
db = fresh();
const PASSWORD = 'probne-haslo-1';
const session = () => ({ accessToken: 'fake', refreshToken: 'fake', expiresAt: Math.floor(Date.now() / 1000) + 3600 });
const bot = (name, shortName) => ({ name, shortName, playerClubId: null, hidden: false });
const matches = () => {
  const human = db.hidden
    ? { name: 'Ukryty klub', shortName: 'UKR', playerClubId: RIVAL, hidden: true }
    : { name: 'Orły Testowe', shortName: 'ORL', playerClubId: RIVAL, hidden: false };
  const m = (id, round, competitionLabel, opponent, isHome, score, note = null) => ({
    id, round, competitionLabel, opponent, isHome, stadium: isHome ? 'Stadion Próbny' : 'Stadion Gości',
    status: score ? 'played' : 'scheduled', homeScore: score?.[0] ?? null, awayScore: score?.[1] ?? null, note,
  });
  return [
    m('m1', '1. kolejka', '1. kolejka', bot('Komputer FC', 'KOM'), true, [2, 1], 'Dobry początek.'),
    m('m2', 'Wyzwanie', 'Wyzwanie', human, false, [1, 1], db.hidden ? null : 'Orły Testowe grały ostro.'),
    m('m3', '2. kolejka', '2. kolejka', bot('Maszyna Stal', 'MAS'), true, db.next),
  ];
};
const me = () => ({
  email: 'kibic@example.test', emailConfirmed: true, matchesBlocked: false,
  step: !db.club ? 'create_club' : db.first ? 'ready' : 'first_match', club: db.club, linked,
});
const choice = (id, label) => ({ id, label, description: `Opis: ${label.toLowerCase()}` });
function answer(method, path, body, authorized) {
  const err = (status, code, message) => [status, { error: { code, message } }];
  const ok = (data) => [200, { data }];
  if (path === '/auth/login') {
    return db.exists && body.password === PASSWORD ? ok({ session: session() })
      : err(400, 'invalid_credentials', 'Nieprawidłowy e-mail lub hasło.');
  }
  if (path === '/auth/social') {
    const t = proven(body, 'login');
    if (!t) return err(422, 'invalid_code', 'Kod wygasł.');
    db.exists = true; linked = [t.provider]; return ok({ session: session() });
  }
  if (!authorized) return err(401, 'unauthorized', 'Zaloguj się ponownie.');
  const key = `${method} ${path}`;
  const match = path.match(/^\/matches\/(m\d)(\/\w+)?$/);
  if (key === 'POST /auth/logout') return ok({});
  if (key === 'GET /me') return ok(me());
  if (key === 'GET /club/options') return ok(opts);
  if (key === 'POST /club') {
    db.club = { id: 'c1', ...body, cashBalance: 250000, seasonNumber: 1, leagueLabel: '4. liga' };
    return ok({});
  }
  if (key === 'POST /matches/first/play') { db.first = true; return ok({ score: { home: 2, away: 1 } }); }
  if (key === 'GET /squad') return ok({ players: db.players, lineupProblem: null });
  if (key === 'PUT /squad/lineup') {
    db.players = db.players.map((p) => ({ ...p, starter: body.starterIds.includes(p.id) }));
    return ok({});
  }
  if (key === 'GET /matches') return ok({ matches: matches(), nextMatchId: db.next ? null : 'm3', nextMatchBlock: null });
  if (match) {
    const one = matches().find((m) => m.id === match[1]);
    if (!match[2]) return ok({ match: one, block: null });
    if (match[2] === '/play') { db.next = [3, 0]; return ok({ score: { home: 3, away: 0 }, isHome: true }); }
    if (one.opponent.playerClubId === null) return err(404, 'not_found', 'Nie ma takiego klubu.');
    if (match[2] === '/hide') { db.hidden = true; return ok({}); }
    if (match[2] === '/report') return ok({ message: 'Dziękujemy. Sprawdzimy to.' });
  }
  if (key === 'GET /hidden-clubs') return ok({ clubs: db.hidden ? [{ id: RIVAL, name: 'Orły Testowe' }] : [] });
  if (key === `DELETE /hidden-clubs/${RIVAL}`) { db.hidden = false; return ok({}); }
  if (key === 'GET /table') {
    return ok({ leagueLabel: '4. liga', seasonLabel: 'Sezon 1', rows: [db.club.name, 'Komputer FC', 'Maszyna Stal'].map((name, i) => ({
      position: i + 1, name, played: 1, goalDifference: 1 - i, points: 3 - i, isMine: i === 0 })) });
  }
  if (key === 'GET /training') {
    return ok({ canTrain: !db.trained, lockReason: db.trained ? 'already_trained_today' : null, playedCount: 3, playedRequired: 1,
      readiness: { ready: 16, tired: 0, injured: 0, suspended: 0 }, focuses: [choice('a', 'Atak'), choice('d', 'Obrona')],
      intensities: [choice('l', 'Lekkie'), choice('n', 'Normalne')], defaults: { focusId: 'a', intensityId: 'n' } });
  }
  if (key === 'POST /training') { db.trained = true; return ok({ skipped: false }); }
  if (key === 'GET /shop') {
    return ok({ stores: { apple: true, google: false }, accountToken: '22222222-2222-4222-8222-222222222222', products: [
      { id: 'supporter_badge', name: 'Odznaka kibica', description: 'Złota odznaka przy nazwie klubu.', onSale: true, owned: false }] });
  }
  if (key === 'DELETE /account') {
    if (body.code ? !proven(body, 'delete') || body.confirm !== 'USUŃ' : body.password !== PASSWORD) return err(400, 'invalid_password', 'Złe hasło.');
    db.exists = false; db.club = null; return ok({});
  }
  return err(404, 'not_found', `Brak: ${key}`);
}
http.createServer(async (request, response) => {
  let text = '';
  for await (const part of request) text += part;
  const body = text ? JSON.parse(text) : {};
  const path = request.url.replace(/^\/api\/v1/, '').split('?')[0];
  const go = path.match(/^\/auth\/oauth\/(apple|google)\/start$/);
  if (go) {
    const q = new URL(request.url, 'http://x').searchParams;
    const code = `code-${trips.size + 1}-${Date.now()}`;
    const purpose = q.get('po') === 'usuniecie' ? 'delete' : 'login';
    trips.set(code, { provider: go[1], purpose, challenge: q.get('challenge') });
    fs.appendFileSync('api.log', `START ${go[1]} ${purpose} challenge ${q.get('challenge')?.length}\n`);
    const back = `lastfootball://auth?code=${code}`;
    // Apple: straight back. Google: a page with a link, like the page for a new player.
    if (go[1] === 'apple') { response.writeHead(303, { location: back }); response.end(); return; }
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    response.end(`<meta name=viewport content="width=device-width"><h1>Strona probna</h1><p><a style="font-size:32px" href="${back}">Wroc do gry</a>`);
    return;
  }
  if (path === '/reset') { db = fresh(); response.end('ok'); return; }
  const [status, data] = answer(request.method, path, body, Boolean(request.headers.authorization));
  const shown = 'password' in body ? { ...body, password: '***' } : body;
  fs.appendFileSync('api.log', `${status} ${request.method} ${path} ${text ? JSON.stringify(shown) : ''}\n`);
  response.writeHead(status, { 'content-type': 'application/json' });
  response.end(JSON.stringify(data));
}).listen(4010, '127.0.0.1');
