const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const mongoose = require('mongoose');

const app = require('../src/app');
const User = require('../src/models/User');
const Department = require('../src/models/Department');
const Employee = require('../src/models/Employee');
const Attendance = require('../src/models/Attendance');
const Leave = require('../src/models/Leave');
const Payroll = require('../src/models/Payroll');
const Notification = require('../src/models/Notification');

describe('HRMS App Smoke, Security & Schema Validation Tests', () => {
  it('GET /api/health returns 200 ok', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.status, 'ok');
  });

  it('returns 404 JSON for unknown routes', async () => {
    const res = await request(app).get('/api/does-not-exist');
    assert.equal(res.status, 404);
    assert.equal(res.body.success, false);
  });

  it('validates login and registration payloads on the server', async () => {
    const badLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'not-an-email', password: '' });
    assert.equal(badLogin.status, 400);
    assert.equal(badLogin.body.success, false);

    const badRegister = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Test', email: 'test@hrms.com', password: '123' });
    assert.equal(badRegister.status, 400);
    assert.equal(badRegister.body.success, false);
  });

  it('protects all private endpoints with JWT authentication (401 without token)', async () => {
    const protectedEndpoints = [
      ['get', '/api/auth/me'],
      ['get', '/api/employees'],
      ['post', '/api/employees'],
      ['get', '/api/departments'],
      ['post', '/api/departments'],
      ['get', '/api/attendance'],
      ['post', '/api/attendance/checkin'],
      ['post', '/api/attendance/checkout'],
      ['get', '/api/leaves'],
      ['post', '/api/leaves'],
      ['get', '/api/payroll'],
      ['get', '/api/dashboard/stats'],
      ['get', '/api/notifications'],
    ];

    for (const [method, path] of protectedEndpoints) {
      const res = await request(app)[method](path);
      assert.equal(res.status, 401, `Expected 401 for ${method.toUpperCase()} ${path}`);
    }
  });

  it('rejects tampered/invalid JWT tokens', async () => {
    const res = await request(app)
      .get('/api/employees')
      .set('Authorization', 'Bearer invalid.jwt.token');
    assert.equal(res.status, 401);
  });

  it('validates Mongoose schemas and Payroll calculation hooks', async () => {
    const deptId = new mongoose.Types.ObjectId();
    const empId = new mongoose.Types.ObjectId();
    const userId = new mongoose.Types.ObjectId();

    const user = new User({ name: 'Rahul', email: 'rahul@example.com', password: 'Password123!' });
    await user.validate();
    assert.equal(user.role, 'Employee');

    const dept = new Department({ name: 'IT', code: 'IT', description: 'Tech' });
    await dept.validate();

    const emp = new Employee({
      employeeId: 'EMP101',
      name: 'Rahul Sharma',
      email: 'rahul@example.com',
      phone: '9876543210',
      department: deptId,
      designation: 'Software Developer',
      joiningDate: new Date('2026-01-10'),
      salary: 45000,
    });
    await emp.validate();
    assert.equal(emp.leaveBalance.casual, 12);

    const att = new Attendance({
      employee: empId,
      date: '2026-12-17',
      checkIn: new Date(),
    });
    await att.validate();

    const leave = new Leave({
      employee: empId,
      leaveType: 'Casual',
      startDate: new Date('2026-12-20'),
      endDate: new Date('2026-12-21'),
      days: 2,
      reason: 'Family event',
    });
    await leave.validate();
    assert.equal(leave.status, 'Pending');

    const payroll = new Payroll({
      employee: empId,
      month: 12,
      year: 2026,
      basicSalary: 45000,
      allowances: { hra: 9000, transport: 2000, medical: 1500, bonus: 2500 },
      deductions: { tax: 3000, pf: 5400, unpaidLeave: 0, other: 600 },
    });
    await payroll.validate();
    assert.equal(payroll.grossSalary, 60000);
    assert.equal(payroll.totalDeductions, 9000);
    assert.equal(payroll.netPay, 51000);

    const notif = new Notification({
      recipient: userId,
      title: 'Test',
      message: 'Hello',
      type: 'system',
    });
    await notif.validate();
  });
});
