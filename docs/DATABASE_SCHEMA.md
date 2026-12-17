# Database Schema & ER Diagram

WorkPulse HRMS uses **MongoDB** with **Mongoose** across 7 core collections: `users`, `employees`, `departments`, `attendances`, `leaves`, `payrolls`, and `notifications`.

## Entity-Relationship Diagram

```mermaid
erDiagram
    USERS ||--o| EMPLOYEES : "links profile"
    DEPARTMENTS ||--o{ EMPLOYEES : "contains"
    EMPLOYEES ||--o| DEPARTMENTS : "manages"
    EMPLOYEES ||--o{ ATTENDANCES : "logs"
    EMPLOYEES ||--o{ LEAVES : "requests"
    USERS ||--o{ LEAVES : "reviews"
    EMPLOYEES ||--o{ PAYROLLS : "receives"
    USERS ||--o{ NOTIFICATIONS : "receives"

    USERS {
        ObjectId _id PK
        string name
        string email UK
        string password
        string role "Admin | Manager | Employee"
        string status "Active | Inactive"
        ObjectId employee FK
    }

    DEPARTMENTS {
        ObjectId _id PK
        string name UK
        string code UK
        string description
        ObjectId manager FK
        string status
    }

    EMPLOYEES {
        ObjectId _id PK
        string employeeId UK
        ObjectId user FK
        string name
        string email UK
        string phone
        ObjectId department FK
        string designation
        date joiningDate
        number salary
        string status "Active | Inactive"
        object leaveBalance "casual, sick, earned"
        number performanceRating
    }

    ATTENDANCES {
        ObjectId _id PK
        ObjectId employee FK
        string date "YYYY-MM-DD"
        date checkIn
        date checkOut
        number workingHours
        string status "Present | Half-Day | Absent | On Leave"
    }

    LEAVES {
        ObjectId _id PK
        ObjectId employee FK
        string leaveType "Casual | Sick | Earned"
        date startDate
        date endDate
        number days
        string reason
        string status "Pending | Approved | Rejected"
        ObjectId reviewedBy FK
    }

    PAYROLLS {
        ObjectId _id PK
        ObjectId employee FK
        number month
        number year
        number basicSalary
        object allowances "hra, transport, medical, bonus"
        object deductions "tax, pf, unpaidLeave, other"
        number grossSalary
        number totalDeductions
        number netPay
        string paymentStatus "Pending | Paid"
    }

    NOTIFICATIONS {
        ObjectId _id PK
        ObjectId recipient FK
        string title
        string message
        string type "leave | payroll | attendance | system"
        boolean read
        string link
    }
```

## Indexes & Integrity Rules
- **users**: Unique index on `email`. Passwords are stored exclusively as bcrypt hashes (`select: false`).
- **employees**: Unique indexes on `employeeId`, `email`, and sparse unique on `user`; text index on `name`, `email`, `employeeId`, `designation`.
- **attendances**: Compound unique index on `{ employee: 1, date: 1 }` preventing duplicate check-ins on the same calendar date.
- **payrolls**: Compound unique index on `{ employee: 1, month: 1, year: 1 }` ensuring one salary record per employee per pay period.
