const Club = require('../models/Club');
const User = require('../models/User');

/* ═══════════════════════════════════════════════════════════
   @route   GET /api/clubs
   @desc    Get all active clubs (with optional category filter & search)
   @access  Public
═══════════════════════════════════════════════════════════ */
exports.getAllClubs = async (req, res) => {
  try {
    const { category, search, sort } = req.query;

    // Build query filter
    const filter = { isActive: true };
    if (category && category !== 'all') filter.category = category;
    if (search) filter.$text = { $search: search };

    // Sort options
    const sortOptions = {
      newest:  { createdAt: -1 },
      oldest:  { createdAt:  1 },
      members: { memberCount: -1 },
      name:    { name: 1 },
    };
    const sortBy = sortOptions[sort] || sortOptions.newest;

    const clubs = await Club.find(filter)
      .sort(sortBy)
      .populate('createdBy', 'name');

    res.json({
      success: true,
      count:   clubs.length,
      clubs,
    });
  } catch (error) {
    console.error('GetAllClubs error:', error);
    res.status(500).json({ success: false, message: 'Could not retrieve clubs.' });
  }
};

/* ═══════════════════════════════════════════════════════════
   @route   GET /api/clubs/:id
   @desc    Get a single club by ID
   @access  Public
═══════════════════════════════════════════════════════════ */
exports.getClub = async (req, res) => {
  try {
    const club = await Club.findById(req.params.id)
      .populate('createdBy', 'name email')
      .populate('members', 'name email');

    if (!club) {
      return res.status(404).json({ success: false, message: 'Club not found.' });
    }

    res.json({ success: true, club });
  } catch (error) {
    if (error.name === 'CastError') {
      return res.status(400).json({ success: false, message: 'Invalid club ID format.' });
    }
    console.error('GetClub error:', error);
    res.status(500).json({ success: false, message: 'Could not retrieve club.' });
  }
};

/* ═══════════════════════════════════════════════════════════
   @route   POST /api/clubs
   @desc    Create a new club
   @access  Private / Admin only
═══════════════════════════════════════════════════════════ */
exports.createClub = async (req, res) => {
  try {
    const {
      name,
      description,
      category,
      emoji,
      meetingSchedule,
      gradientStyle,
      capacity,
    } = req.body;

    if (!name || !description || !category) {
      return res.status(400).json({
        success: false,
        message: 'Name, description, and category are required.',
      });
    }

    const club = await Club.create({
      name,
      description,
      category,
      emoji:           emoji           || '🎓',
      meetingSchedule: meetingSchedule || 'TBD',
      gradientStyle:   gradientStyle   || 'linear-gradient(135deg,#6C63FF,#4ECDC4)',
      capacity:        capacity        || 300,
      createdBy:       req.user._id,
    });

    res.status(201).json({
      success: true,
      message: `Club "${club.name}" created successfully.`,
      club,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ success: false, message: 'A club with that name already exists.' });
    }
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map(e => e.message);
      return res.status(400).json({ success: false, message: messages.join('. ') });
    }
    console.error('CreateClub error:', error);
    res.status(500).json({ success: false, message: 'Could not create club.' });
  }
};

/* ═══════════════════════════════════════════════════════════
   @route   PUT /api/clubs/:id
   @desc    Update a club
   @access  Private / Admin only
═══════════════════════════════════════════════════════════ */
exports.updateClub = async (req, res) => {
  try {
    const allowed = ['name', 'description', 'category', 'emoji', 'meetingSchedule', 'gradientStyle', 'capacity', 'isActive'];
    const updates = {};

    allowed.forEach(field => {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    });

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ success: false, message: 'No valid fields provided for update.' });
    }

    const club = await Club.findByIdAndUpdate(
      req.params.id,
      updates,
      { new: true, runValidators: true }
    );

    if (!club) {
      return res.status(404).json({ success: false, message: 'Club not found.' });
    }

    res.json({ success: true, message: `Club "${club.name}" updated.`, club });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ success: false, message: 'A club with that name already exists.' });
    }
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map(e => e.message);
      return res.status(400).json({ success: false, message: messages.join('. ') });
    }
    console.error('UpdateClub error:', error);
    res.status(500).json({ success: false, message: 'Could not update club.' });
  }
};

