import mongoose from 'mongoose';

const imageSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    urlLarge: { type: String, default: '' },
    width: { type: Number, default: 0 },
    height: { type: Number, default: 0 },
    aspect: { type: Number, default: 1 },
    alt: { type: String, default: '' },
    layout: {
      type: String,
      enum: ['full', 'half', 'wide'],
      default: 'full',
    },
  },
  { _id: false }
);

const conceptParagraphSchema = new mongoose.Schema(
  {
    en: { type: String, default: '' },
    it: { type: String, default: '' },
  },
  { _id: false }
);

const conceptSectionSchema = new mongoose.Schema(
  {
    title: {
      en: { type: String, default: 'CONCEPT' },
      it: { type: String, default: 'CONCEPT' },
    },
    paragraphs: [conceptParagraphSchema],
    order: { type: Number, default: 0 },
    visible: { type: Boolean, default: true },
  },
  { _id: false }
);

const projectSchema = new mongoose.Schema(
  {
    title: {
      en: { type: String, default: '' },
      it: { type: String, default: '' },
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    status: {
      type: String,
      enum: ['draft', 'published'],
      default: 'draft',
    },
    featured: {
      type: Boolean,
      default: false,
    },
    category: {
      type: [String],
      default: [],
    },
    coverImage: imageSchema,
    heroImage: imageSchema,
    description: {
      type: String,
      default: '',
    },
    year: {
      type: Number,
      default: () => new Date().getFullYear(),
    },
    roles: {
      type: [String],
      default: [],
    },
    showRoles: {
      type: Boolean,
      default: true,
    },
    info: {
      en: { type: String, default: '' },
      it: { type: String, default: '' },
    },
    showInfo: {
      type: Boolean,
      default: true,
    },
    concept: [conceptSectionSchema],
    gallery: [imageSchema],
    order: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

projectSchema.index({ status: 1, order: 1 });

const Project = mongoose.model('Project', projectSchema);
export default Project;
