// 契约测试：SDK 必须满足的最小行为。用 mock fetch，不联网。
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { ReoriDB, ReoriDBError } from '../src/reori-db.js';

const BASE = 'https://reori.cn/f/abc123/.db/';

function mockFetch(handler) {
  const calls = [];
  const fn = async (input, init = {}) => {
    const url = typeof input === 'string' ? input : input.url;
    const req = {
      url,
      method: (init.method || 'GET').toUpperCase(),
      headers: new Headers(init.headers || {}),
      body: init.body,
      signal: init.signal,
    };
    calls.push(req);
    return handler(req);
  };
  fn.calls = calls;
  return fn;
}

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json' },
  });

test('base 归一化：分享根 / .db 结尾 / 相对路径', () => {
  assert.equal(new ReoriDB({ base: BASE }).url('list'), BASE + 'list');
  assert.equal(
    new ReoriDB({ base: 'https://reori.cn/f/abc123' }).url('list'),
    BASE + 'list',
  );

  const prev = globalThis.location;
  globalThis.location = { href: 'https://reori.cn/f/abc123/index.html' };
  try {
    assert.equal(new ReoriDB({ base: './.db/' }).url('list'), BASE + 'list');
  } finally {
    if (prev === undefined) delete globalThis.location;
    else globalThis.location = prev;
  }
});

test('token 走 Authorization: Bearer', async () => {
  const f = mockFetch(() => json({ ok: true }));
  const db = new ReoriDB({ base: BASE, token: 'tok', fetch: f });
  await db.info();
  assert.equal(f.calls[0].headers.get('authorization'), 'Bearer tok');
});

test('shareToken 走 X-Share-Token，password 走 ?v=', async () => {
  const f = mockFetch(() => json({ ok: true }));
  const db = new ReoriDB({
    base: BASE,
    shareToken: 'st',
    password: 'p&w',
    fetch: f,
  });
  await db.info();
  assert.equal(f.calls[0].headers.get('x-share-token'), 'st');
  assert.equal(new URL(f.calls[0].url).searchParams.get('v'), 'p&w');
});

test('list：path / limit / offset / recursive 进 query', async () => {
  const f = mockFetch(() => json({ items: [] }));
  const db = new ReoriDB({ base: BASE, fetch: f });
  await db.list('/sub', { limit: 10, offset: 20, recursive: true });
  const u = new URL(f.calls[0].url);
  assert.equal(u.pathname, '/f/abc123/.db/list');
  assert.equal(u.searchParams.get('path'), '/sub');
  assert.equal(u.searchParams.get('limit'), '10');
  assert.equal(u.searchParams.get('offset'), '20');
  assert.equal(u.searchParams.get('recursive'), '1');
});

test('list 默认不传 limit/offset/recursive', async () => {
  const f = mockFetch(() => json({ items: [] }));
  await new ReoriDB({ base: BASE, fetch: f }).list();
  const u = new URL(f.calls[0].url);
  assert.equal(u.searchParams.has('limit'), false);
  assert.equal(u.searchParams.has('recursive'), false);
});

test('read 走 GET 并带上 path/encoding', async () => {
  const f = mockFetch(() => json({ content: 'hi' }));
  const db = new ReoriDB({ base: BASE, fetch: f });
  const res = await db.read('/a.txt', { encoding: 'utf-8' });
  assert.equal(res.content, 'hi');
  assert.equal(f.calls[0].method, 'GET');
  const u = new URL(f.calls[0].url);
  assert.equal(u.pathname, '/f/abc123/.db/read');
  assert.equal(u.searchParams.get('path'), '/a.txt');
  assert.equal(u.searchParams.get('encoding'), 'utf-8');
});

test('readJSON：能解析就返回对象，解析失败返回 fallback', async () => {
  const f = mockFetch((req) =>
    req.url.includes('bad')
      ? json({ content: 'not json' })
      : json({ content: '{"a":1}' }),
  );
  const db = new ReoriDB({ base: BASE, fetch: f });
  assert.deepEqual(await db.readJSON('/ok.json'), { a: 1 });
  assert.equal(await db.readJSON('/bad.json', { fallback: null }), null);
});

