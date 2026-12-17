const express = require('express');
const attendanceController = require('../controllers/attendanceController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.get('/today', attendanceController.getMyToday);
router.get('/report', attendanceController.getMonthlyReport);
router.get('/', attendanceController.getAttendance);
router.post('/checkin', attendanceController.checkIn);
router.post('/checkout', attendanceController.checkOut);

module.exports = router;
