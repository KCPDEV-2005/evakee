import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import sharp from 'sharp';
import Project from '../models/Project.js';
import Inquiry from '../models/Inquiry.js';
import SiteSetting from '../models/SiteSetting.js';
import { requireAdmin } from '../middleware/auth.js';
import { randomUUID } from 'node:crypto';
import { saveFile, exclusive, changeProject } from '../utils/storage.js';

const router = express.Router();

// Rate-limit login to 10 requests per 15 min
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { error: 'Too many login attempts, please try again after 15 minutes' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Multer memory storage (max 15MB, jpg/png/webp only)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPG, PNG, and WebP images are allowed'));
    }
  },
});

function generateSlug(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// -------------------------------------------------------------
// Authentication Routes
// -------------------------------------------------------------

// POST /api/admin/login
router.post('/login', loginLimiter, async (req, res) => {
  try {
    const { email, password } = req.body;
    const adminEmail = process.env.ADMIN_EMAIL || 'admin@evakee.com';
    const adminPass = process.env.ADMIN_PASSWORD || 'adminpassword123';
    const jwtSecret = process.env.JWT_SECRET || 'evakee_super_secure_jwt_secret_key_2026';

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password required' });
    }

    if (email.toLowerCase().trim() !== adminEmail.toLowerCase().trim()) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Hash or direct comparison (handles both hashed and plain text admin password)
    const isMatch = adminPass.startsWith('$2')
      ? await bcrypt.compare(password, adminPass)
      : password === adminPass;

    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = jwt.sign({ email: adminEmail, isAdmin: true }, jwtSecret, {
      expiresIn: '7d',
    });

    res.cookie('admin_token', token, {
      httpOnly: true,
      sameSite: 'none',
      secure: true,
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });

    res.json({ success: true, email: adminEmail, token });
  } catch (err) {
    console.error('[Admin Login Error]:', err);
    res.status(500).json({ error: 'Login failed' });
  }
});

// POST /api/admin/logout
router.post('/logout', (req, res) => {
  res.clearCookie('admin_token', {
    httpOnly: true,
    sameSite: 'none',
    secure: true,
  });
  res.json({ success: true });
});

// GET /api/admin/me
router.get('/me', (req, res) => {
  try {
    const token = req.cookies?.admin_token || req.headers.authorization?.replace(/^Bearer\s+/, '');
    if (!token) {
      return res.json({ user: null });
    }
    const secret = process.env.JWT_SECRET || 'evakee_super_secure_jwt_secret_key_2026';
    const decoded = jwt.verify(token, secret);
    if (!decoded || !decoded.isAdmin) {
      return res.json({ user: null });
    }
    return res.json({ user: decoded });
  } catch (err) {
    return res.json({ user: null });
  }
});

// -------------------------------------------------------------
// Image Upload Route
// -------------------------------------------------------------

// POST /api/admin/upload
router.post('/upload', requireAdmin, upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No image file provided' });
    }

    const buffer = req.file.buffer;
    const metadata = await sharp(buffer).metadata();
    const origWidth = metadata.width || 800;
    const origHeight = metadata.height || 600;
    const aspect = Number((origWidth / origHeight).toFixed(3));

    const timestamp = Date.now();
    const baseName = `img_${timestamp}_${randomUUID().replaceAll('-', '')}`;

    // Standard webp (800px wide)
    const buffer800 = await sharp(buffer)
      .resize({ width: 800, withoutEnlargement: true })
      .webp({ quality: 90 })
      .toBuffer();

    // Large webp (2560px max width for ultra-sharp full screen / retina hero display)
    const buffer1800 = await sharp(buffer)
      .resize({ width: 2560, withoutEnlargement: true })
      .webp({ quality: 95 })
      .toBuffer();

    const url = await saveFile(buffer800, `${baseName}_800.webp`);
    const urlLarge = await saveFile(buffer1800, `${baseName}_1800.webp`);

    res.json({
      url,
      urlLarge,
      width: origWidth,
      height: origHeight,
      aspect,
    });
  } catch (err) {
    console.error('[Upload Error]:', err);
    res.status(500).json({ error: 'Failed to process and upload image' });
  }
});

// -------------------------------------------------------------
// Admin Project CRUD
// -------------------------------------------------------------

// GET /api/admin/projects
router.get('/projects', requireAdmin, async (req, res) => {
  try {
    const projects = await Project.find().sort({ order: 1 });
    res.json(projects);
  } catch (err) {
    console.error('[Admin Get Projects Error]:', err);
    res.status(500).json({ error: 'Failed to fetch projects' });
  }
});

// GET /api/admin/projects/:id
router.get('/projects/:id', requireAdmin, async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    res.json(project);
  } catch (err) {
    console.error('[Admin Get Project Error]:', err);
    res.status(500).json({ error: 'Failed to fetch project' });
  }
});

// POST /api/admin/projects
router.post('/projects', requireAdmin, async (req, res) => {
  try {
    const data = { ...req.body };

    // Auto-generate unique slug
    let baseSlug = data.slug
      ? generateSlug(data.slug)
      : generateSlug(data.title?.en || data.title?.it || 'untitled');

    if (!baseSlug) baseSlug = 'project';

    let uniqueSlug = baseSlug;
    let count = 1;
    while (await Project.findOne({ slug: uniqueSlug })) {
      uniqueSlug = `${baseSlug}-${count++}`;
    }
    data.slug = uniqueSlug;

    // Order defaulting
    if (data.order === undefined) {
      const highest = await Project.findOne().sort({ order: -1 });
      data.order = highest ? highest.order + 1 : 0;
    }

    if (data.showRoles !== undefined) {
      data.showRoles = Boolean(data.showRoles);
    }
    if (data.showInfo !== undefined) {
      data.showInfo = Boolean(data.showInfo);
    }
    if (Array.isArray(data.concept)) {
      data.concept = data.concept.map((sec) => ({
        ...sec,
        visible: sec.visible !== undefined ? Boolean(sec.visible) : true,
      }));
    }

    const project = new Project(data);
    const created = await exclusive(() => changeProject(null, project, () => project.save()));
    res.status(201).json(created);
  } catch (err) {
    console.error('[Admin Create Project Error]:', err);
    res.status(500).json({ error: 'Failed to create project' });
  }
});

