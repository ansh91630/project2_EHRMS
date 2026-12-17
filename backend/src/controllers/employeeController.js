const XLSX = require('xlsx');
const Employee = require('../models/Employee');
const User = require('../models/User');
const Department = require('../models/Department');
const Attendance = require('../models/Attendance');
const Leave = require('../models/Leave');
const { createNotification } = require('../utils/notificationService');

async function getManagerDepartmentIds(employeeId) {
  if (!employeeId) return [];
  const depts = await Department.find({ manager: employeeId }).select('_id');
  return depts.map((d) => d._id);
}

exports.getEmployees = async (req, res, next) => {
  try {
    const { q, department, status, page = 1, limit = 50 } = req.query;
    const filter = {};

    if (req.user.role === 'Manager') {
      const managedDeptIds = await getManagerDepartmentIds(req.user.employee?._id);
      if (managedDeptIds.length > 0) {
        filter.$or = [
          { department: { $in: managedDeptIds } },
          ...(req.user.employee ? [{ _id: req.user.employee._id }] : []),
        ];
      } else if (req.user.employee?.department) {
        filter.department = req.user.employee.department;
      } else if (req.user.employee) {
        filter._id = req.user.employee._id;
      }
    } else if (req.user.role === 'Employee') {
      // Employees see their own profile in full; directory queries only return active peers without salary
      if (req.query.scope === 'self' && req.user.employee) {
        filter._id = req.user.employee._id;
      }
    }

    if (department) filter.department = department;
    if (status) filter.status = status;
    if (q) {
      const regex = new RegExp(q.trim(), 'i');
      const searchCond = [
        { name: regex },
        { email: regex },
        { employeeId: regex },
        { designation: regex },
      ];
      if (filter.$or) {
        filter.$and = [{ $or: filter.$or }, { $or: searchCond }];
        delete filter.$or;
      } else {
        filter.$or = searchCond;
      }
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(200, Math.max(1, parseInt(limit, 10) || 50));

    const projection = req.user.role === 'Employee' ? '-salary -performanceNotes' : '';
    const [employees, total] = await Promise.all([
      Employee.find(filter)
        .select(projection)
        .populate('department', 'name code')
        .populate('user', 'role status')
        .sort({ createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum),
      Employee.countDocuments(filter),
    ]);

    res.json({
      success: true,
      count: employees.length,
      total,
      page: pageNum,
      employees,
    });
  } catch (err) {
    next(err);
  }
};

exports.getEmployeeById = async (req, res, next) => {
  try {
    const employee = await Employee.findById(req.params.id)
      .populate('department', 'name code manager')
      .populate('user', 'role status email');

    if (!employee) {
      return res.status(404).json({ success: false, message: 'Employee not found' });
    }

    const isSelf = req.user.employee && req.user.employee._id.toString() === employee._id.toString();
    if (req.user.role === 'Employee' && !isSelf) {
      return res.status(403).json({ success: false, message: 'Forbidden: cannot view other employee profiles' });
    }

    if (req.user.role === 'Manager' && !isSelf) {
      const managedDeptIds = await getManagerDepartmentIds(req.user.employee?._id);
      const empDeptId = employee.department?._id?.toString();
      const ownsDept = managedDeptIds.some((id) => id.toString() === empDeptId);
      const sameDept = req.user.employee?.department?.toString() === empDeptId;
      if (!ownsDept && !sameDept) {
        return res.status(403).json({ success: false, message: 'Forbidden: outside your team' });
      }
    }

    const [recentAttendance, recentLeaves] = await Promise.all([
      Attendance.find({ employee: employee._id }).sort({ date: -1 }).limit(10),
      Leave.find({ employee: employee._id }).sort({ createdAt: -1 }).limit(10),
    ]);

    res.json({
      success: true,
      employee,
      recentAttendance,
      recentLeaves,
    });
  } catch (err) {
    next(err);
  }
};

exports.createEmployee = async (req, res, next) => {
  try {
    const {
      employeeId,
      name,
      email,
      phone,
      department,
      designation,
      joiningDate,
      salary,
      status = 'Active',
      address = '',
      role = 'Employee',
      password = 'Password123!',
    } = req.body;

    const deptExists = await Department.findById(department);
    if (!deptExists) {
      return res.status(404).json({ success: false, message: 'Department not found' });
    }

    let finalEmpId = employeeId ? employeeId.toUpperCase().trim() : '';
    if (!finalEmpId) {
      const count = await Employee.countDocuments();
      let num = 101 + count;
      while (await Employee.exists({ employeeId: `EMP${num}` })) {
        num += 1;
      }
      finalEmpId = `EMP${num}`;
    }

    let user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      user = await User.create({
        name,
        email,
        password,
        role: ['Admin', 'Manager', 'Employee'].includes(role) ? role : 'Employee',
        status,
      });
    }

    const employee = await Employee.create({
      employeeId: finalEmpId,
      user: user._id,
      name,
      email,
      phone,
      department,
      designation,
      joiningDate,
      salary,
      status,
      address,
    });

    user.employee = employee._id;
    await user.save();

    await createNotification(req.app, {
      recipient: user._id,
      title: 'Welcome to WorkPulse HRMS',
      message: `Your employee profile (${employee.employeeId}) has been created.`,
      type: 'system',
      link: '/profile',
    });

    const populated = await Employee.findById(employee._id)
      .populate('department', 'name code')
      .populate('user', 'role status');

    res.status(201).json({ success: true, employee: populated });
  } catch (err) {
    next(err);
  }
};

exports.updateEmployee = async (req, res, next) => {
  try {
    const employee = await Employee.findById(req.params.id);
    if (!employee) {
      return res.status(404).json({ success: false, message: 'Employee not found' });
    }

    const isSelf = req.user.employee && req.user.employee._id.toString() === employee._id.toString();
    if (req.user.role !== 'Admin' && !isSelf) {
      return res.status(403).json({ success: false, message: 'Forbidden: insufficient permissions' });
    }

    // Employees updating their own profile may only modify contact info
    const allowedFields =
      req.user.role === 'Admin'
        ? [
            'employeeId',
            'name',
            'email',
            'phone',
            'department',
            'designation',
            'joiningDate',
            'salary',
            'status',
            'address',
            'leaveBalance',
            'performanceRating',
            'performanceNotes',
          ]
        : ['phone', 'address'];

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        employee[field] = req.body[field];
      }
    }

    await employee.save();

    if (req.user.role === 'Admin' && employee.user) {
      const userUpdates = {};
      if (req.body.name !== undefined) userUpdates.name = req.body.name;
      if (req.body.email !== undefined) userUpdates.email = req.body.email.toLowerCase();
      if (req.body.status !== undefined) userUpdates.status = req.body.status;
      if (req.body.role && ['Admin', 'Manager', 'Employee'].includes(req.body.role)) {
        userUpdates.role = req.body.role;
      }
      if (Object.keys(userUpdates).length > 0) {
        await User.findByIdAndUpdate(employee.user, userUpdates);
      }
    }

    const populated = await Employee.findById(employee._id)
      .populate('department', 'name code')
      .populate('user', 'role status');

    res.json({ success: true, employee: populated });
  } catch (err) {
    next(err);
  }
};

