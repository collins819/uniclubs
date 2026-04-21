const mongoose = require('mongoose');
const bcrypt   = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    name: {
      type:     String,
      required: [true, 'Name is required'],
      trim:     true,
      minlength: [2,  'Name must be at least 2 characters'],
      maxlength: [80, 'Name cannot exceed 80 characters'],
    },

    email: {
      type:     String,
      required: [true, 'Email is required'],
      unique:   true,
      lowercase: true,
      trim:      true,
      match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email address'],
    },

    password: {
      type:      String,
      required:  [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters'],
      select:    false,   // Never return password in queries by default
    },

    role: {
      type:    String,
      enum:    ['user', 'admin'],
      default: 'user',
    },

    // Student registration info (mirrors the HTML form)
    studentId: {
      type:  String,
      trim:  true,
    },

    phone: {
      type:  String,
      trim:  true,
    },

    yearOfStudy: {
      type: String,
      enum: ['Year 1', 'Year 2', 'Year 3', 'Year 4', 'Postgraduate', ''],
    },

    // Clubs this user has joined (array of club IDs)
    joinedClubs: [{
      type: mongoose.Schema.Types.ObjectId,
      ref:  'Club',
    }],

    isActive: {
      type:    Boolean,
      default: true,
    },
  },
  {
    timestamps: true,   // createdAt + updatedAt
  }
);

// ─── Hash password BEFORE saving ──────────────────────────
userSchema.pre('save', async function (next) {
  // Only hash if the password field was modified
  if (!this.isModified('password')) return next();

  const salt    = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// ─── Instance method: compare passwords ───────────────────
userSchema.methods.matchPassword = async function (enteredPassword) {
  return bcrypt.compare(enteredPassword, this.password);
};

// ─── Instance method: return safe user object ─────────────
userSchema.methods.toSafeObject = function () {
  return {
    _id:         this._id,
    name:        this.name,
    email:       this.email,
    role:        this.role,
    studentId:   this.studentId,
    phone:       this.phone,
    yearOfStudy: this.yearOfStudy,
    joinedClubs: this.joinedClubs,
    createdAt:   this.createdAt,
  };
};

module.exports = mongoose.model('User', userSchema);