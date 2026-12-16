import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';

const cost = 12;
const hashPattern = /^\$2[ab]\$12\$[./A-Za-z0-9]{53}$/;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(value) {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && emailPattern.test(email) ? email : null;
}

export function validPassword(value) {
  return typeof value === 'string' && Buffer.byteLength(value) <= 72 && [...value].length >= 12;
}

export function hashPassword(value) {
  if (!validPassword(value)) throw new Error('Invalid password length');
  return bcrypt.hash(value, cost);
}

// Compute once, outside the request path. Never use a real account for a timing dummy.
const dummy = bcrypt.hashSync(randomBytes(32).toString('hex'), cost);
export async function matches(admin, password) {
  const ok = await bcrypt.compare(password, admin?.passwordHash || dummy);
  return Boolean(admin && ok);
}

const schema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, match: emailPattern, maxlength: 254 },
  passwordHash: { type: String, required: true, select: false, match: hashPattern },
  role: { type: String, enum: ['admin'], default: 'admin', required: true },
  tokenVersion: { type: Number, default: 0, min: 0, required: true },
  lastLoginAt: { type: Date, default: null },
}, { timestamps: true, toJSON: { transform: (_doc, obj) => { delete obj.passwordHash; } } });

export default mongoose.model('Admin', schema);