/**
 * adminMiddleware
 * Must be used AFTER authMiddleware (requires req.user to be set).
 * Blocks access unless the authenticated user has role = "admin".
 *
 * Usage: router.post('/clubs', authMiddleware, adminMiddleware, handler)
 */
const adminMiddleware = (req, res, next) => {
  if (!req.user) {
    // Should never happen if authMiddleware ran first, but guard anyway
    return res.status(401).json({
      success: false,
      message: 'Authentication required.',
    });
  }

  if (req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Access denied. Admin privileges required.',
    });
  }

  next();
};

module.exports = adminMiddleware;