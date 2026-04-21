const jwt  = require('jsonwebtoken');
const User = require('../models/User');

/**
 * authMiddleware
 * Verifies the JWT token sent in the Authorization header.
 * Usage: router.get('/protected', authMiddleware, handler)
 */
const authMiddleware = async (req, res, next) => {
  let token;

  // Support both "Bearer <token>" and plain token
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.split(' ')[1];
  }

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Access denied. No token provided. Please log in.',
    });
  }

  try {
    // Verify & decode
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Attach full user to request (exclude password)
    const user = await User.findById(decoded.id).select('-password');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Token is valid but user no longer exists.',
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Your account has been deactivated. Contact support.',
      });
    }

    req.user = user;
    next();

  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ success: false, message: 'Session expired. Please log in again.' });
    }
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({ success: false, message: 'Invalid token. Please log in again.' });
    }
    return res.status(500).json({ success: false, message: 'Token verification failed.' });
  }
};

module.exports = authMiddleware;