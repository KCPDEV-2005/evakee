import express from 'express';
import Inquiry from '../models/Inquiry.js';

const router = express.Router();

// POST /api/inquiries - Submit new inquiry from public contact form
router.post('/', async (req, res) => {
  try {
    const { name, company, phone, email, budget, isCustomBudget, service, message } = req.body;

    if (!name || !email) {
      return res.status(400).json({ error: 'Name and email are required fields.' });
    }

    // Basic email format check
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ error: 'Please provide a valid email address.' });
    }

    // Validate Indian phone number if provided
    if (phone && phone.trim()) {
      const cleanedPhone = phone.replace(/[\s\-\(\)]/g, '');
      const indianPhoneRegex = /^(?:\+91|91|0)?[6-9]\d{9}$/;
      if (!indianPhoneRegex.test(cleanedPhone)) {
        return res.status(400).json({
          error: 'Please provide a valid 10-digit Indian phone number (e.g. +91 98765 43210 or 9876543210).',
        });
      }
    }

    const inquiry = new Inquiry({
      name: name.trim(),
      company: (company || '').trim(),
      phone: (phone || '').trim(),
      email: email.trim().toLowerCase(),
      budget: budget || '₹5k - ₹10k',
      isCustomBudget: Boolean(isCustomBudget),
      service: service || 'Brand Identity',
      message: (message || '').trim(),
    });

    await inquiry.save();
    return res.status(201).json({ success: true, message: 'Inquiry submitted successfully', id: inquiry._id });
  } catch (err) {
    console.error('[Inquiries] Error creating inquiry:', err);
    return res.status(500).json({ error: 'Failed to submit inquiry. Please try again later.' });
  }
});

export default router;

