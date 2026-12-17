const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Employee = require('../models/Employee');
const Department = require('../models/Department');

function signToken(user) {
  const secret = process.env.JWT_SECRET || 'dev_secret_key_change_in_prod';
  const expiresIn = process.env.JWT_EXPIRES_IN || '7d';
  return jwt.sign({ id: user._id, role: user.role }, secret, { expiresIn });
}

async function generateEmployeeCode() {
  const count = await Employee.countDocuments();
  let num = 101 + count;
  while (await Employee.exists({ employeeId: `EMP${num}` })) {
    num += 1;
  }
  return `EMP${num}`;
}

async function getHydratedUser(userId) {
  return User.findById(userId).populate({
    path: 'employee',
    populate: { path: 'department', select: 'name code' },
  });
}

exports.register = async (req, res, next) => {
  try {
    const { name, email, password, phone, designation, departmentId } = req.body;

    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return res.status(409).json({ success: false, message: 'Email is already registered' });
    }

    // Bootstrap first user as Admin if DB is empty; otherwise force Employee role on public signup
    const userCount = await User.countDocuments();
    const assignedRole = userCount === 0 ? 'Admin' : 'Employee';

    const user = await User.create({
      name,
      email,
      password,
      role: assignedRole,
    });

    // Link existing employee by email or auto-create a profile so attendance/leave work right away
    let employee = await Employee.findOne({ email: email.toLowerCase() });
    if (employee) {
      employee.user = user._id;
      await employee.save();
    } else {
      let dept = departmentId ? await Department.findById(departmentId) : null;
      if (!dept) {
        dept = await Department.findOne({ status: 'Active' });
      }
      if (!dept) {
        dept = await Department.create({
          name: 'General',
          code: 'GEN',
          description: 'Default general department',
        });
      }

      const employeeId = await generateEmployeeCode();
      employee = await Employee.create({
        employeeId,
        user: user._id,
        name,
        email,
        phone: phone || '0000000000',
        department: dept._id,
        designation: designation || (assignedRole === 'Admin' ? 'HR Administrator' : 'Associate'),
        joiningDate: new Date(),
        salary: 35000,
        status: 'Active',
      });
    }

    user.employee = employee._id;
    await user.save();

    const populated = await getHydratedUser(user._id);
    const token = signToken(user);

    res.status(201).json({
      success: true,
      token,
      user: populated,
    });
  } catch (err) {
    next(err);
  }
};

exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email: email.toLowerCase() }).select('+password');

    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    if (user.status !== 'Active') {
      return res.status(403).json({ success: false, message: 'Your account is currently inactive' });
    }

    const token = signToken(user);
    const populated = await getHydratedUser(user._id);

    res.json({
      success: true,
      token,
      user: populated,
    });
  } catch (err) {
    next(err);
  }
};

exports.getMe = async (req, res, next) => {
  try {
    const user = await getHydratedUser(req.user._id);
    res.json({ success: true, user });
  } catch (err) {
    next(err);
  }
};

exports.forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    const user = await User.findOne({ email: email.toLowerCase() });

    if (!user) {
      return res.json({
        success: true,
        message: 'If an account with that email exists, a reset token has been generated.',
      });
    }

    const rawToken = crypto.randomBytes(20).toString('hex');
    user.resetPasswordToken = crypto.createHash('sha256').update(rawToken).digest('hex');
    user.resetPasswordExpire = new Date(Date.now() + 15 * 60 * 1000);
    await user.save({ validateBeforeSave: false });

    res.json({
      success: true,
      message: 'Password reset token generated (valid for 15 minutes).',
      // Returned in non-SMTP local environment so password reset can be tested end-to-end
      resetToken: rawToken,
    });
  } catch (err) {
    next(err);
  }
};

exports.resetPassword = async (req, res, next) => {
  try {
    const { token, password } = req.body;
    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpire: { $gt: new Date() },
    }).select('+resetPasswordToken +resetPasswordExpire');

    if (!user) {
      return res.status(400).json({ success: false, message: 'Invalid or expired reset token' });
    }

    user.password = password;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpire = undefined;
    await user.save();

    res.json({ success: true, message: 'Password updated successfully. You may now log in.' });
  } catch (err) {
    next(err);
  }
};
