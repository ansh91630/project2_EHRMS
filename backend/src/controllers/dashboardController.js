const Employee = require('../models/Employee');
const Department = require('../models/Department');
const Attendance = require('../models/Attendance');
const Leave = require('../models/Leave');
const Payroll = require('../models/Payroll');

exports.getDashboardStats = async (req, res, next) => {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const now = new Date();
    const currentMonth = now.getMonth() + 1;
    const currentYear = now.getFullYear();

    // Build last 7 calendar days YYYY-MM-DD
    const last7Days = [];
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      last7Days.push(d.toISOString().slice(0, 10));
    }

    const [
      totalEmployees,
      activeEmployees,
      departments,
      deptCounts,
      todayAttendance,
      pendingLeavesCount,
      recentLeaves,
      monthlyPayrollAgg,
      trendAgg,
    ] = await Promise.all([
      Employee.countDocuments(),
      Employee.countDocuments({ status: 'Active' }),
      Department.find().select('name code').sort({ name: 1 }),
      Employee.aggregate([
        { $group: { _id: '$department', count: { $sum: 1 } } },
      ]),
      Attendance.find({ date: today }),
      Leave.countDocuments(
        req.user.role === 'Employee' && req.user.employee
          ? { employee: req.user.employee._id, status: 'Pending' }
          : { status: 'Pending' }
      ),
      Leave.find(
        req.user.role === 'Employee' && req.user.employee
          ? { employee: req.user.employee._id }
          : {}
      )
        .populate({
          path: 'employee',
          select: 'employeeId name designation department',
          populate: { path: 'department', select: 'name' },
        })
        .sort({ createdAt: -1 })
        .limit(5),
      Payroll.aggregate([
        { $match: { month: currentMonth, year: currentYear } },
        {
          $group: {
            _id: null,
            totalNetPay: { $sum: '$netPay' },
            totalGross: { $sum: '$grossSalary' },
            paidCount: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'Paid'] }, 1, 0] } },
            pendingCount: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'Pending'] }, 1, 0] } },
            records: { $sum: 1 },
          },
        },
      ]),
      Attendance.aggregate([
        { $match: { date: { $in: last7Days } } },
        {
          $group: {
            _id: '$date',
            present: { $sum: { $cond: [{ $eq: ['$status', 'Present'] }, 1, 0] } },
            halfDay: { $sum: { $cond: [{ $eq: ['$status', 'Half-Day'] }, 1, 0] } },
          },
        },
      ]),
    ]);

    const deptCountMap = new Map(deptCounts.map((c) => [c._id?.toString(), c.count]));
    const departmentBreakdown = departments.map((d) => ({
      _id: d._id,
      name: d.name,
      code: d.code,
      count: deptCountMap.get(d._id.toString()) || 0,
    }));

    const presentToday = todayAttendance.filter(
      (a) => a.status === 'Present' || a.status === 'Half-Day'
    ).length;
    const absentToday = Math.max(0, activeEmployees - presentToday);

    const trendMap = new Map(trendAgg.map((t) => [t._id, t]));
    const attendanceTrend = last7Days.map((date) => {
      const entry = trendMap.get(date) || { present: 0, halfDay: 0 };
      const present = entry.present + entry.halfDay;
      return {
        date,
        present,
        absent: Math.max(0, activeEmployees - present),
      };
    });

    const payrollSummary = monthlyPayrollAgg[0] || {
      totalNetPay: 0,
      totalGross: 0,
      paidCount: 0,
      pendingCount: 0,
      records: 0,
    };

    // Employee-specific personal summary
    let mySummary = null;
    if (req.user.employee) {
      const empId = req.user.employee._id;
      const monthPrefix = `${currentYear}-${String(currentMonth).padStart(2, '0')}-`;
      const [myEmp, myToday, myMonthAttendance, myLatestPayroll] = await Promise.all([
        Employee.findById(empId).select('leaveBalance salary designation employeeId'),
        Attendance.findOne({ employee: empId, date: today }),
        Attendance.find({ employee: empId, date: { $regex: `^${monthPrefix}` } }),
        Payroll.findOne({ employee: empId }).sort({ year: -1, month: -1 }),
      ]);

      mySummary = {
        leaveBalance: myEmp?.leaveBalance || { casual: 0, sick: 0, earned: 0 },
        todayAttendance: myToday,
        daysWorkedThisMonth: myMonthAttendance.length,
        hoursThisMonth: Math.round(
          myMonthAttendance.reduce((sum, r) => sum + (r.workingHours || 0), 0) * 100
        ) / 100,
        latestPayroll: myLatestPayroll,
      };
    }

    res.json({
      success: true,
      stats: {
        totalEmployees,
        activeEmployees,
        departmentCount: departments.length,
        presentToday,
        absentToday,
        pendingLeavesCount,
        payrollSummary: {
          month: currentMonth,
          year: currentYear,
          ...payrollSummary,
        },
        departmentBreakdown,
        attendanceTrend,
        recentLeaves,
        mySummary,
      },
    });
  } catch (err) {
    next(err);
  }
};
