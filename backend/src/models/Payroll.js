const mongoose = require('mongoose');

const payrollSchema = new mongoose.Schema(
  {
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      required: true,
    },
    month: {
      type: Number,
      required: true,
      min: 1,
      max: 12,
    },
    year: {
      type: Number,
      required: true,
      min: 2000,
      max: 2100,
    },
    basicSalary: {
      type: Number,
      required: true,
      min: 0,
    },
    allowances: {
      hra: { type: Number, default: 0, min: 0 },
      transport: { type: Number, default: 0, min: 0 },
      medical: { type: Number, default: 0, min: 0 },
      bonus: { type: Number, default: 0, min: 0 },
    },
    deductions: {
      tax: { type: Number, default: 0, min: 0 },
      pf: { type: Number, default: 0, min: 0 },
      unpaidLeave: { type: Number, default: 0, min: 0 },
      other: { type: Number, default: 0, min: 0 },
    },
    grossSalary: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalDeductions: {
      type: Number,
      default: 0,
      min: 0,
    },
    netPay: {
      type: Number,
      default: 0,
      min: 0,
    },
    paymentStatus: {
      type: String,
      enum: ['Pending', 'Paid'],
      default: 'Pending',
    },
    paidAt: {
      type: Date,
      default: null,
    },
    remarks: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { timestamps: true }
);

payrollSchema.index({ employee: 1, month: 1, year: 1 }, { unique: true });

payrollSchema.pre('validate', function calculatePayrollTotals(next) {
  const a = this.allowances || {};
  const d = this.deductions || {};
  const totalAllowances =
    Number(a.hra || 0) + Number(a.transport || 0) + Number(a.medical || 0) + Number(a.bonus || 0);
  const totalDeductions =
    Number(d.tax || 0) + Number(d.pf || 0) + Number(d.unpaidLeave || 0) + Number(d.other || 0);

  this.grossSalary = Math.round((Number(this.basicSalary || 0) + totalAllowances) * 100) / 100;
  this.totalDeductions = Math.round(totalDeductions * 100) / 100;
  this.netPay = Math.max(0, Math.round((this.grossSalary - this.totalDeductions) * 100) / 100);
  next();
});

module.exports = mongoose.model('Payroll', payrollSchema);
