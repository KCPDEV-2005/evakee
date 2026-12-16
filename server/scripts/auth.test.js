import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { spawn, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import net from 'node:net';
import mongoose from 'mongoose';
import express from 'express';
import cookieParser from 'cookie-parser';
import jwt from 'jsonwebtoken';

test('admin authentication on disposable loopback MongoDB', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'admin-test-'));
  const socket = net.createServer().listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const port = socket.address().port;
  socket.close();
  await once(socket, 'close');
  const mongo = spawn('mongod', ['--dbpath', dir, '--port', String(port), '--bind_ip', '127.0.0.1',
    '--nounixsocket', '--logpath', path.join(dir, 'mongo.log')]);
  let server;
  t.after(async () => {
    server?.closeAllConnections();
    server?.close();
    await mongoose.disconnect();
    if (mongo.pid && mongo.exitCode === null) {
      const stopped = once(mongo, 'exit');
      mongo.kill('SIGTERM');
      await stopped;
    }
    await fs.rm(dir, { recursive: true, force: true });
  });
  const uri = 'mongodb://127.0.0.1:' + port + '/auth_test';
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  assert.equal((await mongoose.connection.db.admin().serverStatus()).pid, mongo.pid);
  const random = () => randomBytes(24).toString('hex');
  const email = 'admin@example.test', password = random(), nextPassword = random();
  const prefix = 'ADMIN';
  const legacy = { [prefix + '_EMAIL']: email, [prefix + '_PASSWORD']: password };
  for (const key of Object.keys(legacy)) delete process.env[key];
  process.env.JWT_SECRET = random();
  const { default: router } = await import('../routes/admin.js');
  const { default: Admin } = await import('../models/Admin.js');
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json(), cookieParser());
  app.use('/api/admin', router);
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = 'http://127.0.0.1:' + server.address().port + '/api/admin/';
  let counter = 1;
  async function call(route, body, token, ip = '192.0.2.' + counter++, cookie = false) {
    const headers = { 'Content-Type': 'application/json', 'X-Forwarded-For': ip };
    if (token) {
      if (cookie) headers.Cookie = 'admin_token=' + token;
      else headers.Authorization = 'Bearer ' + token;
    }
    const start = performance.now();
    const res = await fetch(origin + route, {
      method: body ? 'POST' : 'GET', headers, body: body ? JSON.stringify(body) : undefined,
    });
    const json = await res.json();
    assert.ok(!JSON.stringify(json).includes('passwordHash'));
    return { status: res.status, json, cookie: res.headers.get('set-cookie'), ms: performance.now() - start };
  }
  const login = (email, password, ip) => call('login', { email, password }, null, ip);
  function invalid(r) {
    assert.equal(r.status, 401);
    assert.deepEqual(r.json, { error: 'Invalid credentials' });
  }
  async function seed(reset = false) {
    const args = ['scripts/create-admin.js', '--from-env'];
    if (reset) args.push('--reset');
    const env = { ...legacy, MONGODB_URI: uri, DOTENV_CONFIG_PATH: os.devNull };
    const result = await promisify(execFile)(process.execPath, args, { env }).catch(e => e);
    assert.ok(![password, '$2b$'].some(v => (result.stdout + result.stderr).includes(v)));
    return result;
  }
  await t.test('empty collection returns generic error and warns once', async () => {
    const warn = t.mock.method(console, 'warn', () => {});
    try {
      invalid(await login('none@example.test', random()));
      invalid(await login('empty@example.test', random()));
      assert.equal(warn.mock.callCount(), 1);
      assert.match(warn.mock.calls[0].arguments[0], /npm run admin:create/);
    } finally { warn.mock.restore(); }
  });
  await t.test('one-time migration, cost 12 and duplicate protection', async () => {
    assert.match((await seed()).stdout, /Remove the old/);
    assert.equal((await seed()).code, 1);
    const doc = await Admin.collection.findOne({ email });
    assert.ok(/^\$2[ab]\$12\$/.test(doc.passwordHash));
    assert.equal(doc.tokenVersion, 0);
    assert.equal(doc.password, undefined);
    assert.equal((await Admin.findOne({ email })).passwordHash, undefined);
    assert.ok((await Admin.collection.indexes()).some(i => i.key.email && i.unique));
  });
  let token;
  await t.test('login with credential env removed and cookie and Bearer checks', async () => {
    for (const key of Object.keys(legacy)) assert.equal(process.env[key], undefined);
    const r = await login('  ' + email.toUpperCase() + ' ', password);
    assert.equal(r.status, 200);
    assert.deepEqual(Object.keys(r.json).sort(), ['email', 'success', 'token']);
    token = r.json.token;
    assert.ok(r.cookie.includes('HttpOnly') && r.cookie.includes('Secure'));
    const claims = jwt.verify(token, process.env.JWT_SECRET);
    assert.equal(claims.tokenVersion, 0);
    assert.equal(claims.exp - claims.iat, 604800);
    assert.ok((await Admin.findOne({ email })).lastLoginAt instanceof Date);
    assert.equal((await call('me', null, token, undefined, true)).json.user.email, email);
    assert.equal((await call('projects', null, token)).status, 200);
    const old = jwt.sign({ email, isAdmin: true }, process.env.JWT_SECRET);
    assert.equal((await call('projects', null, old)).status, 401);
  });
  await t.test('wrong password and unknown email have similar timings', async () => {
    const known = [], unknown = [];
    for (let i = 0; i < 3; i++) {
      const a = await login(email, random()), b = await login('unknown@example.test', random());
      invalid(a); invalid(b);
      known.push(a.ms); unknown.push(b.ms);
    }
    const median = a => Math.round(a.sort((a,b) => a-b)[1]);
    const a = median(known), b = median(unknown);
    console.log('Median ms, wrong password', a, 'unknown email', b);
    assert.ok(Math.min(a,b) / Math.max(a,b) > 0.65);
  });
  await t.test('rejects non-string credentials', async () => {
    invalid(await login({ $ne: '' }, password));
    invalid(await login('other@example.test', { $ne: '' }));
  });
  await t.test('five failures per IP and per normalized email', async () => {
    for (let i=0; i<5; i++) {
      invalid(await login('user' + i + '@example.test', random(), '198.51.100.9'));
      invalid(await login('blocked@example.test', random()));
    }
    assert.equal((await login('fresh@example.test', random(), '198.51.100.9')).status, 429);
    assert.equal((await login(' BLOCKED@example.test ', random())).status, 429);
  });
  await t.test('password change requires current password, invalidates old sessions', async () => {
    const body = { currentPassword: password, newPassword: nextPassword };
    assert.equal((await call('change-password', body)).status, 401);
    invalid(await call('change-password', { ...body, currentPassword: random() }, token));
    assert.equal((await call('change-password', { ...body, newPassword: 'short' }, token)).status, 400);
    assert.equal((await call('change-password', body, token)).status, 200);
    assert.equal((await call('projects', null, token)).status, 401);
    assert.equal((await call('me', null, token, undefined, true)).json.user, null);
    invalid(await login(email, password));
    const r = await login(email, nextPassword);
    assert.equal(r.status, 200);
    token = r.json.token;
    assert.equal(jwt.decode(token).tokenVersion, 1);
  });
  await t.test('CLI reset increments version and revokes token', async () => {
    assert.match((await seed(true)).stdout, /invalidated/);
    assert.equal((await call('projects', null, token)).status, 401);
    assert.equal((await Admin.findOne({ email })).tokenVersion, 2);
  });
});