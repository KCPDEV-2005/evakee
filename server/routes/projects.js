import express from 'express';
import Project from '../models/Project.js';
import SiteSetting from '../models/SiteSetting.js';
import { flattenProject } from '../utils/flatten.js';

const router = express.Router();

// GET /api/projects?lang=
router.get('/', async (req, res) => {
  try {
    const { lang = 'en' } = req.query;
    // Public routes return only status 'published'
    const projects = await Project.find({ status: 'published' }).sort({ order: 1 });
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
