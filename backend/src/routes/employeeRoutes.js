const express = require('express');
const { body } = require('express-validator');
const employeeController = require('../controllers/employeeController');
const { protect, authorize } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router();

router.use(protect);

router.get('/export/excel', authorize('Admin', 'Manager'), employeeController.exportEmployeesExcel);
router.get('/', employeeController.getEmployees);
router.get('/:id', employeeController.getEmployeeById);

router.post(
  '/',
  authorize('Admin'),
  [
    body('name').trim().notEmpty().withMessage('Name is required'),
    body('email').isEmail().withMessage('Valid email is required'),
    body('phone').trim().notEmpty().withMessage('Phone number is required'),
    body('department').notEmpty().withMessage('Department is required'),
    body('designation').trim().notEmpty().withMessage('Designation is required'),
    body('joiningDate').isISO8601().withMessage('Valid joining date is required'),
    body('salary').isFloat({ min: 0 }).withMessage('Salary must be a positive number'),
    handleValidation,
  ],
  employeeController.createEmployee
);

router.put('/:id', employeeController.updateEmployee);
router.delete('/:id', authorize('Admin'), employeeController.deleteEmployee);

module.exports = router;
