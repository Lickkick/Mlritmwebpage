require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const cookieParser = require('cookie-parser');
const path = require('node:path');
const fs = require('node:fs');

const { attachUser } = require('./auth');
const { startScheduler } = require('./services/scheduler');

const authRoutes = require('./routes/auth');
const opportunityRoutes = require('./routes/opportunities');
const circulationRoutes = require('./routes/circulation');
const formRoutes = require('./routes/forms');
const trackingRoutes = require('./routes/tracking');
const achievementRoutes = require('./routes/achievements');
const adminRoutes = require('./routes/admin');
const webhookRoutes = require('./routes/webhooks');

const app = express();
const PORT = Number(process.env.PORT || 4000);
const isProd = process.env.NODE_ENV === 'production';

app.set('trust proxy', 1);
app.use(helmet({ contentSecurityPolicy: false }));

const allowedOrigin = (process.env.ALLOWED_ORIGIN || process.env.APP_BASE_URL || '').trim();
app.use(cors({
  origin: (origin, cb) => {
    if (!origin || !isProd || !allowedOrigin) return cb(null, true);
    if (origin === allowedOrigin) return cb(null, true);
    return cb(new Error('Not allowed by CORS'));
  },
  credentials: true
}));

app.use(express.json({
  limit: '5mb',
  verify: (req, _res, buf) => {
    req.rawBody = buf;
  }
}));
app.use(cookieParser());
app.use(attachUser);

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many login attempts. Please wait 15 minutes and try again.' }
});

const sendLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many broadcast requests. Please wait before sending again.' }
});

const formLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many form submissions from this network. Please try again shortly.' }
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'IIC - MLRITM Opportunity Management Portal', date: new Date().toISOString() });
});

app.use('/api/auth/login', loginLimiter);
app.use('/api/auth', authRoutes);
app.use('/api/opportunities', opportunityRoutes);
app.use('/api/circulation/send', sendLimiter);
app.use('/api/circulation', circulationRoutes);
app.use('/api/forms', formLimiter, formRoutes);
app.use('/api/tracking', trackingRoutes);
app.use('/api/achievements', achievementRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/webhooks', webhookRoutes);

// Serve built React frontend in production/standalone mode
const clientDist = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

startScheduler();

app.listen(PORT, () => {
  console.log(`IIC - MLRITM Opportunity Management Portal running at http://localhost:${PORT}`);
});
