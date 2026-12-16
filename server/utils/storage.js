import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { v2 as cloudinary } from 'cloudinary';

export const root = fileURLToPath(new URL('../uploads', import.meta.url));
const temp = path.join(root, '.temp');
const day = 86400000;
const pair = /^(img_\d+(?:_[a-f0-9]{32})?)_(800|1800)\.webp$/;
const safe = /^[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/;

function siblings(name) {
  const match = pair.exec(name);
  return match ? [match[1] + '_800.webp', match[1] + '_1800.webp'] : [name];
}

// External URLs can protect a matching local file but never authorize deleting it.
function filename(ref, protect = false) {
  if (typeof ref !== 'string') return;
  let value = ref.split(/[?#]/)[0];
  if (/^https?:\/\//i.test(value)) {
    let host;
    try { host = new URL(value).hostname; } catch { return; }
    if (!protect && !/(^|\.)(localhost|127\.0\.0\.1|devtunnels\.ms|ngrok\.io|ngrok-free\.app|trycloudflare\.com|loca\.lt)$/.test(host)) return;
    value = value.replace(/^https?:\/\/[^/]+/i, '');
  }
  const match = /^\/?uploads\/([^/]+)$/.exec(value);
  if (!match) return;
  let name = match[1];
  if (protect) {
    try { name = decodeURIComponent(name); } catch { return; }
  }
  if (safe.test(name) && !name.includes('..')) return name;
}

function names(value, protect = false, out = new Set()) {
  if (typeof value === 'string') {
    const name = filename(value, protect);
    if (name) for (const file of siblings(name)) out.add(file);
    else if (!protect && value && !/^https?:\/\//i.test(value) && !/^\/placeholders\/[\w-]+\.webp$/.test(value)) {
      throw new Error('Unsafe upload reference');
    }
  } else if (value && typeof value === 'object' && !value._bsontype && !Buffer.isBuffer(value)) {
    for (const item of Object.values(value)) names(item, protect, out);
  }
  return out;
}

function images(doc) {
  const data = doc?.toObject ? doc.toObject() : doc;
  return [data?.coverImage, data?.heroImage, ...(data?.gallery || [])]
    .flatMap(item => typeof item === 'string' ? [item] : [item?.url, item?.urlLarge]);
}

async function directory(dir, create = false) {
  if (create) await fs.mkdir(dir, { recursive: true });
  const info = await fs.lstat(dir);
  if (!info.isDirectory() || await fs.realpath(dir) !== path.resolve(dir)) {
    throw new Error('Unsafe upload directory ' + dir);
  }
}

async function inspect(dir, name) {
  if (![root, temp].includes(dir) || !safe.test(name) || name.includes('..')) throw new Error('Unsafe filename');
  await directory(root);
  if (dir === temp) await directory(temp);
  const file = path.resolve(dir, name);
  if (path.dirname(file) !== dir) throw new Error('Unsafe path');
  const stat = await fs.lstat(file).catch(error => {
    if (error.code !== 'ENOENT') throw error;
  });
  if (stat && !stat.isFile()) throw new Error('Refusing non-regular file ' + file);
  return { file, stat };
}

// These two local databases have shared this upload directory. Include arbitrary
// content collections (including drafts, settings and signals) in the keep set.
async function references() {
  const db = mongoose.connection.db;
  const databases = [db];
  if (['evakee', 'k95_portfolio'].includes(db.databaseName)) {
    const other = db.databaseName === 'evakee' ? 'k95_portfolio' : 'evakee';
    databases.push(mongoose.connection.getClient().db(other));
  }
  const keep = new Set();
  const counts = new Map();
  for (const source of databases) {
    let projects = 0;
    for (const { name } of await source.listCollections({}, { nameOnly: true }).toArray()) {
      if (name.startsWith('system.')) continue;
      for await (const record of source.collection(name).find({})) {
        if (name === 'projects') projects++;
        names(record, true, keep);
      }
    }
    counts.set(source.databaseName, projects);
  }
  return { keep: new Set([...keep].map(name => name.toLowerCase())), counts };
}

// Serialize saves, expiry and the standalone cleanup across local processes.
let tail = Promise.resolve();
export function exclusive(work) {
  const task = tail.then(async () => {
    await directory(root, true);
    const lock = path.join(root, '.storage-lock');
    for (let attempt = 0; ; attempt++) {
      try { await fs.mkdir(lock); break; }
      catch (error) {
        if (error.code !== 'EEXIST' || attempt >= 200) throw error;
        await new Promise(resolve => setTimeout(resolve, 50));
      }
    }
    try { return await work(); }
    finally { await fs.rmdir(lock).catch(error => console.error('Unlock failed', error)); }
  });
  tail = task.catch(() => {});
  return task;
}

export async function saveFile(buffer, name) {
  if (process.env.CLOUDINARY_URL) {
    cloudinary.config();
    return new Promise((resolve, reject) => {
      cloudinary.uploader.upload_stream(
        { folder: 'evakee', resource_type: 'image', format: 'webp' },
        (error, result) => error ? reject(error) : resolve(result.secure_url)
      ).end(buffer);
    });
  }
  await directory(root, true);
  await directory(temp, true);
  const { file } = await inspect(temp, name);
  await fs.writeFile(file, buffer, { flag: 'wx' });
  return '/uploads/' + name;
}

export async function preview(req, res, next) {
  if (!pair.test(req.params.name)) return next();
  try {
    const { file, stat } = await inspect(temp, req.params.name);
    if (!stat) return next();
    res.set('Cache-Control', 'no-store');
    res.sendFile(file, { dotfiles: 'allow' }, error => {
      if (error) next(error);
    });
  } catch (error) { next(error.code === 'ENOENT' ? undefined : error); }
}

async function deleteFiles(files, dir, reason, keep) {
  for (const name of files) {
    try {
      if (keep.has(name.toLowerCase())) {
        console.info('[uploads] kept shared', name, reason);
        continue;
      }
      const { file, stat } = await inspect(dir, name);
      if (!stat) { console.warn('[uploads] missing', file, reason); continue; }
      await fs.unlink(file);
      console.info('[uploads] deleted', file, reason);
    } catch (error) {
      console.error('[uploads] cleanup failed', name, reason, error);
    }
  }
}

export async function changeProject(before, after, write) {
  const oldRefs = images(before);
  const prior = names(oldRefs, true);
  const next = names(images(after));
  const moved = [];
  let result;
  try {
    for (const name of next) {
      if (prior.has(name)) continue;
      if ((await inspect(root, name)).stat) continue;
      const staged = await inspect(temp, name);
      if (!staged.stat) throw new Error('Missing new upload ' + name);
      await fs.rename(staged.file, path.join(root, name));
      moved.push(name);
    }
    result = await write();
    if (!result) throw new Error('Project write did not match');
  } catch (error) {
    // An interrupted MongoDB write may have committed. Verify before rollback.
    if (moved.length) {
      try {
        const { keep } = await references();
        for (const name of moved) {
          if (!keep.has(name.toLowerCase())) await fs.rename(path.join(root, name), path.join(temp, name));
        }
      } catch (rollback) { console.error('[uploads] rollback failed', rollback); }
    }
    throw error;
  }
  const reason = (after ? 'edited ' : 'deleted ') + String(before?._id);
  try {
    const dropped = new Set();
    for (const ref of oldRefs) {
      const name = filename(ref);
      if (!name && ref && !/^https?:|^\/placeholders\//.test(ref)) console.warn('[uploads] refused', ref, reason);
      if (name && pair.test(name)) for (const file of siblings(name)) if (!next.has(file)) dropped.add(file);
    }
    if (dropped.size) await deleteFiles(dropped, root, reason, (await references()).keep);
  } catch (error) { console.error('[uploads] cleanup failed', reason, error); }
  return result;
}

async function list(dir) {
  const files = [];
  await directory(dir);
  for (const name of (await fs.readdir(dir)).sort()) {
    if (dir === root && ['.temp', '.storage-lock'].includes(name)) continue;
    try {
      const { stat } = await inspect(dir, name);
      if (stat) files.push({ name, stat });
    } catch (error) { console.warn('[uploads] skipped', name, error.message); }
  }
  return files;
}

export async function expire() {
  await directory(temp, true);
  const stale = (await list(temp)).filter(({ stat }) => stat.mtimeMs < Date.now() - day);
  if (stale.length) await deleteFiles(stale.map(f => f.name), temp, 'unsaved over 24h', (await references()).keep);
}

export async function cleanup(remove) {
  const { keep, counts } = await references();
  for (const [db, count] of counts) console.log('Checked', db, count, 'projects');
  if (![...counts.values()].some(Boolean) || !keep.size) throw new Error('No projects or local references. Verify MONGODB_URI.');
  if (!counts.get(mongoose.connection.name)) {
    if (remove) throw new Error('Configured database has no projects. Verify MONGODB_URI before deleting.');
    console.warn('Configured database is empty. Dry run includes the companion database.');
  }
  const files = (await list(root)).filter(f => !keep.has(f.name.toLowerCase()));
  for (const { name, stat } of files) console.log(name, stat.size, 'bytes');
  console.log(remove ? 'Delete' : 'Dry run', files.length, 'orphans,', files.reduce((n, f) => n + f.stat.size, 0), 'bytes');
  if (remove) await deleteFiles(files.map(f => f.name), root, 'orphan cleanup', keep);
}