// PATCH /api/admin/projects/reorder
router.patch('/projects/reorder', requireAdmin, async (req, res) => {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids)) {
      return res.status(400).json({ error: 'Array of project ids required' });
    }

    const updateOps = ids.map((id, index) =>
      Project.findByIdAndUpdate(id, { order: index })
    );
    await Promise.all(updateOps);

    res.json({ success: true, count: ids.length });
  } catch (err) {
    console.error('[Admin Reorder Error]:', err);
    res.status(500).json({ error: 'Failed to reorder projects' });
  }
});

// PUT /api/admin/projects/:id
router.put('/projects/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const data = { ...req.body };

    if (data.slug) {
      const existing = await Project.findOne({ slug: data.slug, _id: { $ne: id } });
      if (existing) {
        return res.status(400).json({ error: 'Slug must be unique' });
      }
    }

    if (data.showRoles !== undefined) {
      data.showRoles = Boolean(data.showRoles);
    }
    if (data.showInfo !== undefined) {
      data.showInfo = Boolean(data.showInfo);
    }
    if (Array.isArray(data.concept)) {
      data.concept = data.concept.map((sec) => ({
        ...sec,
        visible: sec.visible !== undefined ? Boolean(sec.visible) : true,
      }));
    }

    const updated = await exclusive(async () => {
      const project = await Project.findById(id);
      if (!project) return null;
      const before = project.toObject();
      for (const key of Object.keys(data)) {
        if (key.startsWith('$') || key.includes('.') || ['_id', '__v', 'createdAt', 'updatedAt'].includes(key)) continue;
        if (Project.schema.pathType(key) !== 'adhocOrUndefined') project.set(key, data[key]);
      }
      return changeProject(before, project, () => project.save());
    });
    if (!updated) {
      return res.status(404).json({ error: 'Project not found' });
    }

    res.json(updated);
  } catch (err) {
    console.error('[Admin Update Project Error]:', err);
    res.status(500).json({ error: 'Failed to update project' });
  }
});

// DELETE /api/admin/projects/:id
router.delete('/projects/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await exclusive(async () => {
      const project = await Project.findById(id).lean();
      if (!project) return null;
      return changeProject(project, null, () => Project.findByIdAndDelete(id));
    });
    if (!deleted) {
      return res.status(404).json({ error: 'Project not found' });
    }
    res.json({ success: true, id });
  } catch (err) {
    console.error('[Admin Delete Project Error]:', err);
    res.status(500).json({ error: 'Failed to delete project' });
  }
});

// -------------------------------------------------------------
// Inquiries Admin Routes
// -------------------------------------------------------------

// GET /api/admin/inquiries
router.get('/inquiries', requireAdmin, async (req, res) => {
  try {
    const { search, service, startDate, endDate, status } = req.query;

    const query = {};

    if (service && service !== 'ALL') {
      query.service = service;
    }

    if (status && status !== 'ALL') {
      query.status = status;
    }

    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) {
        query.createdAt.$gte = new Date(startDate);
      }
      if (endDate) {
        // end of day for endDate
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        query.createdAt.$lte = end;
      }
    }

    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      query.$or = [
        { name: regex },
        { company: regex },
        { email: regex },
        { phone: regex },
        { message: regex },
        { budget: regex },
      ];
    }

    const inquiries = await Inquiry.find(query).sort({ createdAt: -1 });
    res.json(inquiries);
  } catch (err) {
    console.error('[Admin Inquiries Error]:', err);
    res.status(500).json({ error: 'Failed to fetch inquiries' });
  }
});

// PATCH /api/admin/inquiries/:id/status
router.patch('/inquiries/:id/status', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const inquiry = await Inquiry.findByIdAndUpdate(id, { status }, { new: true });
    if (!inquiry) {
      return res.status(404).json({ error: 'Inquiry not found' });
    }
    res.json(inquiry);
  } catch (err) {
    console.error('[Admin Update Inquiry Status Error]:', err);
    res.status(500).json({ error: 'Failed to update inquiry status' });
  }
});

// DELETE /api/admin/inquiries/:id
router.delete('/inquiries/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await Inquiry.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ error: 'Inquiry not found' });
    }
    res.json({ success: true, id });
  } catch (err) {
    console.error('[Admin Delete Inquiry Error]:', err);
    res.status(500).json({ error: 'Failed to delete inquiry' });
  }
});

// PUT /api/admin/filter-categories
router.put('/filter-categories', requireAdmin, async (req, res) => {
  try {
    const { categories } = req.body;
    const normalized = Array.isArray(categories)
      ? [...new Set(categories.map((c) => String(c).trim().toUpperCase()).filter(Boolean))]
      : [];
    await SiteSetting.findOneAndUpdate(
      { key: 'filterCategories' },
      { key: 'filterCategories', value: normalized },
      { upsert: true, new: true }
    );
    res.json({ categories: normalized });
  } catch (error) {
    console.error('Error saving filter categories:', error);
    res.status(500).json({ error: 'Failed to save filter categories' });
  }
});

export default router;

