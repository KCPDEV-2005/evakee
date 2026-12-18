import express from 'express';
import Project from '../models/Project.js';
import SiteSetting from '../models/SiteSetting.js';
import { flattenProject } from '../utils/flatten.js';

const router = express.Router();
const published = { status: 'published' };

// GET /api/projects?lang=
router.get('/', async (req, res) => {
  try {
    const { lang = 'en' } = req.query;
    // Public routes return only status 'published'
    if (req.query.includeCounts === '1') {
      // Count the same documents returned by this read, even during admin writes.
      const [result] = await Project.aggregate([
        { $match: published },
        { $sort: { order: 1 } },
        { $facet: {
          projects: [{ $match: {} }],
          totals: [{ $group: {
            _id: null,
            total: { $sum: 1 },
            selected: { $sum: { $cond: [{ $eq: ['$featured', true] }, 1, 0] } },
          } }],
        } },
      ]);
      const { total = 0, selected = 0 } = result.totals[0] || {};
      const categories = new Map();
      for (const project of result.projects) {
        const seen = new Set();
        for (const raw of project.category || []) {
          const label = typeof raw === 'string' ? raw.trim() : '';
          const slug = label.toUpperCase();
          if (!slug || slug === 'ALL' || seen.has(slug)) continue;
          seen.add(slug);
          if (!categories.has(slug)) categories.set(slug, { slug, label, count: 0 });
          categories.get(slug).count++;
        }
      }
      return res.set('Cache-Control', 'no-store').json({
        projects: result.projects.map(p => flattenProject(p, lang)),
        counts: { total, selected, categories: [...categories.values()] },
      });
    }
    const projects = await Project.find(published).sort({ order: 1 });
    const flattened = projects.map((p) => flattenProject(p, lang));
    res.json(flattened);
  } catch (error) {
    console.error('Error fetching projects:', error);
    res.status(500).json({ error: 'Failed to fetch projects' });
  }
});

// GET /api/projects/filter-categories
router.get('/filter-categories', async (req, res) => {
  try {
    const setting = await SiteSetting.findOne({ key: 'filterCategories' });
    res.json({ categories: Array.isArray(setting?.value) ? setting.value : null });
  } catch (error) {
    console.error('Error fetching filter categories:', error);
    res.status(500).json({ error: 'Failed to fetch filter categories' });
  }
});

// GET /api/projects/:slug?lang=
router.get('/:slug', async (req, res) => {
  try {
    const { slug } = req.params;
    const { lang = 'en' } = req.query;

    const project = await Project.findOne({ slug, status: 'published' });
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    // Find all published projects sorted by order for next project wrapping
    const allPublished = await Project.find({ status: 'published' }).sort({ order: 1 });
    const currentIndex = allPublished.findIndex((p) => p.slug === slug);

    let nextProject = null;
    if (allPublished.length > 1 && currentIndex !== -1) {
      const nextIdx = (currentIndex + 1) % allPublished.length;
      const nextP = allPublished[nextIdx];
      const flatNext = flattenProject(nextP, lang);
      nextProject = {
        slug: flatNext.slug,
        title: flatNext.title,
        coverImage: flatNext.coverImage,
      };
    } else if (allPublished.length === 1) {
      const flatOnly = flattenProject(allPublished[0], lang);
      nextProject = {
        slug: flatOnly.slug,
        title: flatOnly.title,
        coverImage: flatOnly.coverImage,
      };
    }

    const flattened = flattenProject(project, lang);
    flattened.nextProject = nextProject;

    res.json(flattened);
  } catch (error) {
    console.error('Error fetching project by slug:', error);
    res.status(500).json({ error: 'Failed to fetch project' });
  }
});

export default router;
