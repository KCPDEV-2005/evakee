import 'dotenv/config';
import mongoose from 'mongoose';
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import Admin, { normalizeEmail, validPassword, hashPassword } from '../models/Admin.js';

async function prompt() {
  if (!process.stdin.isTTY || !process.stdout.isTTY) throw new Error('Terminal required');
  let hidden = false;
  const output = new Writable({
    write(chunk, encoding, done) {
      if (!hidden) process.stdout.write(chunk);
      done();
    },
  });
  const rl = createInterface({ input: process.stdin, output, terminal: true, historySize: 0 });
  const controller = new AbortController();
  rl.on('SIGINT', () => controller.abort());
  const options = { signal: controller.signal };
  try {
    const email = await rl.question('Email: ', options);
    process.stdout.write('Password (12+ characters): ');
    hidden = true;
    const password = await rl.question('', options);
    return { email, password };
  } finally {
    rl.close();
    process.stdout.write('\n');
  }
}

// Only this explicit migration path reads the old credential pair.
function migrationValues(prefix) {
  return { email: process.env[prefix + '_EMAIL'], password: process.env[prefix + '_PASSWORD'] };
}

async function main() {
  const args = process.argv.slice(2);
  if (args.some(a => !['--reset', '--from-env'].includes(a))) {
    console.error('Usage: npm run admin:create -- [--from-env] [--reset]');
    return false;
  }
  const migrate = args.includes('--from-env');
  const input = migrate ? migrationValues('ADMIN') : await prompt();
  const email = normalizeEmail(input.email);
  if (!email || !validPassword(input.password) || (migrate && /^\$(2[aby]|argon2\w*)\$/.test(input.password))) {
    console.error('Use a valid email and a password of 12+ characters, at most 72 UTF-8 bytes. For an existing hash, use the interactive prompt.');
    return false;
  }
  if (!process.env.MONGODB_URI) throw new Error('Missing database configuration');
  await mongoose.connect(process.env.MONGODB_URI);
  await Admin.init();
  const passwordHash = await hashPassword(input.password);
  const existing = await Admin.findOne({ email });
  if (existing) {
    if (!args.includes('--reset')) {
      console.error('Admin already exists. Use --reset to replace the password.');
      return false;
    }
    const result = await Admin.updateOne({ _id: existing._id, tokenVersion: existing.tokenVersion },
      { $set: { passwordHash }, $inc: { tokenVersion: 1 } }, { runValidators: true });
    if (!result.matchedCount) throw new Error('Concurrent change');
    console.log('Admin password reset. Previous sessions invalidated.');
  } else {
    await Admin.create({ email, passwordHash });
    console.log('Admin created.');
  }
  if (migrate) console.log('Remove the old admin email and password variables from all env files and deployment configuration now.');
  return true;
}

try {
  if (!await main()) process.exitCode = 1;
} catch (error) {
  console.error(error.code === 11000 ? 'Admin already exists.' : 'Admin operation failed. Check terminal and database configuration.');
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}