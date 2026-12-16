import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';

import projectsRouter from './routes/projects.js';
import adminRouter from './routes/admin.js';
import inquiriesRouter from './routes/inquiries.js';
import { preview, exclusive, expire } from './utils/storage.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1);
const PORT = process.env.PORT || 5001;
const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) {
  throw new Error('MONGODB_URI environment variable is missing');
}

// Security headers with relaxed cross-origin resource policy for served static assets
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: false,
  })
);

const allowedOrigins = [
  'http://localhost:5173',
  'http://localhost:4173',
  'https://evakee.com',
  'https://www.evakee.com',
  'https://final-teal-dogfish-32.hostingersite.com',
  'https://actual-lightyellow-leopard-20.hostingersite.com',
];

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-Requested-With',
      'Accept',
      'Origin',
    ],
  })
);


app.use(cookieParser());
app.use(express.json());

// Serve local uploads statically with CORS and immutable caching
const uploadsDir = path.join(__dirname, 'uploads');
app.use(
  '/uploads',
  cors(),
  express.static(uploadsDir, {
    maxAge: '1y',
    immutable: true,
    setHeaders: (res) => {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.setHeader('Access-Control-Allow-Origin', '*');
    },
  })
);

app.get('/uploads/:name', cors(), preview);

// Routes
app.use('/api/projects', projectsRouter);
app.use('/api/admin', adminRouter);
app.use('/api/inquiries', inquiriesRouter);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', uptime: process.uptime() });
});

async function start() {
  try {
    await mongoose.connect(MONGODB_URI);
    const sweep = () => exclusive(expire).catch(error => console.error('[uploads] expiry failed', error));
    sweep();
    setInterval(sweep, 60 * 60 * 1000).unref();
   console.log('[Database] MongoDB connected successfully');

    app.listen(PORT, () => {
      console.log(`[Server] Running on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('[Server] Failed to connect to DB or start:', err);
    process.exit(1);
  }
}

start();


