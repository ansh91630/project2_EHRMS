const PDFDocument = require('pdfkit');
const Payroll = require('../models/Payroll');
const Employee = require('../models/Employee');
const { createNotification } = require('../utils/notificationService');

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

exports.getPayrolls = async (req, res, next) => {
  try {
    const { month, year, employeeId, paymentStatus } = req.query;
    const filter = {};

    if (req.user.role !== 'Admin') {
      if (!req.user.employee) return res.json({ success: true, payrolls: [] });
      filter.employee = req.user.employee._id;
    } else if (employeeId) {
      filter.employee = employeeId;
    }

    if (month) filter.month = parseInt(month, 10);
    if (year) filter.year = parseInt(year, 10);
    if (paymentStatus) filter.paymentStatus = paymentStatus;

    const payrolls = await Payroll.find(filter)
      .populate({
        path: 'employee',
        select: 'employeeId name email designation department',
        populate: { path: 'department', select: 'name code' },
      })
      .sort({ year: -1, month: -1, createdAt: -1 });

    res.json({ success: true, count: payrolls.length, payrolls });
  } catch (err) {
    next(err);
  }
};

exports.createPayroll = async (req, res, next) => {
  try {
    const {
      employee: employeeId,
      month,
      year,
      basicSalary,
      allowances = {},
      deductions = {},
      paymentStatus = 'Pending',
      remarks = '',
    } = req.body;

    const emp = await Employee.findById(employeeId);
    if (!emp) {
      return res.status(404).json({ success: false, message: 'Employee not found' });
    }

    const existing = await Payroll.findOne({ employee: employeeId, month, year });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: `Payroll already exists for ${emp.name} (${MONTH_NAMES[month - 1]} ${year})`,
      });
    }

    const payroll = await Payroll.create({
      employee: employeeId,
      month,
      year,
      basicSalary: basicSalary ?? emp.salary,
      allowances,
      deductions,
      paymentStatus,
      paidAt: paymentStatus === 'Paid' ? new Date() : null,
      remarks,
    });

    if (emp.user) {
      await createNotification(req.app, {
        recipient: emp.user,
        title: 'Salary Slip Generated',
        message: `Your payroll for ${MONTH_NAMES[month - 1]} ${year} (Net: ₹${payroll.netPay.toLocaleString()}) is ready.`,
        type: 'payroll',
        link: '/payroll',
      });
    }

    const populated = await Payroll.findById(payroll._id).populate({
      path: 'employee',
      select: 'employeeId name email designation department',
      populate: { path: 'department', select: 'name code' },
    });

    res.status(201).json({ success: true, payroll: populated });
  } catch (err) {
    next(err);
  }
};

exports.updatePayroll = async (req, res, next) => {
  try {
    const payroll = await Payroll.findById(req.params.id).populate('employee');
    if (!payroll) {
      return res.status(404).json({ success: false, message: 'Payroll record not found' });
    }

    const { basicSalary, allowances, deductions, paymentStatus, remarks } = req.body;
    if (basicSalary !== undefined) payroll.basicSalary = basicSalary;
    if (allowances !== undefined) payroll.allowances = { ...payroll.allowances.toObject(), ...allowances };
    if (deductions !== undefined) payroll.deductions = { ...payroll.deductions.toObject(), ...deductions };
    if (remarks !== undefined) payroll.remarks = remarks;

    if (paymentStatus !== undefined) {
      payroll.paymentStatus = paymentStatus;
      if (paymentStatus === 'Paid' && !payroll.paidAt) {
        payroll.paidAt = new Date();
      } else if (paymentStatus === 'Pending') {
        payroll.paidAt = null;
      }
    }

    await payroll.save();

    if (paymentStatus === 'Paid' && payroll.employee?.user) {
      await createNotification(req.app, {
        recipient: payroll.employee.user,
        title: 'Salary Credited',
        message: `Your salary for ${MONTH_NAMES[payroll.month - 1]} ${payroll.year} has been marked Paid.`,
        type: 'payroll',
        link: '/payroll',
      });
    }

    const populated = await Payroll.findById(payroll._id).populate({
      path: 'employee',
      select: 'employeeId name email designation department',
      populate: { path: 'department', select: 'name code' },
    });

    res.json({ success: true, payroll: populated });
  } catch (err) {
    next(err);
  }
};

