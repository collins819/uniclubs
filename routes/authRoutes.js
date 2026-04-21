const express = require('express');
const router  = express.Router();

const {
  register,
  login,
  getMe,
  updateMe,
  promoteToAdmin,
  getAllUsers,
} = require('../controllers/authController');

const authMiddleware  = require('../middleware/authMiddleware');
const adminMiddleware = require('../middleware/adminMiddleware');

// ─── Public Routes ────────────────────────────────────────
router.post('/register', register);   // POST /api/auth/register
router.post('/login',    login);      // POST /api/auth/login

// ─── Protected Routes (logged-in users) ──────────────────
router.get ('/me', authMiddleware, getMe);     // GET  /api/auth/me
router.put ('/me', authMiddleware, updateMe);  // PUT  /api/auth/me

// ─── Admin Routes ─────────────────────────────────────────
router.get ('/users',            authMiddleware, adminMiddleware, getAllUsers);          // GET  /api/auth/users
router.post('/promote/:id',      authMiddleware, adminMiddleware, promoteToAdmin);       // POST /api/auth/promote/:id

module.exports = router;