test('write：POST + JSON body，字段 path/content，可选 if_mtime/create_dirs', async () => {
  const f = mockFetch(() => json({ ok: true, mtime: 7 }));
  const db = new ReoriDB({ base: BASE, fetch: f });
  const out = await db.write('/a.txt', 'hello', { ifMtime: 5, createDirs: false });
  assert.equal(out.mtime, 7);
  const call = f.calls[0];
  assert.equal(call.method, 'POST');
  assert.equal(new URL(call.url).pathname, '/f/abc123/.db/write');
  assert.match(call.headers.get('content-type'), /application\/json/);
  const body = JSON.parse(call.body);
  assert.equal(body.path, '/a.txt');
  assert.equal(body.content, 'hello');
  assert.equal(body.if_mtime, 5);
  assert.equal(body.create_dirs, false);
});

test('writeJSON / appendLine 便捷方法', async () => {
  const f = mockFetch(() => json({ ok: true }));
  const db = new ReoriDB({ base: BASE, fetch: f });
  await db.writeJSON('/c.json', { a: 1 });
  await db.appendLine('/log.jsonl', 'line');
  const b1 = JSON.parse(f.calls[0].body);
  const b2 = JSON.parse(f.calls[1].body);
  assert.deepEqual(JSON.parse(b1.content), { a: 1 });
  assert.equal(b2.content, 'line\n');
  assert.equal(new URL(f.calls[1].url).pathname, '/f/abc123/.db/append');
});

test('upload 走 POST 且 body 原样传', async () => {
  const f = mockFetch(() => json({ ok: true }));
  const db = new ReoriDB({ base: BASE, fetch: f });
  const blob = new Blob([new Uint8Array([1, 2, 3])]);
  await db.upload('/a.bin', blob, { overwrite: true });
  const call = f.calls[0];
  assert.equal(call.method, 'POST');
  assert.equal(call.body, blob);
  assert.equal(new URL(call.url).searchParams.get('path'), '/a.bin');
  assert.equal(new URL(call.url).searchParams.get('overwrite'), '1');
});

test('mkdir / delete / move / acl 的方法与路径', async () => {
  const f = mockFetch(() => json({ ok: true }));
  const db = new ReoriDB({ base: BASE, fetch: f });
  await db.mkdir('/d');
  await db.delete('/d/x');
  await db.move('/a', '/b');
  await db.setAcl({ roles: [], rules: [] });
  const paths = f.calls.map((c) => new URL(c.url).pathname.split('/').pop());
  assert.deepEqual(paths, ['mkdir', 'delete', 'move', 'acl']);
  assert.deepEqual(f.calls.map((c) => c.method), ['POST', 'POST', 'POST', 'POST']);
  assert.deepEqual(JSON.parse(f.calls[2].body), { from: '/a', to: '/b' });
});

test('download 返回 Response 且不解析 JSON', async () => {
  const f = mockFetch(
    () => new Response(new Uint8Array([9, 8]), { status: 200 }),
  );
  const db = new ReoriDB({ base: BASE, fetch: f });
  const res = await db.download('/a.bin', { inline: true });
  assert.ok(res instanceof Response);
  assert.deepEqual(new Uint8Array(await res.arrayBuffer()), new Uint8Array([9, 8]));
  assert.equal(new URL(f.calls[0].url).searchParams.get('inline'), '1');
});

test('非 2xx 抛 ReoriDBError，带 status / operation / payload', async () => {
  const f = mockFetch(() => json({ error: 'CONFLICT', message: 'mtime' }, 409));
  const db = new ReoriDB({ base: BASE, fetch: f });
  await assert.rejects(
    () => db.write('/a.txt', 'x'),
    (err) => {
      assert.ok(err instanceof ReoriDBError);
      assert.ok(err instanceof Error);
      assert.equal(err.status, 409);
      assert.equal(err.operation, 'write');
      assert.equal(err.code, 'CONFLICT');
      assert.equal(err.payload.message, 'mtime');
      return true;
    },
  );
});

test('空响应体（204）不炸', async () => {
  const f = mockFetch(() => new Response(null, { status: 204 }));
  const db = new ReoriDB({ base: BASE, fetch: f });
  assert.equal(await db.delete('/x'), null);
});

test('AbortSignal 透传给 fetch', async () => {
  const ac = new AbortController();
  const f = mockFetch((req) => {
    assert.equal(req.signal, ac.signal);
    return json({ ok: true });
  });
  const db = new ReoriDB({ base: BASE, fetch: f });
  await db.info({ signal: ac.signal });
});
