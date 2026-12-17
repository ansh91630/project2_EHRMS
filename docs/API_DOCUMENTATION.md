# REST API Documentation

Base URL: `/api`  
All protected endpoints require header:
```http
Authorization: Bearer <jwt_token>
```

---

## 1. Authentication (`/api/auth`)

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register a new employee account (bootstraps first account as Admin if empty) |
| `POST` | `/api/auth/login` | Public | Authenticate user and return JWT + hydrated user/employee profile |
| `GET` | `/api/auth/me` | Protected | Return current authenticated user profile |
| `POST` | `/api/auth/forgot-password` | Public | Generate a time-limited password reset token |
| `POST` | `/api/auth/reset-password` | Public | Reset password using valid reset token |

---

## 2. Employees (`/api/employees`)

| Method | Endpoint | Roles | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/employees` | All | List employees (scoped by role; supports `q`, `department`, `status`, `page`, `limit`) |
| `GET` | `/api/employees/:id` | All (Scoped) | Get full employee profile + recent attendance & leaves |
| `POST` | `/api/employees` | Admin | Create new employee & linked user account |
| `PUT` | `/api/employees/:id` | Admin / Self | Update employee record (Employees may edit own `phone` and `address`) |
| `DELETE` | `/api/employees/:id` | Admin | Delete employee and linked user account |
| `GET` | `/api/employees/export/excel` | Admin, Manager | Download employee directory as `.xlsx` Excel workbook |

---

## 3. Departments (`/api/departments`)

| Method | Endpoint | Roles | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/departments` | All | List departments with manager details and employee counts |
| `GET` | `/api/departments/:id` | All | Get department details and department-wise employee list |
| `POST` | `/api/departments` | Admin | Create department and optionally assign manager |
| `PUT` | `/api/departments/:id` | Admin | Update department or change manager |
| `DELETE` | `/api/departments/:id` | Admin | Delete empty department |

---

## 4. Attendance (`/api/attendance`)

| Method | Endpoint | Roles | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/attendance/today` | All | Get logged-in employee's attendance record for today |
| `POST` | `/api/attendance/checkin` | All | Record today's check-in timestamp |
| `POST` | `/api/attendance/checkout` | All | Record check-out timestamp and compute `workingHours` |
| `GET` | `/api/attendance` | All (Scoped) | Query attendance logs (`month`, `year`, `date`, `status`, `employeeId`) |
| `GET` | `/api/attendance/report` | All (Scoped) | Monthly attendance aggregation report per employee |

---

## 5. Leaves (`/api/leaves`)

| Method | Endpoint | Roles | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/leaves/balance` | All | Get remaining `casual`, `sick`, and `earned` leave balance |
| `GET` | `/api/leaves` | All (Scoped) | List leave requests (Employee: own; Manager: team; Admin: all) |
| `POST` | `/api/leaves` | All | Apply for leave (`Casual`, `Sick`, `Earned`) with balance verification |
| `PUT` | `/api/leaves/:id/status` | Admin, Manager | Approve or reject leave request; deducts leave balance on approval |

---

## 6. Payroll (`/api/payroll`)

| Method | Endpoint | Roles | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/payroll` | All (Scoped) | View payroll records (`month`, `year`, `paymentStatus`, `employeeId`) |
| `POST` | `/api/payroll` | Admin | Create salary record with allowances & deductions |
| `POST` | `/api/payroll/generate` | Admin | Auto-generate monthly payroll for all active employees |
| `PUT` | `/api/payroll/:id` | Admin | Update salary figures or mark payment status `Paid` |
| `GET` | `/api/payroll/:id/payslip` | Admin / Owner | Generate and download formatted PDF salary slip |

---

## 7. Dashboard & Notifications

| Method | Endpoint | Roles | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/dashboard/stats` | All | Aggregated headcount, attendance trend, pending leaves, and payroll metrics |
| `GET` | `/api/notifications` | All | Fetch user's notifications and unread count |
| `PUT` | `/api/notifications/:id/read` | All | Mark a notification as read |
| `PUT` | `/api/notifications/read-all` | All | Mark all notifications as read |
