import mongoose from 'mongoose';

const inquirySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    company: {
      type: String,
      trim: true,
      default: '',
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    budget: {
      type: String,
      default: '5k - 10k',
    },
    isCustomBudget: {
      type: Boolean,
      default: false,
    },
    service: {
      type: String,
      required: true,
      enum: [
        'Logo Design',
        'Brand Identity',
        'Visual Identity',
        'Web Design and Development',
        'Other',
      ],
      default: 'Brand Identity',
    },
    message: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: ['New', 'Contacted', 'In Progress', 'Closed'],
      default: 'New',
    },
  },
  {
    timestamps: true,
  }
);

// Helpful index for date filtering and search
inquirySchema.index({ createdAt: -1 });

export default mongoose.model('Inquiry', inquirySchema);

