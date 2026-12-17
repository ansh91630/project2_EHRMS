const Department = require('../models/Department');
const Employee = require('../models/Employee');
const User = require('../models/User');

exports.getDepartments = async (req, res, next) => {
  try {
    const [departments, counts] = await Promise.all([
      Department.find()
        .populate('manager', 'employeeId name email designation')
        .sort({ name: 1 }),
      Employee.aggregate([
        { $group: { _id: '$department', count: { $sum: 1 }, activeCount: { $sum: { $cond: [{ $eq: ['$status', 'Active'] }, 1, 0] } } } },
      ]),
    ]);

    const countMap = new Map(counts.map((c) => [c._id?.toString(), c]));
    const data = departments.map((d) => {
      const stats = countMap.get(d._id.toString()) || { count: 0, activeCount: 0 };
      return {
        ...d.toObject(),
        employeeCount: stats.count,
        activeEmployeeCount: stats.activeCount,
      };
    });

    res.json({ success: true, departments: data });
  } catch (err) {
    next(err);
  }
};

exports.getDepartmentById = async (req, res, next) => {
  try {
    const department = await Department.findById(req.params.id).populate(
      'manager',
      'employeeId name email designation'
    );
    if (!department) {
      return res.status(404).json({ success: false, message: 'Department not found' });
    }

    const employees = await Employee.find({ department: department._id })
      .select('employeeId name email designation status joiningDate')
      .sort({ name: 1 });

    res.json({ success: true, department, employees });
  } catch (err) {
    next(err);
  }
};

exports.createDepartment = async (req, res, next) => {
  try {
    const { name, code, description = '', manager = null, status = 'Active' } = req.body;

    if (manager) {
      const mgrEmp = await Employee.findById(manager);
      if (!mgrEmp) {
        return res.status(404).json({ success: false, message: 'Selected manager employee not found' });
      }
      if (mgrEmp.user) {
        await User.findOneAndUpdate(
          { _id: mgrEmp.user, role: 'Employee' },
          { $set: { role: 'Manager' } }
        );
      }
    }

    const department = await Department.create({
      name,
      code: code.toUpperCase().trim(),
      description,
      manager: manager || null,
      status,
    });

    const populated = await Department.findById(department._id).populate(
      'manager',
      'employeeId name email designation'
    );

    res.status(201).json({ success: true, department: populated });
  } catch (err) {
    next(err);
  }
};

exports.updateDepartment = async (req, res, next) => {
  try {
    const department = await Department.findById(req.params.id);
    if (!department) {
      return res.status(404).json({ success: false, message: 'Department not found' });
    }

    const { name, code, description, manager, status } = req.body;
    if (name !== undefined) department.name = name;
    if (code !== undefined) department.code = code.toUpperCase().trim();
    if (description !== undefined) department.description = description;
    if (status !== undefined) department.status = status;

    if (manager !== undefined) {
      if (manager) {
        const mgrEmp = await Employee.findById(manager);
        if (!mgrEmp) {
          return res.status(404).json({ success: false, message: 'Manager employee not found' });
        }
        if (mgrEmp.user) {
          await User.findOneAndUpdate(
            { _id: mgrEmp.user, role: 'Employee' },
            { $set: { role: 'Manager' } }
          );
        }
        department.manager = mgrEmp._id;
      } else {
        department.manager = null;
      }
    }

    await department.save();
    const populated = await Department.findById(department._id).populate(
      'manager',
      'employeeId name email designation'
    );

    res.json({ success: true, department: populated });
  } catch (err) {
    next(err);
  }
};

exports.deleteDepartment = async (req, res, next) => {
  try {
    const employeeCount = await Employee.countDocuments({ department: req.params.id });
    if (employeeCount > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot delete department with ${employeeCount} assigned employee(s). Reassign them first.`,
      });
    }

    const deleted = await Department.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Department not found' });
    }

    res.json({ success: true, message: 'Department deleted successfully' });
  } catch (err) {
    next(err);
  }
};
