const crypto = require('node:crypto');
const { db } = require('./db');

const COOKIE_NAME = 'iic_session';
const SECRET = process.env.SESSION_SECRET || 'iic-mlritm-dev-secret-2026-change-in-prod';

function signToken(payloadObj) {
  const payload = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
  const sig = crypto.createHmac('sha256', SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token) {
  if (!token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const expectedSig = crypto.createHmac('sha256', SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (data.exp && Date.now() > data.exp) return null;
    return data;
  } catch {
    return null;
  }
}

function setSessionCookie(res, user) {
  const token = signToken({
    uid: user.id,
    role: user.role,
    department: user.department || null,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000
  });
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000
  });
}

function clearSessionCookie(res) {
  res.clearCookie(COOKIE_NAME);
}

function attachUser(req, _res, next) {
  const token = req.cookies?.[COOKIE_NAME];
  const decoded = verifyToken(token);
  if (decoded?.uid) {
    const user = db.prepare('SELECT id, name, email, role, department, is_active FROM users WHERE id = ?').get(decoded.uid);
    if (user && user.is_active) {
      req.user = user;
    }
  }
  next();
}

function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  next();
}

function requireSuperAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  if (req.user.role !== 'super_admin') {
    return res.status(403).json({ error: 'Super Admin permission required' });
  }
  next();
}

module.exports = {
  setSessionCookie,
  clearSessionCookie,
  attachUser,
  requireAuth,
  requireSuperAdmin
};
