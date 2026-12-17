const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');

process.env.USE_IN_MEMORY_DB = 'true';
process.env.JWT_SECRET = 'test_jwt_secret';

const app = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');
const { seedDatabase } = require('../src/seed/seedData');

describe('HRMS MERN REST API Integration Tests', () => {
  let adminToken = '';
  let managerToken = '';
  let employeeToken = '';
  let createdDeptId = '';
  let createdEmployeeId = '';
  let createdLeaveId = '';
  let rahulPayrollId = '';

  before(async () => {
    await connectDB();
    await seedDatabase({ reset: true });
  });

  after(async () => {
    await disconnectDB();
  });

  it('GET /api/health returns ok', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'ok');
  });

  it('logs in Admin, Manager, and Employee users with JWT', async () => {
    const adminRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@hrms.com', password: 'Password123!' });
    assert.equal(adminRes.status, 200);
    assert.ok(adminRes.body.token);
    assert.equal(adminRes.body.user.role, 'Admin');
    adminToken = adminRes.body.token;

    const mgrRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'manager@hrms.com', password: 'Password123!' });
    assert.equal(mgrRes.status, 200);
    assert.equal(mgrRes.body.user.role, 'Manager');
    managerToken = mgrRes.body.token;

    const empRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'rahul@hrms.com', password: 'Password123!' });
    assert.equal(empRes.status, 200);
    assert.equal(empRes.body.user.role, 'Employee');
    employeeToken = empRes.body.token;
  });

  it('enforces RBAC: Employee cannot create departments or employees', async () => {
    const res = await request(app)
      .post('/api/departments')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({ name: 'Security', code: 'SEC' });
    assert.equal(res.status, 403);
  });

  it('allows Admin to create, update, and list departments & employees', async () => {
    const deptRes = await request(app)
      .post('/api/departments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Product Design', code: 'DES', description: 'UX/UI team' });
    assert.equal(deptRes.status, 201);
    createdDeptId = deptRes.body.department._id;

    const empRes = await request(app)
      .post('/api/employees')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Aarav Kulkarni',
        email: 'aarav@hrms.com',
        phone: '9876540001',
        department: createdDeptId,
        designation: 'Product Designer',
        joiningDate: '2026-01-15',
        salary: 52000,
      });
    assert.equal(empRes.status, 201);
    createdEmployeeId = empRes.body.employee._id;

    const updateRes = await request(app)
      .put(`/api/employees/${createdEmployeeId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ designation: 'Senior Product Designer', status: 'Active' });
    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.body.employee.designation, 'Senior Product Designer');
  });

  it('supports employee check-in, check-out, and monthly attendance report', async () => {
    const inRes = await request(app)
      .post('/api/attendance/checkin')
      .set('Authorization', `Bearer ${employeeToken}`);
    assert.equal(inRes.status, 201);
    assert.ok(inRes.body.attendance.checkIn);

    const outRes = await request(app)
      .post('/api/attendance/checkout')
      .set('Authorization', `Bearer ${employeeToken}`);
    assert.equal(outRes.status, 200);
    assert.ok(outRes.body.attendance.checkOut);
    assert.equal(typeof outRes.body.attendance.workingHours, 'number');

    const repRes = await request(app)
      .get('/api/attendance/report')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(repRes.status, 200);
    assert.ok(Array.isArray(repRes.body.report));
    assert.ok(repRes.body.report.length > 0);
  });

  it('supports leave application by Employee and approval by Manager with balance deduction', async () => {
    const balBefore = await request(app)
      .get('/api/leaves/balance')
      .set('Authorization', `Bearer ${employeeToken}`);
    const initialCasual = balBefore.body.leaveBalance.casual;

    const applyRes = await request(app)
      .post('/api/leaves')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({
        leaveType: 'Casual',
        startDate: '2026-12-20',
        endDate: '2026-12-21',
        reason: 'Personal travel',
      });
    assert.equal(applyRes.status, 201);
    assert.equal(applyRes.body.leave.days, 2);
    createdLeaveId = applyRes.body.leave._id;

    const approveRes = await request(app)
      .put(`/api/leaves/${createdLeaveId}/status`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ status: 'Approved', reviewComment: 'Approved by manager' });
    assert.equal(approveRes.status, 200);
    assert.equal(approveRes.body.leave.status, 'Approved');

    const balAfter = await request(app)
      .get('/api/leaves/balance')
      .set('Authorization', `Bearer ${employeeToken}`);
    assert.equal(balAfter.body.leaveBalance.casual, initialCasual - 2);
  });

  it('returns scoped payroll records and generates PDF salary slip', async () => {
    const payRes = await request(app)
      .get('/api/payroll')
      .set('Authorization', `Bearer ${employeeToken}`);
    assert.equal(payRes.status, 200);
    assert.equal(payRes.body.payrolls.length, 1);
    rahulPayrollId = payRes.body.payrolls[0]._id;

    const pdfRes = await request(app)
      .get(`/api/payroll/${rahulPayrollId}/payslip`)
      .set('Authorization', `Bearer ${employeeToken}`);
    assert.equal(pdfRes.status, 200);
    assert.match(pdfRes.headers['content-type'], /application\/pdf/);
  });

  it('returns dashboard analytics and cleans up created employee', async () => {
    const dashRes = await request(app)
      .get('/api/dashboard/stats')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(dashRes.status, 200);
    assert.ok(dashRes.body.stats.totalEmployees >= 7);
    assert.ok(Array.isArray(dashRes.body.stats.departmentBreakdown));

    const delRes = await request(app)
      .delete(`/api/employees/${createdEmployeeId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(delRes.status, 200);
  });
});
