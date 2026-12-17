const jwt = require('jsonwebtoken');
const User = require('../models/User');

/**
 * Verifies JWT Bearer token and attaches authenticated user to req.user.
 */
async function protect(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, message: 'Not authorized: missing token' });
    }

    const token = authHeader.split(' ')[1];
    const secret = process.env.JWT_SECRET || 'dev_secret_key_change_in_prod';
    const decoded = jwt.verify(token, secret);

    const user = await User.findById(decoded.id).populate('employee');
    if (!user) {
      return res.status(401).json({ success: false, message: 'Not authorized: user not found' });
    }
    if (user.status !== 'Active') {
      return res.status(403).json({ success: false, message: 'Account is inactive' });
    }

    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Not authorized: invalid token' });
  }
}

/**
 * Restricts route access to specified user roles.
 */
function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Forbidden: requires one of roles [${roles.join(', ')}]`,
      });
    }
    next();
  };
}

module.exports = { protect, authorize };