exports.generateMonthlyPayroll = async (req, res, next) => {
  try {
    const now = new Date();
    const month = parseInt(req.body.month, 10) || now.getMonth() + 1;
    const year = parseInt(req.body.year, 10) || now.getFullYear();

    const activeEmployees = await Employee.find({ status: 'Active' });
    const created = [];

    for (const emp of activeEmployees) {
      const exists = await Payroll.exists({ employee: emp._id, month, year });
      if (exists) continue;

      const basic = emp.salary;
      const hra = Math.round(basic * 0.2);
      const transport = 2000;
      const medical = 1500;
      const pf = Math.round(basic * 0.12);
      const gross = basic + hra + transport + medical;
      const tax = gross > 50000 ? Math.round(gross * 0.08) : Math.round(gross * 0.03);

      const record = await Payroll.create({
        employee: emp._id,
        month,
        year,
        basicSalary: basic,
        allowances: { hra, transport, medical, bonus: 0 },
        deductions: { tax, pf, unpaidLeave: 0, other: 0 },
        paymentStatus: 'Pending',
      });
      created.push(record);

      if (emp.user) {
        await createNotification(req.app, {
          recipient: emp.user,
          title: 'Payroll Generated',
          message: `Payroll for ${MONTH_NAMES[month - 1]} ${year} has been generated.`,
          type: 'payroll',
          link: '/payroll',
        });
      }
    }

    res.status(201).json({
      success: true,
      message: `Generated ${created.length} payroll record(s) for ${MONTH_NAMES[month - 1]} ${year}`,
      generatedCount: created.length,
    });
  } catch (err) {
    next(err);
  }
};

exports.downloadPayslipPdf = async (req, res, next) => {
  try {
    const payroll = await Payroll.findById(req.params.id).populate({
      path: 'employee',
      populate: { path: 'department', select: 'name code' },
    });

    if (!payroll) {
      return res.status(404).json({ success: false, message: 'Payroll record not found' });
    }

    const isOwner =
      req.user.employee && req.user.employee._id.toString() === payroll.employee._id.toString();
    if (req.user.role !== 'Admin' && !isOwner) {
      return res.status(403).json({ success: false, message: 'Forbidden: cannot access this payslip' });
    }

    const emp = payroll.employee;
    const periodLabel = `${MONTH_NAMES[payroll.month - 1]} ${payroll.year}`;

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="Payslip_${emp.employeeId}_${payroll.month}_${payroll.year}.pdf"`
    );

    const doc = new PDFDocument({ margin: 50 });
    doc.pipe(res);

    doc.fontSize(20).fillColor('#1e3a8a').text('WorkPulse HRMS', { align: 'left' });
    doc.fontSize(11).fillColor('#475569').text('Official Monthly Salary Slip', { align: 'left' });
    doc.moveDown(0.5);
    doc.moveTo(50, doc.y).lineTo(545, doc.y).strokeColor('#cbd5e1').stroke();
    doc.moveDown(1);

    doc.fontSize(12).fillColor('#0f172a').text(`Pay Period: ${periodLabel}`, { align: 'right' });
    doc.text(`Status: ${payroll.paymentStatus}`, { align: 'right' });
    doc.moveUp(2);

    doc.text(`Employee Name: ${emp.name}`);
    doc.text(`Employee ID: ${emp.employeeId}`);
    doc.text(`Department: ${emp.department?.name || 'N/A'}`);
    doc.text(`Designation: ${emp.designation}`);
    doc.moveDown(1.2);

    doc.fontSize(13).fillColor('#1e3a8a').text('Earnings');
    doc.moveDown(0.3);
    doc.fontSize(11).fillColor('#0f172a');
    doc.text(`Basic Salary: INR ${payroll.basicSalary.toLocaleString()}`);
    doc.text(`HRA: INR ${(payroll.allowances?.hra || 0).toLocaleString()}`);
    doc.text(`Transport Allowance: INR ${(payroll.allowances?.transport || 0).toLocaleString()}`);
    doc.text(`Medical Allowance: INR ${(payroll.allowances?.medical || 0).toLocaleString()}`);
    doc.text(`Bonus: INR ${(payroll.allowances?.bonus || 0).toLocaleString()}`);
    doc.font('Helvetica-Bold').text(`Gross Salary: INR ${payroll.grossSalary.toLocaleString()}`);
    doc.font('Helvetica').moveDown(1);

    doc.fontSize(13).fillColor('#991b1b').text('Deductions');
    doc.moveDown(0.3);
    doc.fontSize(11).fillColor('#0f172a');
    doc.text(`Income Tax: INR ${(payroll.deductions?.tax || 0).toLocaleString()}`);
    doc.text(`Provident Fund (PF): INR ${(payroll.deductions?.pf || 0).toLocaleString()}`);
    doc.text(`Unpaid Leave: INR ${(payroll.deductions?.unpaidLeave || 0).toLocaleString()}`);
    doc.text(`Other Deductions: INR ${(payroll.deductions?.other || 0).toLocaleString()}`);
    doc.font('Helvetica-Bold').text(`Total Deductions: INR ${payroll.totalDeductions.toLocaleString()}`);
    doc.moveDown(1.2);

    doc.moveTo(50, doc.y).lineTo(545, doc.y).strokeColor('#cbd5e1').stroke();
    doc.moveDown(0.8);
    doc.fontSize(15).fillColor('#065f46').text(`Net Pay: INR ${payroll.netPay.toLocaleString()}`);
    doc.font('Helvetica').fontSize(9).fillColor('#64748b').moveDown(2);
    doc.text('This is a computer-generated salary slip and does not require a physical signature.');

    doc.end();
  } catch (err) {
    next(err);
  }
};
