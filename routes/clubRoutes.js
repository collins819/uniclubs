const express = require('express');
const router  = express.Router();

const {
  getAllClubs,
  getClub,
  createClub,
  updateClub,
  deleteClub,
  joinClub,
  leaveClub,
  registerForClub,
} = require('../controllers/clubController');

const authMiddleware  = require('../middleware/authMiddleware');
const adminMiddleware = require('../middleware/adminMiddleware');

// ─── Public Routes ────────────────────────────────────────
router.get('/',    getAllClubs);   // GET  /api/clubs           (list all)
router.get('/:id', getClub);      // GET  /api/clubs/:id       (single club)

// ─── Protected Routes (logged-in users) ──────────────────
router.post  ('/:id/join',     authMiddleware, joinClub);           // POST   /api/clubs/:id/join
router.delete('/:id/leave',    authMiddleware, leaveClub);          // DELETE /api/clubs/:id/leave
router.post  ('/:id/register', authMiddleware, registerForClub);    // POST   /api/clubs/:id/register

// ─── Admin-only Routes ────────────────────────────────────
router.post  ('/',    authMiddleware, adminMiddleware, createClub);  // POST   /api/clubs
router.put   ('/:id', authMiddleware, adminMiddleware, updateClub);  // PUT    /api/clubs/:id
router.delete('/:id', authMiddleware, adminMiddleware, deleteClub);  // DELETE /api/clubs/:id

module.exports = router;