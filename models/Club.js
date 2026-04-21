const mongoose = require('mongoose');

const clubSchema = new mongoose.Schema(
  {
    name: {
      type:      String,
      required:  [true, 'Club name is required'],
      unique:    true,
      trim:      true,
      maxlength: [100, 'Club name cannot exceed 100 characters'],
    },

    description: {
      type:      String,
      required:  [true, 'Club description is required'],
      trim:      true,
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
    },

    category: {
      type:     String,
      required: [true, 'Category is required'],
      enum: {
        values:  ['technology', 'sports', 'arts', 'business', 'environment', 'leadership', 'media'],
        message: '{VALUE} is not a valid category',
      },
    },

    emoji: {
      type:    String,
      default: '🎓',
    },

    // Meeting schedule displayed on the card
    meetingSchedule: {
      type:    String,
      default: 'TBD',
      trim:    true,
    },

    // Gradient used in the card header (CSS string)
    gradientStyle: {
      type:    String,
      default: 'linear-gradient(135deg, #6C63FF, #4ECDC4)',
    },

    // Capacity and current member count
    capacity: {
      type:    Number,
      default: 300,
      min:     [1, 'Capacity must be at least 1'],
    },

    memberCount: {
      type:    Number,
      default: 0,
      min:     [0, 'Member count cannot be negative'],
    },

    // Members (references to User documents)
    members: [{
      type: mongoose.Schema.Types.ObjectId,
      ref:  'User',
    }],

    // Who created this club (admin)
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref:  'User',
    },

    isActive: {
      type:    Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    toJSON:     { virtuals: true },
    toObject:   { virtuals: true },
  }
);

// ─── Virtual: capacity percentage ─────────────────────────
clubSchema.virtual('capacityPercent').get(function () {
  if (!this.capacity) return 0;
  return Math.round((this.memberCount / this.capacity) * 100);
});

// ─── Virtual: isAlmostFull ────────────────────────────────
clubSchema.virtual('isAlmostFull').get(function () {
  return this.capacityPercent >= 90;
});

// ─── Index for fast category queries ─────────────────────
clubSchema.index({ category: 1 });
clubSchema.index({ name:     'text', description: 'text' });

module.exports = mongoose.model('Club', clubSchema);