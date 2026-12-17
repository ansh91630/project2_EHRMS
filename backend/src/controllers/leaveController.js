const Leave = require('../models/Leave');
const Employee = require('../models/Employee');
const Department = require('../models/Department');
const User = require('../models/User');
const { createNotification } = require('../utils/notificationService');

const LEAVE_KEY_MAP = {
  Casual: 'casual',
  Sick: 'sick',
  Earned: 'earned',
};

exports.applyLeave = async (req, res, next) => {
  try {
    if (!req.user.employee) {
      return res.status(400).json({ success: false, message: 'No employee profile linked to this account' });
    }

    const { leaveType, startDate, endDate, reason } = req.body;
    const start = new Date(startDate);
    const end = new Date(endDate);

    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      return res.status(400).json({ success: false, message: 'Invalid start or end date' });
    }
    if (end < start) {
      return res.status(400).json({ success: false, message: 'End date cannot be earlier than start date' });
    }

    const days = Math.floor((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    const employee = await Employee.findById(req.user.employee._id).populate('department');
    if (!employee) {
      return res.status(404).json({ success: false, message: 'Employee profile not found' });
    }

    const balKey = LEAVE_KEY_MAP[leaveType];
    const available = employee.leaveBalance?.[balKey] ?? 0;
    if (days > available) {
      return res.status(400).json({
        success: false,
        message: `Insufficient ${leaveType} leave balance. Requested ${days} day(s), available ${available}.`,
      });
    }

    const leave = await Leave.create({
      employee: employee._id,
      leaveType,
      startDate: start,
      endDate: end,
      days,
      reason,
    });

    // Notify Admins and Department Manager
    const admins = await User.find({ role: 'Admin', status: 'Active' }).select('_id');
    const recipientIds = new Set(admins.map((a) => a._id.toString()));

    if (employee.department?.manager) {
      const mgr = await Employee.findById(employee.department.manager).select('user');
      if (mgr?.user && mgr.user.toString() !== req.user._id.toString()) {
        recipientIds.add(mgr.user.toString());
      }
    }

    await Promise.all(
      Array.from(recipientIds).map((recipientId) =>
        createNotification(req.app, {
          recipient: recipientId,
          title: 'New Leave Request',
          message: `${employee.name} applied for ${days} day(s) of ${leaveType} leave.`,
          type: 'leave',
          link: '/leaves',
        })
      )
    );

    const populated = await Leave.findById(leave._id).populate({
      path: 'employee',
      select: 'employeeId name designation department',
      populate: { path: 'department', select: 'name code' },
    });

    res.status(201).json({ success: true, leave: populated });
  } catch (err) {
    next(err);
  }
};

exports.getLeaveBalance = async (req, res, next) => {
  try {
    if (!req.user.employee) {
      return res.json({ success: true, leaveBalance: { casual: 0, sick: 0, earned: 0 } });
    }
    const employee = await Employee.findById(req.user.employee._id).select('leaveBalance');
    res.json({
      success: true,
      leaveBalance: employee?.leaveBalance || { casual: 12, sick: 10, earned: 15 },
    });
  } catch (err) {
    next(err);
  }
};

exports.getLeaves = async (req, res, next) => {
  try {
    const { status, leaveType } = req.query;
    const filter = {};

    if (req.user.role === 'Employee') {
      if (!req.user.employee) return res.json({ success: true, leaves: [] });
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

    if (status) filter.status = status;
    if (leaveType) filter.leaveType = leaveType;

    const leaves = await Leave.find(filter)
      .populate({
        path: 'employee',
        select: 'employeeId name designation department leaveBalance',
        populate: { path: 'department', select: 'name code' },
      })
      .populate('reviewedBy', 'name role')
      .sort({ createdAt: -1 });

    res.json({ success: true, count: leaves.length, leaves });
  } catch (err) {
    next(err);
  }
};

exports.updateLeaveStatus = async (req, res, next) => {
  try {
    const { status, reviewComment = '' } = req.body;
    if (!['Approved', 'Rejected'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Status must be Approved or Rejected' });
    }

    const leave = await Leave.findById(req.params.id).populate('employee');
    if (!leave) {
      return res.status(404).json({ success: false, message: 'Leave request not found' });
    }

    if (leave.status !== 'Pending') {
      return res.status(400).json({
        success: false,
        message: `Leave request has already been ${leave.status.toLowerCase()}`,
      });
    }

    const emp = await Employee.findById(leave.employee._id);
    if (!emp) {
      return res.status(404).json({ success: false, message: 'Employee not found' });
    }

    // Manager scope checks
    if (req.user.role === 'Manager') {
      if (req.user.employee && emp._id.toString() === req.user.employee._id.toString()) {
        return res.status(403).json({ success: false, message: 'Managers cannot approve their own leave' });
      }
      const managedDepts = await Department.find({ manager: req.user.employee?._id }).select('_id');
      const ownsDept = managedDepts.some((d) => d._id.toString() === emp.department?.toString());
      const sameDept = req.user.employee?.department?.toString() === emp.department?.toString();
      if (!ownsDept && !sameDept) {
        return res.status(403).json({ success: false, message: 'Forbidden: employee is outside your team' });
      }
    }

    if (status === 'Approved') {
      const balKey = LEAVE_KEY_MAP[leave.leaveType];
      const currentBal = emp.leaveBalance?.[balKey] ?? 0;
      if (leave.days > currentBal) {
        return res.status(400).json({
          success: false,
          message: `Cannot approve: insufficient ${leave.leaveType} balance (${currentBal} remaining)`,
        });
      }
      emp.leaveBalance[balKey] = currentBal - leave.days;
      await emp.save();
    }

    leave.status = status;
    leave.reviewedBy = req.user._id;
    leave.reviewedAt = new Date();
    leave.reviewComment = reviewComment;
    await leave.save();

    if (emp.user) {
      await createNotification(req.app, {
        recipient: emp.user,
        title: `Leave Request ${status}`,
        message: `Your ${leave.leaveType} leave (${leave.days} day(s)) was ${status.toLowerCase()} by ${req.user.name}.`,
        type: 'leave',
        link: '/leaves',
      });
    }

    const updated = await Leave.findById(leave._id)
      .populate({
        path: 'employee',
        select: 'employeeId name designation department leaveBalance',
        populate: { path: 'department', select: 'name code' },
      })
      .populate('reviewedBy', 'name role');

    res.json({ success: true, leave: updated });
  } catch (err) {
    next(err);
  }
};
