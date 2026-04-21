const jwt  = require('jsonwebtoken');
const User = require('../models/User');

// ─── Helper: generate signed JWT ──────────────────────────
const generateToken = (userId) =>
  jwt.sign(
    { id: userId },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );

// ─── Helper: send token + user in response ────────────────
const sendTokenResponse = (user, statusCode, res, message = 'Success') => {
  const token = generateToken(user._id);

  res.status(statusCode).json({
    success: true,
    message,
    token,
    user: user.toSafeObject(),
  });
};

/* ═══════════════════════════════════════════════════════════
   @route   POST /api/auth/register
   @desc    Register a new student account
   @access  Public
═══════════════════════════════════════════════════════════ */
exports.register = async (req, res) => {
  try {
    const { name, email, password, studentId, phone, yearOfStudy } = req.body;

    // ── Validate required fields ──────────────────────────
    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, and password are required.',
      });
    }

    // ── Check duplicate email ─────────────────────────────
    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'An account with that email already exists.',
      });
    }

    // ── Create user (password hashed by pre-save hook) ────
    const user = await User.create({
      name:        name.trim(),
      email:       email.toLowerCase().trim(),
      password,
      studentId:   studentId  || undefined,
      phone:       phone      || undefined,
      yearOfStudy: yearOfStudy || undefined,
      role:        'user',        // default — never trust client-sent role
    });

    sendTokenResponse(user, 201, res, 'Registration successful! Welcome to UniClubs.');
  } catch (error) {
    // Mongoose validation error
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map(e => e.message);
      return res.status(400).json({ success: false, message: messages.join('. ') });
    }
    console.error('Register error:', error);
    res.status(500).json({ success: false, message: 'Server error during registration.' });
  }
};

/* ═══════════════════════════════════════════════════════════
   @route   POST /api/auth/login
   @desc    Login and receive JWT token
   @access  Public
═══════════════════════════════════════════════════════════ */
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.',
      });
    }

    // ── Find user (include password for comparison) ───────
    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');

    if (!user || !(await user.matchPassword(password))) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Your account has been deactivated.',
      });
    }

    sendTokenResponse(user, 200, res, `Welcome back, ${user.name}!`);
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ success: false, message: 'Server error during login.' });
  }
};

/* ═══════════════════════════════════════════════════════════
   @route   GET /api/auth/me
   @desc    Get logged-in user's profile
   @access  Private (requires JWT)
═══════════════════════════════════════════════════════════ */
exports.getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).populate('joinedClubs', 'name category emoji');

    res.json({
      success: true,
      user: {
        ...user.toSafeObject(),
        joinedClubs: user.joinedClubs,
      },
    });
  } catch (error) {
    console.error('GetMe error:', error);
    res.status(500).json({ success: false, message: 'Could not retrieve profile.' });
  }
};

/* ═══════════════════════════════════════════════════════════
   @route   PUT /api/auth/me
   @desc    Update logged-in user's profile
   @access  Private (requires JWT)
═══════════════════════════════════════════════════════════ */
exports.updateMe = async (req, res) => {
  try {
    const { name, phone, yearOfStudy, studentId } = req.body;

    // Only allow safe fields to be updated
    const updates = {};
    if (name)        updates.name        = name.trim();
    if (phone)       updates.phone       = phone.trim();
    if (yearOfStudy) updates.yearOfStudy = yearOfStudy;
    if (studentId)   updates.studentId   = studentId.trim();

    const user = await User.findByIdAndUpdate(
      req.user._id,
      updates,
      { new: true, runValidators: true }
    );

    res.json({ success: true, message: 'Profile updated.', user: user.toSafeObject() });
  } catch (error) {
    console.error('UpdateMe error:', error);
    res.status(500).json({ success: false, message: 'Could not update profile.' });
  }
};

/* ═══════════════════════════════════════════════════════════
   @route   POST /api/auth/promote/:id
   @desc    Promote a user to admin (admin only — used in seeding)
   @access  Private/Admin
═══════════════════════════════════════════════════════════ */
exports.promoteToAdmin = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    user.role = 'admin';
    await user.save();

    res.json({ success: true, message: `${user.name} is now an admin.`, user: user.toSafeObject() });
  } catch (error) {
    console.error('Promote error:', error);
    res.status(500).json({ success: false, message: 'Could not promote user.' });
  }
};

/* ═══════════════════════════════════════════════════════════
   @route   GET /api/auth/users
   @desc    List all users (admin only)
   @access  Private/Admin
═══════════════════════════════════════════════════════════ */
exports.getAllUsers = async (req, res) => {
  try {
    const users = await User.find({}).select('-password').sort({ createdAt: -1 });
    res.json({ success: true, count: users.length, users });
  } catch (error) {
    console.error('GetAllUsers error:', error);
    res.status(500).json({ success: false, message: 'Could not retrieve users.' });
  }
};