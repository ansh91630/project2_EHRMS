const express = require('express');
const { body } = require('express-validator');
const payrollController = require('../controllers/payrollController');
const { protect, authorize } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router();

router.use(protect);

router.get('/', payrollController.getPayrolls);
router.get('/:id/payslip', payrollController.downloadPayslipPdf);

router.post(
  '/generate',
  authorize('Admin'),
  [
    body('month').isInt({ min: 1, max: 12 }).withMessage('Valid month (1-12) is required'),
    body('year').isInt({ min: 2000, max: 2100 }).withMessage('Valid year is required'),
    handleValidation,
  ],
  payrollController.generateMonthlyPayroll
);

router.post(
  '/',
  authorize('Admin'),
  [
    body('employee').notEmpty().withMessage('Employee is required'),
    body('month').isInt({ min: 1, max: 12 }).withMessage('Valid month (1-12) is required'),
    body('year').isInt({ min: 2000, max: 2100 }).withMessage('Valid year is required'),
    handleValidation,
  ],
  payrollController.createPayroll
);

router.put('/:id', authorize('Admin'), payrollController.updatePayroll);

module.exports = router;
