const express = require('express');
const { db, verifyPassword, logAudit } = require('../db');
const { setSessionCookie, clearSessionCookie, requireAuth } = require('../auth');

const router = express.Router();

router.post('/login', (req, res) => {
  const { email = '', password = '' } = req.body || {};
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  const user = db.prepare('SELECT * FROM users WHERE lower(email) = ?').get(cleanEmail);
  if (!user || !user.is_active || !verifyPassword(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid institutional email or password' });
  }

  setSessionCookie(res, user);
  logAudit(user, 'LOGIN', 'user', user.id, `Logged in as ${user.role}`);

  res.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      department: user.department
    }
  });
});

router.post('/logout', (req, res) => {
  if (req.user) {
    logAudit(req.user, 'LOGOUT', 'user', req.user.id, 'User logged out');
  }
  clearSessionCookie(res);
  res.json({ ok: true });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

module.exports = router;
