const Attendance = require('../models/Attendance');
const Employee = require('../models/Employee');
const Department = require('../models/Department');

function getTodayDateString() {
  return new Date().toISOString().slice(0, 10);
}

exports.checkIn = async (req, res, next) => {
  try {
    if (!req.user.employee) {
      return res.status(400).json({ success: false, message: 'No employee profile linked to this account' });
    }

    const employeeId = req.user.employee._id;
    const today = getTodayDateString();

    const existing = await Attendance.findOne({ employee: employeeId, date: today });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'You have already checked in today',
        attendance: existing,
      });
    }

    const attendance = await Attendance.create({
      employee: employeeId,
      date: today,
      checkIn: new Date(),
      status: 'Present',
      notes: req.body.notes || '',
    });

    res.status(201).json({ success: true, attendance });
  } catch (err) {
    next(err);
  }
};

exports.checkOut = async (req, res, next) => {
  try {
    if (!req.user.employee) {
      return res.status(400).json({ success: false, message: 'No employee profile linked to this account' });
    }

    const employeeId = req.user.employee._id;
    const today = getTodayDateString();

    const attendance = await Attendance.findOne({ employee: employeeId, date: today });
    if (!attendance) {
      return res.status(404).json({
        success: false,
        message: 'No check-in record found for today. Please check in first.',
      });
    }

    if (attendance.checkOut) {
      return res.status(409).json({
        success: false,
        message: 'You have already checked out today',
        attendance,
      });
    }

    const now = new Date();
    const diffHours = (now.getTime() - new Date(attendance.checkIn).getTime()) / 3600000;
    const roundedHours = Math.max(0, Math.round(diffHours * 100) / 100);

    attendance.checkOut = now;
    attendance.workingHours = roundedHours;
    attendance.status = roundedHours < 4 ? 'Half-Day' : 'Present';
    if (req.body.notes) attendance.notes = req.body.notes;

    await attendance.save();

    res.json({ success: true, attendance });
  } catch (err) {
    next(err);
  }
};

exports.getMyToday = async (req, res, next) => {
  try {
    if (!req.user.employee) {
      return res.json({ success: true, attendance: null });
    }
    const today = getTodayDateString();
    const attendance = await Attendance.findOne({
      employee: req.user.employee._id,
      date: today,
    });
    res.json({ success: true, attendance });
  } catch (err) {
    next(err);
  }
};

exports.getAttendance = async (req, res, next) => {
  try {
    const { employeeId, month, year, date, status } = req.query;
    const filter = {};

    if (req.user.role === 'Employee') {
      if (!req.user.employee) return res.json({ success: true, records: [] });
      filter.employee = req.user.employee._id;
    } else if (req.user.role === 'Manager') {
      const managedDepts = await Department.find({ manager: req.user.employee?._id }).select('_id');
      const deptIds = managedDepts.map((d) => d._id);
      if (deptIds.length === 0 && req.user.employee?.department) {
        deptIds.push(req.user.employee.department);
      }
      const teamEmployees = await Employee.find({ department: { $in: deptIds } }).select('_id');
      const teamIds = teamEmployees.map((e) => e._id);
      if (req.user.employee) teamIds.push(req.user.employee._id);
      filter.employee = { $in: teamIds };
    }

    if (employeeId && req.user.role !== 'Employee') {
      filter.employee = employeeId;
    }
    if (status) filter.status = status;
    if (date) {
      filter.date = date;
    } else if (month && year) {
      const m = String(month).padStart(2, '0');
      filter.date = { $regex: `^${year}-${m}-` };
    }

    const records = await Attendance.find(filter)
      .populate({
        path: 'employee',
        select: 'employeeId name designation department',
        populate: { path: 'department', select: 'name code' },
      })
      .sort({ date: -1, checkIn: -1 })
      .limit(300);

    res.json({ success: true, count: records.length, records });
  } catch (err) {
    next(err);
  }
};

exports.getMonthlyReport = async (req, res, next) => {
  try {
    const now = new Date();
    const month = parseInt(req.query.month, 10) || now.getMonth() + 1;
    const year = parseInt(req.query.year, 10) || now.getFullYear();
    const prefix = `${year}-${String(month).padStart(2, '0')}-`;

    const matchStage = { date: { $regex: `^${prefix}` } };
    if (req.user.role === 'Employee' && req.user.employee) {
      matchStage.employee = req.user.employee._id;
    } else if (req.user.role === 'Manager') {
      const managedDepts = await Department.find({ manager: req.user.employee?._id }).select('_id');
      const deptIds = managedDepts.map((d) => d._id);
      const teamEmployees = await Employee.find({ department: { $in: deptIds } }).select('_id');
      const teamIds = teamEmployees.map((e) => e._id);
      if (req.user.employee) teamIds.push(req.user.employee._id);
      matchStage.employee = { $in: teamIds };
    }

    const summary = await Attendance.aggregate([
      { $match: matchStage },
      {
        $group: {
          _id: '$employee',
          totalDays: { $sum: 1 },
          presentDays: { $sum: { $cond: [{ $eq: ['$status', 'Present'] }, 1, 0] } },
          halfDays: { $sum: { $cond: [{ $eq: ['$status', 'Half-Day'] }, 1, 0] } },
          totalHours: { $sum: '$workingHours' },
        },
      },
      {
        $lookup: {
          from: 'employees',
          localField: '_id',
          foreignField: '_id',
          as: 'employee',
        },
      },
      { $unwind: '$employee' },
      {
        $lookup: {
          from: 'departments',
          localField: 'employee.department',
          foreignField: '_id',
          as: 'dept',
        },
      },
      {
        $project: {
          _id: 0,
          employeeId: '$employee.employeeId',
          name: '$employee.name',
          designation: '$employee.designation',
          department: { $ifNull: [{ $arrayElemAt: ['$dept.name', 0] }, 'N/A'] },
          totalDays: 1,
          presentDays: 1,
          halfDays: 1,
          totalHours: { $round: ['$totalHours', 2] },
          avgHours: {
            $round: [{ $divide: ['$totalHours', { $max: ['$totalDays', 1] }] }, 2],
          },
        },
      },
      { $sort: { name: 1 } },
    ]);

    res.json({ success: true, month, year, report: summary });
  } catch (err) {
    next(err);
  }
};
