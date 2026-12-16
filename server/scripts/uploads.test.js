import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import express from 'express';
import sharp from 'sharp';

test('admin upload lifecycle on disposable copies', async t => {
  const dir = await fs.mkdtemp(path.join(await fs.realpath(os.tmpdir()), 'evakee-test-'));
  const uploads = path.join(dir, 'uploads');
  const temp = path.join(uploads, '.temp');
  const socket = net.createServer().listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const port = socket.address().port;
  socket.close();
  await once(socket, 'close');
  const mongo = spawn('mongod', ['--dbpath', dir, '--port', String(port), '--bind_ip', '127.0.0.1',
    '--nounixsocket', '--logpath', path.join(dir, 'mongod.log')]);
  let server;
  t.after(async () => {
    server?.closeAllConnections();
    server?.close();
    await mongoose.disconnect();
    if (mongo.exitCode === null && mongo.pid) {
      const stopped = once(mongo, 'exit');
      mongo.kill('SIGTERM');
      await stopped;
    }
    // Only the mkdtemp test sandbox, including the disposable database.
    await fs.rm(dir, { recursive: true, force: true });
  });
  await mongoose.connect('mongodb://127.0.0.1:' + port + '/upload_test', { serverSelectionTimeoutMS: 10000 });
  const db = mongoose.connection.db;
  assert.equal((await db.admin().serverStatus()).pid, mongo.pid);
  const env = dotenv.parse(await fs.readFile('.env'));
  const source = new mongoose.mongo.MongoClient(env.MONGODB_URI || 'mongodb://127.0.0.1:27017/k95_portfolio');
  try {
    const original = source.db(process.env.UPLOAD_TEST_SOURCE || undefined);
    for (const name of ['projects', 'sitesettings', 'signals']) {
      const docs = await original.collection(name).find({}).toArray();
      if (docs.length) await db.collection(name).insertMany(docs);
      console.log('Copied', docs.length, name);
    }
  } finally { await source.close(); }
  for (const name of ['package.json', 'routes', 'models', 'middleware', 'utils', 'uploads']) {
    await fs.cp(name, path.join(dir, name), { recursive: true, filter: async file =>
      !['.temp', '.storage-lock'].includes(path.basename(file)) && !(await fs.lstat(file)).isSymbolicLink() });
  }
  await fs.symlink(path.resolve('node_modules'), path.join(dir, 'node_modules'), 'dir');
  delete process.env.CLOUDINARY_URL;
  process.env.JWT_SECRET = 'ephemeral-test-only';
  const load = name => import(pathToFileURL(path.join(dir, name)));
  const { default: router } = await load('routes/admin.js');
  const { default: Admin, hashPassword } = await load('models/Admin.js');
  const { issueToken } = await load('middleware/auth.js');
  const admin = await Admin.create({
    email: 'uploads@example.test',
    passwordHash: await hashPassword(new mongoose.Types.ObjectId().toString()),
  });
  const token = issueToken(admin);
  const storage = await load('utils/storage.js');
  assert.equal(storage.root, uploads);
  const app = express();
  app.use(express.json());
  app.use('/api/admin', router);
  app.get('/uploads/:name', storage.preview);
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;
  async function api(method, route, data, status = 200) {
    const headers = { Authorization: 'Bearer ' + token };
    const form = data instanceof FormData;
    if (!form) headers['Content-Type'] = 'application/json';
    const res = await fetch(origin + '/api/admin/' + route, {
      method, headers, body: form ? data : JSON.stringify(data)
    });
    const result = await res.json();
    assert.equal(res.status, status, JSON.stringify(result));
    return result;
  }
  const bytes = await sharp({ create: { width: 10, height: 10, channels: 3, background: 'red' } }).png().toBuffer();
  async function upload() {
    const body = new FormData();
    body.append('image', new Blob([bytes], { type: 'image/png' }), 'photo.png');
    return api('POST', 'upload', body);
  }
  const files = image => [image.url, image.urlLarge].map(v => path.basename(v));
  const staged = image => files(image).map(n => '.temp/' + n);
  const listing = async () => [
    ...(await fs.readdir(uploads)).filter(n => n !== '.temp'),
    ...(await fs.readdir(temp)).map(n => '.temp/' + n)
  ].sort();
  await fs.mkdir(temp, { recursive: true });
  console.log('Baseline', (await listing()).length, 'files');
  async function verify(before, removed, added = []) {
    const after = await listing();
    const expected = before.filter(n => !removed.includes(n)).concat(added).sort();
    for (const n of removed) assert.ok(before.includes(n));
    assert.deepEqual(after, expected);
    console.log('Listing', before.length, '->', after.length, 'before only', before.filter(n => !after.includes(n)),
      'after only', after.filter(n => !before.includes(n)));
  }
  const create = async data => 'projects/' + (await api('POST', 'projects', data, 201))._id;
  await t.test('delete cover, hero and gallery', async () => {
    const [a,b,c] = await Promise.all([upload(), upload(), upload()]);
    const id = await create({ coverImage:a, heroImage:b, gallery:[c] });
    const before = await listing();
    await api('DELETE', id);
    await verify(before, [a,b,c].flatMap(files));
  });
  await t.test('remove one gallery image', async () => {
    const a = await upload(), b = await upload();
    const id = await create({ gallery:[a,b] });
    const before = await listing();
    await api('PUT', id, { gallery:[b] });
    await verify(before, files(a));
  });
  await t.test('replace cover and gallery', async () => {
    const a = await upload(), b = await upload();
    const id = await create({ coverImage:a, gallery:[b] });
    const c = await upload(), d = await upload();
    const before = await listing();
    await api('PUT', id, { coverImage:c, gallery:[d] });
    await verify(before, [...files(a), ...files(b), ...staged(c), ...staged(d)], [...files(c), ...files(d)]);
  });
  await t.test('edit list and reorder', async () => {
    const [a,b,c,d] = await Promise.all([upload(), upload(), upload(), upload()]);
    const id = await create({ gallery:[a,b,c,d] });
    const before = await listing();
    await api('PUT', id, { gallery:[d,b] });
    await verify(before, [...files(a), ...files(c)]);
  });
  await t.test('unsaved preview, fresh and expired', async () => {
    const a = await upload();
    const before = await listing();
    assert.equal((await fetch(origin + a.url)).status, 200);
    await storage.exclusive(storage.expire);
    await verify(before, []);
    for (const name of files(a)) await fs.utimes(path.join(temp, name), 1, 1);
    await storage.exclusive(storage.expire);
    await verify(before, staged(a));
  });
  await t.test('shared by another project, then signal and setting', async () => {
    const a = await upload();
    const id = await create({ coverImage:a });
    const second = await create({ gallery:[{ url:a.urlLarge }] });
    const before = await listing();
    await api('DELETE', id);
    await verify(before, []);
    await db.collection('signals').insertOne({ image:a.url });
    await db.collection('sitesettings').insertOne({ key:'test-image', value:{ image:a.urlLarge } });
    await api('DELETE', second);
    await verify(before, []);
  });
  await t.test('traversal, absolute paths and symlink outside', async () => {
    const outside = path.join(dir, 'sentinel');
    await fs.writeFile(outside, 'safe');
    const name = 'img_42_800.webp';
    await fs.symlink(outside, path.join(uploads, name));
    const id = await create({});
    const before = await listing();
    for (const url of [outside, '/uploads/../sentinel', '/uploads/%2e%2e%2fsentinel', '/uploads/' + name]) {
      await api('PUT', id, { coverImage:{ url } }, 500);
    }
    const bad = await db.collection('projects').insertOne({ slug:'unsafe-test', coverImage:{url:outside},
      heroImage:{url:'/uploads/../sentinel'}, gallery:[{url:'/uploads/' + name}] });
    await api('DELETE', 'projects/' + bad.insertedId);
    assert.equal(await fs.readFile(outside, 'utf8'), 'safe');
    await verify(before, []);
  });
  await t.test('failed save keeps old and restores staged files', async () => {
    const a = await upload(), b = await upload();
    const id = await create({ coverImage:a });
    const before = await listing();
    await api('PUT', id, { coverImage:b, status:'invalid' }, 500);
    assert.equal((await api('GET', id)).coverImage.url, a.url);
    await verify(before, []);
  });
  await t.test('missing files do not block deletion', async () => {
    const record = await db.collection('projects').insertOne({ slug:'missing-test', coverImage:{url:'/uploads/img_99_800.webp'} });
    const before = await listing();
    await api('DELETE', 'projects/' + record.insertedId);
    await verify(before, []);
  });
});