const express = require('express');
const { body } = require('express-validator');
const departmentController = require('../controllers/departmentController');
const { protect, authorize } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router();

router.use(protect);

router.get('/', departmentController.getDepartments);
router.get('/:id', departmentController.getDepartmentById);

router.post(
  '/',
  authorize('Admin'),
  [
    body('name').trim().notEmpty().withMessage('Department name is required'),
    body('code').trim().notEmpty().withMessage('Department code is required'),
    handleValidation,
  ],
  departmentController.createDepartment
);

router.put('/:id', authorize('Admin'), departmentController.updateDepartment);
router.delete('/:id', authorize('Admin'), departmentController.deleteDepartment);

module.exports = router;
