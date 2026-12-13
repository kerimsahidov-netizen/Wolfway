import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './cloud/worker.js';
import { database } from './cloud/local.mjs';
import { credentials, mergeProgress } from './accounts.js';
import { levels } from './curriculum.js';
import { makeCatalog } from './practice-core.js';

const origin = 'https://kerimsahidov-netizen.github.io';
function fixture(t) {
  const DB = database(':memory:');
  t.after(() => DB.close());
  return async (path, body = {}, token = '', status = 200, site = origin) => {
    const req = new Request('https://wolfway.test/' + path, {
      method: 'POST',
      headers: { origin: site, 'content-type': 'application/json', 'x-wolfway-session': token },
      body: JSON.stringify(body),
    });
    const res = await worker.fetch(req, { DB });
    assert.equal(res.headers.get('access-control-allow-origin'), site === origin ? origin : null);
    assert.equal(res.status, status, path);
    return res.json();
  };
}

test('Two sessions share progress, stale writes conflict, and another account stays separate', async (t) => {
  const send = fixture(t);
  const login = await credentials(' Sample@Example.org ', 'a sample passphrase');
  assert.deepEqual(login, await credentials('sample@example.org', 'a sample passphrase'));
  await assert.rejects(credentials('x', 'invalid'));
  await assert.rejects(credentials('test@example.org', 'short'));
  const a = await send('register', login);
  assert.deepEqual(Object.keys(a).sort(), ['id', 'progress', 'revision', 'token']);
  await send('register', login, '', 409);
  await send('login', { ...login, proof: '0'.repeat(64) }, '', 401);
  const b = await send('login', login);
  assert.notEqual(a.token, b.token);
  assert.equal(a.id, b.id);
  const progress = { routeVersion: 2, completed: { C2: [0] }, positions: { C2: { index: 1, step: 4 } } };
  await send('save', { revision: 0, progress }, a.token);
  assert.deepEqual((await send('read', {}, b.token)).progress, progress);
  await send('save', { revision: 0, progress }, b.token, 409);
  const c = await send('register', { ...login, login: 'a'.repeat(64) });
  assert.equal((await send('read', { id: a.id }, c.token)).progress, null);
  await send('read', {}, a.token, 403, 'https://different.example');
  await send('read', {}, '', 401);
  await send('logout', {}, a.token);
  await send('read', {}, a.token, 401);
  await send('delete', { proof: '9'.repeat(64) }, b.token, 401);
  await send('delete', login, b.token);
  await send('read', {}, b.token, 401);
  await send('login', login, '', 401);
  await send('read', {}, c.token);
});
test('Reject invalid, oversized and excessive requests', async (t) => {
  const send = fixture(t);
  await send('register', {}, '', 400);
  await send('save', { extra: 'x'.repeat(502000) }, '', 413);
  const data = { login: '1'.repeat(64), proof: '2'.repeat(64) };
  for (let i = 0; i < 14; i++) await send('login', data, '', 401);
  await send('login', data, '', 429);
});
test('A concurrent edit preserves both paths, removals and independent scores', () => {
  const base = {
    name: 'One',
    completed: { A1: [0] },
    practice: { saved: ['a', 'b'] },
    study: { scores: { 1: { right: 1, total: 2 } } },
  };
  const l = structuredClone(base),
    r = structuredClone(base);
  l.completed.A1.push(1);
  l.practice.saved = ['a', 'c'];
  l.study.scores[1] = { right: 2, total: 3 };
  r.completed.C2 = [0];
  r.name = 'Two';
  r.positions = { A1: { index: 1, step: 3 } };
  r.study.scores[1] = { right: 1, total: 3 };
  const merged = mergeProgress(base, l, r);
  assert.deepEqual(merged.completed, { A1: [0, 1], C2: [0] });
  assert.deepEqual(merged.study.scores[1], { right: 2, total: 4 });
  assert.deepEqual(merged.practice.saved, ['a', 'c']);
  assert.equal(merged.name, 'Two');
  assert.deepEqual(merged.positions, {});
});
test('Every path has modules and searchable exercises with stable bookmarks', () => {
  const catalog = makeCatalog(levels[1], levels);
  for (const l of levels) {
    const units = l.modules || l.units;
    assert.equal(
      units.reduce((n, u) => n + u.count, 0),
      l.lessons.length,
    );
    for (const lesson of l.lessons) {
      assert.equal(catalog.get(lesson.id + ':w0').en, lesson.words[0].en);
      if (lesson.focus) {
        assert.equal(lesson.steps.length, 9);
        assert.equal(lesson.steps.at(-1).answer, lesson.focus.en);
        assert.match(lesson.steps.at(-2).prompt, /___/);
      }
    }
  }
});
