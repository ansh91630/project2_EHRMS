const express = require('express');
const { body } = require('express-validator');
const leaveController = require('../controllers/leaveController');
const { protect, authorize } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router();

router.use(protect);

router.get('/balance', leaveController.getLeaveBalance);
router.get('/', leaveController.getLeaves);

router.post(
  '/',
  [
    body('leaveType').isIn(['Casual', 'Sick', 'Earned']).withMessage('Invalid leave type'),
    body('startDate').isISO8601().withMessage('Valid start date is required'),
    body('endDate').isISO8601().withMessage('Valid end date is required'),
    body('reason').trim().notEmpty().withMessage('Reason is required'),
    handleValidation,
  ],
  leaveController.applyLeave
);

router.put(
  '/:id/status',
  authorize('Admin', 'Manager'),
  [
    body('status').isIn(['Approved', 'Rejected']).withMessage('Status must be Approved or Rejected'),
    handleValidation,
  ],
  leaveController.updateLeaveStatus
);

module.exports = router;
