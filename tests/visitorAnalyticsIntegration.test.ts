import assert from 'node:assert/strict';
import test from 'node:test';
import { createHmac } from 'node:crypto';
import { createServer, type Socket } from 'node:net';

test('analytics counts accepted visits and protects summaries', async () => {
  // A tiny local Redis fixture supplies accounts. Analytics itself stays in
  // isolated process memory; no real Firebase or production data is touched.
  const accounts = JSON.stringify([
    { id: 'admin', username: 'admin', role: 'super', name: 'Admin', permissions: [], passwordHash: 'fixture', credentialVersion: 0 },
    { id: 'assistant', username: 'assistant', role: 'assistant', name: 'Assistant', permissions: [], passwordHash: 'fixture', credentialVersion: 0 }
  ]);
  const sockets = new Set<Socket>();
  const redis = createServer(socket => {
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
    let buffer = Buffer.alloc(0);
    socket.on('data', chunk => {
      buffer = Buffer.concat([buffer, chunk]);
      while (buffer.length) {
        const text = buffer.toString('utf8');
        const header = /^\*(\d+)\r\n/.exec(text);
        if (!header) return;
        let offset = Buffer.byteLength(header[0]);
        const parts: string[] = [];
        for (let i = 0; i < Number(header[1]); i++) {
          const end = buffer.indexOf('\r\n', offset);
          if (end < 0) return;
          const lengthHeader = buffer.subarray(offset, end).toString();
          if (!/^\$\d+$/.test(lengthHeader)) throw new Error('Unexpected Redis fixture command');
          const size = Number(lengthHeader.slice(1));
          const start = end + 2;
          if (buffer.length < start + size + 2) return;
          parts.push(buffer.subarray(start, start + size).toString());
          offset = start + size + 2;
        }
        buffer = buffer.subarray(offset);
        if (parts[0].toUpperCase() === 'GET') {
          const value = parts[1] === 'vovinam_admin_accounts' ? accounts : null;
          socket.write(value === null ? '$-1\r\n' : `$${Buffer.byteLength(value)}\r\n${value}\r\n`);
        } else {
          socket.write('+OK\r\n');
        }
      }
    });
  });
  redis.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => redis.once('listening', resolve));
  const redisAddress = redis.address();
  assert.ok(redisAddress && typeof redisAddress !== 'string');

  // Override inherited storage credentials before loading the API module.
  for (const key of ['FIREBASE_SERVICE_ACCOUNT', 'FIREBASE_PROJECT_ID', 'FIREBASE_CLIENT_EMAIL', 'FIREBASE_PRIVATE_KEY', 'KV_REST_API_URL', 'KV_REST_API_TOKEN', 'STORAGE_REST_API_URL', 'STORAGE_REST_API_TOKEN', 'REDIS_URL', 'KV_URL', 'MONGODB_URI']) process.env[key] = '';
  process.env.KV_REDIS_URL = `redis://127.0.0.1:${redisAddress.port}`;
  process.env.VERCEL = '1';
  process.env.ADMIN_SESSION_SECRET = 'test-analytics-secret';
  const { default: app } = await import('../api/index');
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => server.once('listening', resolve));
  try {
    const address = server.address();
    assert.ok(address && typeof address !== 'string');
    const base = `http://127.0.0.1:${address.port}`;
    const cookie = (id: string, role: string) => {
      const tokenPayload = Buffer.from(JSON.stringify({ id, username: id, role, exp: Date.now() + 60000 })).toString('base64url');
      const signature = createHmac('sha256', process.env.ADMIN_SESSION_SECRET!).update(tokenPayload).digest('base64url');
      return `vovinam_admin_session=${tokenPayload}.${signature}`;
    };
    const summary = async (adminCookie: string) => {
      const response = await fetch(`${base}/api/analytics/summary`, { headers: { cookie: adminCookie } });
      assert.equal(response.status, 200);
      type Counts = { sectionViews: Record<string, number>; sectionViewsSince: string; seenSectionViews: Record<string, number> };
      return await response.json() as { storage: string; summary: Counts & { totalVisitors: number; totalPageviews: number; totalSessions: number; today: Counts & { date: string; visitors: number; pageviews: number; sessions: number } } };
    };
    const payload = { visitorId: 'visitor_test_12345678', sessionId: 'session_test_12345678', event: 'pageview', path: '#section-highlights', visitorName: 'Khách thử' };
    const post = (body: unknown, options: { cookie?: string; agent?: string } = {}) => fetch(`${base}/api/analytics/track`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'user-agent': options.agent || 'Mozilla/5.0 Chrome/120', ...(options.cookie ? { cookie: options.cookie } : {}) },
      body: JSON.stringify(body)
    });
    assert.equal((await fetch(`${base}/api/analytics/summary`)).status, 401);
    assert.equal((await fetch(`${base}/api/analytics/summary`, { headers: { cookie: cookie('assistant', 'assistant') } })).status, 403);
    const before = await summary(cookie('admin', 'super'));
    assert.equal(before.storage, 'memory');
    assert.equal((await post({ ...payload, visitorId: 'bad' })).status, 400);
    const accepted = await post(payload);
    assert.equal(accepted.status, 202);
    assert.equal((await accepted.json() as { accepted: boolean }).accepted, true);
    assert.equal((await (await post(payload)).json() as { throttled: boolean }).throttled, true);
    assert.equal((await (await post({ ...payload, visitorId: 'other_visitor_12345678' }, { cookie: cookie('admin', 'super') })).json() as { ignored: string }).ignored, 'admin');
    assert.equal((await (await post({ ...payload, visitorId: 'bot_visitor_123456789' }, { agent: 'ExampleBot/1.0' })).json() as { ignored: string }).ignored, 'bot');
    const after = await summary(cookie('admin', 'super'));
    for (const key of ['totalVisitors', 'totalPageviews', 'totalSessions'] as const) assert.equal(after.summary[key], before.summary[key] + 1, key);
    for (const key of ['visitors', 'pageviews', 'sessions'] as const) assert.equal(after.summary.today[key], before.summary.today[key] + 1, key);
    assert.deepEqual(after.summary.sectionViews, { '#section-highlights': 1 });
    assert.equal(after.summary.sectionViewsSince, after.summary.today.date);
    const coach = { ...payload, path: '#section-coaches/huan-luyen-vien/test' };
    await post(coach);
    await post({ ...coach, event: 'heartbeat' });
    await post({ ...coach, event: 'identify' });
    await post({ ...coach, path: '#section-unknown' });
    await post({ ...coach, path: '#admin' });
    await post({ ...coach, visitorId: 'coach_visitor_12345678' });
    const { summary: updated } = await summary(cookie('admin', 'super'));
    assert.equal(updated.totalPageviews, before.summary.totalPageviews + 3);
    assert.deepEqual(updated.sectionViews, { '#section-highlights': 1, '#section-coaches': 2 });
    assert.deepEqual(updated.today.sectionViews, updated.sectionViews);
    const mark = (count: number, adminCookie = cookie('admin', 'super'), path = '#section-coaches') =>
      fetch(`${base}/api/analytics/seen`, {
        method: 'POST', headers: { 'content-type': 'application/json', cookie: adminCookie },
        body: JSON.stringify({ count, path })
      });
    assert.equal((await mark(2, '')).status, 401);
    assert.equal((await mark(2, cookie('assistant', 'assistant'))).status, 403);
    assert.equal((await mark(2, undefined, '#section-invalid')).status, 400);
    assert.equal((await mark(-1)).status, 400);
    assert.equal((await mark(2)).status, 200);
    await mark(1);
    const read = await summary(cookie('admin', 'super'));
    assert.deepEqual(read.summary.seenSectionViews, { '#section-coaches': 2 });
    assert.deepEqual(read.summary.sectionViews, updated.sectionViews);
    await post({ ...coach, visitorId: 'another_visitor_12345678' });
    const refreshed = await summary(cookie('admin', 'super'));
    assert.equal(refreshed.summary.sectionViews['#section-coaches'], 3);
    assert.equal(refreshed.summary.seenSectionViews['#section-coaches'], 2);
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    for (const socket of sockets) socket.destroy();
    await new Promise<void>((resolve, reject) => redis.close(error => error ? reject(error) : resolve()));
  }
});
