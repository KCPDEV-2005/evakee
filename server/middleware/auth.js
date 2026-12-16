import jwt from 'jsonwebtoken';
import Admin from '../models/Admin.js';

export function issueToken(admin) {
  return jwt.sign({
    sub: String(admin._id), email: admin.email, isAdmin: true, tokenVersion: admin.tokenVersion,
  }, process.env.JWT_SECRET, { expiresIn: '7d' });
}

export async function currentAdmin(req) {
  const token = req.cookies?.admin_token || req.headers.authorization?.replace(/^Bearer\s+/, '');
  if (!token) return null;
  let claims;
  try {
    claims = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch { return null; }
  if (claims.isAdmin !== true || typeof claims.sub !== 'string' || !/^[a-f0-9]{24}$/.test(claims.sub) ||
      typeof claims.email !== 'string' || !Number.isSafeInteger(claims.tokenVersion)) return null;
  const active = await Admin.exists({
    _id: claims.sub, email: claims.email, role: 'admin', tokenVersion: claims.tokenVersion,
  });
  return active ? claims : null;
}

export async function requireAdmin(req, res, next) {
  try {
    req.admin = await currentAdmin(req);
    if (!req.admin) return res.status(401).json({ error: 'Invalid or expired session token' });
    next();
  } catch {
    res.status(503).json({ error: 'Authentication unavailable' });
  }
}