exports.deleteEmployee = async (req, res, next) => {
  try {
    const employee = await Employee.findById(req.params.id);
    if (!employee) {
      return res.status(404).json({ success: false, message: 'Employee not found' });
    }

    if (req.user.employee && req.user.employee._id.toString() === employee._id.toString()) {
      return res.status(400).json({ success: false, message: 'Cannot delete your own active profile' });
    }

    await Department.updateMany({ manager: employee._id }, { $set: { manager: null } });
    if (employee.user) {
      await User.findByIdAndDelete(employee.user);
    }
    await Employee.findByIdAndDelete(employee._id);

    res.json({ success: true, message: 'Employee deleted successfully' });
  } catch (err) {
    next(err);
  }
};

exports.exportEmployeesExcel = async (req, res, next) => {
  try {
    const employees = await Employee.find()
      .populate('department', 'name code')
      .populate('user', 'role')
      .sort({ employeeId: 1 });

    const rows = employees.map((e) => ({
      'Employee ID': e.employeeId,
      Name: e.name,
      Email: e.email,
      Phone: e.phone,
      Department: e.department?.name || 'N/A',
      Designation: e.designation,
      Role: e.user?.role || 'Employee',
      'Joining Date': e.joiningDate ? new Date(e.joiningDate).toISOString().slice(0, 10) : '',
      Salary: e.salary,
      Status: e.status,
      'Performance Rating': e.performanceRating ?? 'N/A',
    }));

    const workbook = XLSX.utils.book_new();
    const worksheet = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Employees');
    const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', 'attachment; filename="employees_report.xlsx"');
    res.send(buffer);
  } catch (err) {
    next(err);
  }
};