/* ═══════════════════════════════════════════════════════════
   @route   DELETE /api/clubs/:id
   @desc    Delete a club
   @access  Private / Admin only
═══════════════════════════════════════════════════════════ */
exports.deleteClub = async (req, res) => {
  try {
    const club = await Club.findByIdAndDelete(req.params.id);

    if (!club) {
      return res.status(404).json({ success: false, message: 'Club not found.' });
    }

    // Also remove this club from all users' joinedClubs arrays
    await User.updateMany(
      { joinedClubs: req.params.id },
      { $pull: { joinedClubs: req.params.id } }
    );

    res.json({ success: true, message: `Club "${club.name}" deleted successfully.` });
  } catch (error) {
    console.error('DeleteClub error:', error);
    res.status(500).json({ success: false, message: 'Could not delete club.' });
  }
};

/* ═══════════════════════════════════════════════════════════
   @route   POST /api/clubs/:id/join
   @desc    Join a club (authenticated users)
   @access  Private
═══════════════════════════════════════════════════════════ */
exports.joinClub = async (req, res) => {
  try {
    const club = await Club.findById(req.params.id);

    if (!club) {
      return res.status(404).json({ success: false, message: 'Club not found.' });
    }

    // Check if already a member
    if (club.members.includes(req.user._id)) {
      return res.status(409).json({ success: false, message: 'You are already a member of this club.' });
    }

    // Check capacity
    if (club.memberCount >= club.capacity) {
      return res.status(400).json({ success: false, message: 'This club is full.' });
    }

    // Add user to club
    club.members.push(req.user._id);
    club.memberCount += 1;
    await club.save();

    // Add club to user's joinedClubs
    await User.findByIdAndUpdate(req.user._id, {
      $addToSet: { joinedClubs: club._id },
    });

    res.json({
      success: true,
      message:     `You have joined ${club.name}!`,
      memberCount: club.memberCount,
    });
  } catch (error) {
    console.error('JoinClub error:', error);
    res.status(500).json({ success: false, message: 'Could not join club.' });
  }
};

/* ═══════════════════════════════════════════════════════════
   @route   DELETE /api/clubs/:id/leave
   @desc    Leave a club
   @access  Private
═══════════════════════════════════════════════════════════ */
exports.leaveClub = async (req, res) => {
  try {
    const club = await Club.findById(req.params.id);

    if (!club) {
      return res.status(404).json({ success: false, message: 'Club not found.' });
    }

    if (!club.members.includes(req.user._id)) {
      return res.status(400).json({ success: false, message: 'You are not a member of this club.' });
    }

    club.members.pull(req.user._id);
    club.memberCount = Math.max(0, club.memberCount - 1);
    await club.save();

    await User.findByIdAndUpdate(req.user._id, {
      $pull: { joinedClubs: club._id },
    });

    res.json({
      success: true,
      message:     `You have left ${club.name}.`,
      memberCount: club.memberCount,
    });
  } catch (error) {
    console.error('LeaveClub error:', error);
    res.status(500).json({ success: false, message: 'Could not leave club.' });
  }
};

/* ═══════════════════════════════════════════════════════════
   @route   POST /api/clubs/:id/register
   @desc    Full student registration for a club (mirrors HTML form)
   @access  Private
═══════════════════════════════════════════════════════════ */
exports.registerForClub = async (req, res) => {
  try {
    const { studentId, yearOfStudy, phone, reason } = req.body;
    const club = await Club.findById(req.params.id);

    if (!club) {
      return res.status(404).json({ success: false, message: 'Club not found.' });
    }

    if (club.memberCount >= club.capacity) {
      return res.status(400).json({ success: false, message: 'This club has reached capacity.' });
    }

    if (club.members.includes(req.user._id)) {
      return res.status(409).json({ success: false, message: 'You are already registered for this club.' });
    }

    // Update club
    club.members.push(req.user._id);
    club.memberCount += 1;
    await club.save();

    // Update user profile with any new details
    const userUpdates = { $addToSet: { joinedClubs: club._id } };
    if (studentId)   userUpdates.studentId   = studentId;
    if (yearOfStudy) userUpdates.yearOfStudy  = yearOfStudy;
    if (phone)       userUpdates.phone        = phone;

    await User.findByIdAndUpdate(req.user._id, userUpdates);

    res.json({
      success: true,
      message:     `${req.user.name} is now registered for ${club.name}!`,
      memberCount: club.memberCount,
    });
  } catch (error) {
    console.error('RegisterForClub error:', error);
    res.status(500).json({ success: false, message: 'Registration failed.' });
  }
};