# WorkPulse HRMS — Human Resource Management System (MERN Stack)

A full-stack **Human Resource Management System (HRMS)** built with **MongoDB, Express.js, React.js, and Node.js**, featuring JWT authentication, role-based access control (`Admin`, `Manager`, `Employee`), attendance check-in/out, leave approval workflows, automated payroll calculation with PDF salary slips, real-time notifications, Excel export, and interactive Chart.js analytics.

---

## Key Features

1. **Authentication & Role-Based Access Control (RBAC)**
   - JWT authentication with `bcryptjs` password hashing.
   - Three roles: **Admin / HR**, **Manager**, and **Employee**.
   - Login, registration, and forgot/reset password token flow.
2. **Employee Management**
   - Full CRUD operations (`Admin`), search/filter by name, ID, email, department, and status.
   - Department & designation assignment, performance rating, Active/Inactive status.
   - Export employee directory to Excel (`.xlsx`).
3. **Department Management**
   - Create, update, delete departments; assign department managers; view department-wise employees.
4. **Attendance Management**
   - Daily check-in and check-out with automatic working hours calculation and half-day detection.
   - Attendance logs and monthly attendance summary reports.
5. **Leave Management**
   - Apply for Casual, Sick, or Earned leave with automatic balance validation.
   - Admin/Manager approval & rejection workflow with balance deduction and notifications.
6. **Payroll Management**
   - Salary structure (Basic, HRA, Transport, Medical, Bonus, Tax, PF, Unpaid Leave).
   - Auto-generate monthly payroll for all active employees or add custom entries.
   - Downloadable **PDF Salary Slips** (`pdfkit`).
7. **Dashboard, Analytics & Real-Time Notifications**
   - Interactive `Chart.js` visualizations (7-day attendance trend, today's split, department headcount).
   - MongoDB-persisted notifications with real-time `Socket.IO` delivery.

---

## Project Structure

```text
hrms-mern/
├── backend/
│   ├── src/
│   │   ├── config/db.js
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── seed/seedData.js
│   │   ├── utils/notificationService.js
│   │   ├── app.js
│   │   └── server.js
│   ├── tests/api.test.js
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── api/axios.js
│   │   ├── components/
│   │   ├── context/AuthContext.jsx
│   │   ├── pages/
│   │   ├── App.jsx
│   │   └── main.jsx
│   └── vite.config.js
└── docs/
    ├── API_DOCUMENTATION.md
    └── DATABASE_SCHEMA.md
```

---

## Getting Started

### 1. Install Dependencies
```bash
npm run install:all
```

### 2. Configure Environment
Copy `backend/.env.example` to `backend/.env`:
```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/hrms_db
JWT_SECRET=your_super_secret_jwt_key
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
# Optional: set USE_IN_MEMORY_DB=true if you do not have a local mongod running
USE_IN_MEMORY_DB=false
```

### 3. Seed Sample Data (for persistent MongoDB)
```bash
npm run seed
```
*(If `USE_IN_MEMORY_DB=true`, the server automatically seeds sample data on startup.)*

### 4. Run Development Servers
In two terminals:
```bash
npm run dev:backend
npm run dev:frontend
```
Open `http://localhost:5173` in your browser.

---

## Demo Credentials (Seeded)

| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin / HR** | `admin@hrms.com` | `Password123!` |
| **Manager (Engineering)** | `manager@hrms.com` | `Password123!` |
| **Employee (Rahul Sharma)** | `rahul@hrms.com` | `Password123!` |

---

## Running Tests & Production Build

```bash
# Run backend API integration tests (uses mongodb-memory-server)
npm test

# Build frontend for production
npm run build
```

---

## Documentation
- [Database Schema & ER Diagram](docs/DATABASE_SCHEMA.md)
- [REST API Documentation](docs/API_DOCUMENTATION.md)
