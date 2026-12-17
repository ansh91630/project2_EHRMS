require('dotenv').config();
const User = require('../models/User');
const Department = require('../models/Department');
const Employee = require('../models/Employee');
const Attendance = require('../models/Attendance');
const Leave = require('../models/Leave');
const Payroll = require('../models/Payroll');
const Notification = require('../models/Notification');
const { connectDB, disconnectDB } = require('../config/db');

async function seedDatabase({ reset = false } = {}) {
  if (reset) {
    await Promise.all([
      Notification.deleteMany({}),
      Payroll.deleteMany({}),
      Leave.deleteMany({}),
      Attendance.deleteMany({}),
      Employee.deleteMany({}),
      Department.deleteMany({}),
      User.deleteMany({}),
    ]);
  }

  // Create departments
  const departments = await Department.insertMany([
    {
      name: 'Engineering',
      code: 'ENG',
      description: 'Product engineering, QA, and DevOps infrastructure.',
    },
    {
      name: 'Human Resources',
      code: 'HR',
      description: 'Talent acquisition, employee relations, and payroll operations.',
    },
    {
      name: 'Finance',
      code: 'FIN',
      description: 'Financial planning, accounting, and compliance.',
    },
    {
      name: 'Marketing',
      code: 'MKT',
      description: 'Growth marketing, brand communications, and outreach.',
    },
  ]);

  const deptByCode = Object.fromEntries(departments.map((d) => [d.code, d]));

  const seedPeople = [
    {
      employeeId: 'EMP100',
      name: 'Ananya Verma',
      email: 'admin@hrms.com',
      password: 'Password123!',
      role: 'Admin',
      phone: '9876500100',
      department: deptByCode.HR._id,
      designation: 'HR Director',
      joiningDate: new Date('2023-03-15'),
      salary: 85000,
      address: 'Bengaluru, KA',
      performanceRating: 5,
    },
    {
      employeeId: 'EMP101',
      name: 'Vikram Nair',
      email: 'manager@hrms.com',
      password: 'Password123!',
      role: 'Manager',
      phone: '9876500101',
      department: deptByCode.ENG._id,
      designation: 'Engineering Manager',
      joiningDate: new Date('2023-06-01'),
      salary: 78000,
      address: 'Bengaluru, KA',
      performanceRating: 5,
    },
    {
      employeeId: 'EMP102',
      name: 'Rahul Sharma',
      email: 'rahul@hrms.com',
      password: 'Password123!',
      role: 'Employee',
      phone: '9876543210',
      department: deptByCode.ENG._id,
      designation: 'Software Developer',
      joiningDate: new Date('2025-01-10'),
      salary: 45000,
      address: 'Pune, MH',
      performanceRating: 4,
    },
    {
      employeeId: 'EMP103',
      name: 'Priya Patel',
      email: 'priya@hrms.com',
      password: 'Password123!',
      role: 'Employee',
      phone: '9876500103',
      department: deptByCode.ENG._id,
      designation: 'Frontend Engineer',
      joiningDate: new Date('2024-08-19'),
      salary: 48000,
      address: 'Ahmedabad, GJ',
      performanceRating: 4,
    },
    {
      employeeId: 'EMP104',
      name: 'Karan Mehta',
      email: 'karan@hrms.com',
      password: 'Password123!',
      role: 'Manager',
      phone: '9876500104',
      department: deptByCode.FIN._id,
      designation: 'Finance Manager',
      joiningDate: new Date('2024-02-05'),
      salary: 72000,
      address: 'Mumbai, MH',
      performanceRating: 5,
    },
    {
      employeeId: 'EMP105',
      name: 'Sneha Reddy',
      email: 'sneha@hrms.com',
      password: 'Password123!',
      role: 'Employee',
      phone: '9876500105',
      department: deptByCode.MKT._id,
      designation: 'Digital Marketing Specialist',
      joiningDate: new Date('2025-04-12'),
      salary: 42000,
      address: 'Hyderabad, TS',
      performanceRating: 4,
    },
  ];

  const createdEmployees = [];
  const createdUsers = [];

  for (const person of seedPeople) {
    const user = await User.create({
      name: person.name,
      email: person.email,
      password: person.password,
      role: person.role,
      status: 'Active',
    });

    const emp = await Employee.create({
      employeeId: person.employeeId,
      user: user._id,
      name: person.name,
      email: person.email,
      phone: person.phone,
      department: person.department,
      designation: person.designation,
      joiningDate: person.joiningDate,
      salary: person.salary,
      status: 'Active',
      address: person.address,
      performanceRating: person.performanceRating,
    });

    user.employee = emp._id;
    await user.save();
    createdEmployees.push(emp);
    createdUsers.push(user);
  }

  // Assign department managers
  await Department.findByIdAndUpdate(deptByCode.ENG._id, { manager: createdEmployees[1]._id });
  await Department.findByIdAndUpdate(deptByCode.HR._id, { manager: createdEmployees[0]._id });
  await Department.findByIdAndUpdate(deptByCode.FIN._id, { manager: createdEmployees[4]._id });

  // Seed last 5 days attendance
  const now = new Date();
  for (let offset = 4; offset >= 1; offset -= 1) {
    const d = new Date(now);
    d.setDate(now.getDate() - offset);
    const dateStr = d.toISOString().slice(0, 10);

    for (const emp of createdEmployees) {
      const checkIn = new Date(`${dateStr}T09:15:00.000Z`);
      const checkOut = new Date(`${dateStr}T17:45:00.000Z`);
      await Attendance.create({
        employee: emp._id,
        date: dateStr,
        checkIn,
        checkOut,
        workingHours: 8.5,
        status: 'Present',
      });
    }
  }

  // Today's check-in for some employees (Rahul not checked in yet so demo user can test Check-In!)
  const todayStr = now.toISOString().slice(0, 10);
  for (const emp of [createdEmployees[0], createdEmployees[1], createdEmployees[3], createdEmployees[4]]) {
    await Attendance.create({
      employee: emp._id,
      date: todayStr,
      checkIn: new Date(`${todayStr}T09:05:00.000Z`),
      status: 'Present',
    });
  }

  // Seed leave requests
  const nextWeek = new Date(now);
  nextWeek.setDate(now.getDate() + 5);
  const nextWeekEnd = new Date(now);
  nextWeekEnd.setDate(now.getDate() + 6);

  await Leave.create([
    {
      employee: createdEmployees[2]._id,
      leaveType: 'Casual',
      startDate: nextWeek,
      endDate: nextWeekEnd,
      days: 2,
      reason: 'Family function out of town',
      status: 'Pending',
    },
    {
      employee: createdEmployees[3]._id,
      leaveType: 'Sick',
      startDate: now,
      endDate: now,
      days: 1,
      reason: 'Seasonal fever and doctor consultation',
      status: 'Pending',
    },
    {
      employee: createdEmployees[5]._id,
      leaveType: 'Earned',
      startDate: new Date(now.getTime() - 10 * 86400000),
      endDate: new Date(now.getTime() - 8 * 86400000),
      days: 3,
      reason: 'Annual vacation',
      status: 'Approved',
      reviewedBy: createdUsers[0]._id,
      reviewedAt: new Date(now.getTime() - 12 * 86400000),
      reviewComment: 'Approved, enjoy your break!',
    },
  ]);

  // Seed current month payroll
  const month = now.getMonth() + 1;
  const year = now.getFullYear();
  for (let i = 0; i < createdEmployees.length; i += 1) {
    const emp = createdEmployees[i];
    const basic = emp.salary;
    const hra = Math.round(basic * 0.2);
    const pf = Math.round(basic * 0.12);
    const tax = basic > 50000 ? Math.round(basic * 0.08) : Math.round(basic * 0.03);
    await Payroll.create({
      employee: emp._id,
      month,
      year,
      basicSalary: basic,
      allowances: { hra, transport: 2000, medical: 1500, bonus: i === 0 ? 5000 : 0 },
      deductions: { tax, pf, unpaidLeave: 0, other: 0 },
      paymentStatus: i < 4 ? 'Paid' : 'Pending',
      paidAt: i < 4 ? now : null,
    });
  }

  // Seed notifications
  await Notification.create([
    {
      recipient: createdUsers[0]._id,
      title: 'Pending Leave Requests',
      message: '2 team leave requests are awaiting your review.',
      type: 'leave',
      link: '/leaves',
    },
    {
      recipient: createdUsers[1]._id,
      title: 'Engineering Leave Request',
      message: 'Rahul Sharma and Priya Patel have pending leave requests.',
      type: 'leave',
      link: '/leaves',
    },
    {
      recipient: createdUsers[2]._id,
      title: 'Salary Slip Available',
      message: `Your salary slip for ${month}/${year} has been processed.`,
      type: 'payroll',
      link: '/payroll',
    },
  ]);

  console.log('Seed completed: 4 departments, 6 employees/users, attendance, leaves, payroll & notifications.');
}

async function seedDatabaseIfEmpty() {
  const count = await User.countDocuments();
  if (count === 0) {
    await seedDatabase({ reset: false });
  }
}

if (require.main === module) {
  (async () => {
    try {
      await connectDB();
      await seedDatabase({ reset: true });
      await disconnectDB();
      process.exit(0);
    } catch (err) {
      console.error('Seed error:', err);
      process.exit(1);
    }
  })();
}

module.exports = { seedDatabase, seedDatabaseIfEmpty };
