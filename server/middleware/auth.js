import jwt from 'jsonwebtoken';

export function requireAdmin(req, res, next) {
  try {
    const token = req.cookies?.admin_token || req.headers.authorization?.replace(/^Bearer\s+/, '');

    if (!token) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const secret = process.env.JWT_SECRET || 'evakee_super_secure_jwt_secret_key_2026';
    const decoded = jwt.verify(token, secret);

    if (!decoded || !decoded.isAdmin) {
      return res.status(403).json({ error: 'Admin privilege required' });
    }

    req.admin = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired session token' });
  }
}

