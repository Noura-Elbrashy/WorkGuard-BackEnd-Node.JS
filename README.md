# WorkGuard — Workforce Management System (Backend)

## Overview
WorkGuard is a backend-driven workforce management system designed to help organizations enforce accurate attendance tracking and automate payroll workflows across multi-branch environments.

The system focuses on real-world operational challenges such as employee validation, attendance policies, role-based access control, and secure payroll processing.

**Production-inspired backend system designed to reflect real organizational workforce operations.**


## Screenshots

### Admin Dashboard
<img width="1919" height="1079" alt="Screenshot 2026-02-11 143321" src="https://github.com/user-attachments/assets/11401715-e740-48c3-8282-f2a62f9dcd6f" />

### Attendance & Deduction Policies
<img width="1854" height="1079" alt="Screenshot 2026-02-11 143140" src="https://github.com/user-attachments/assets/44578841-2f4a-4bf4-bbf9-c5e189e07362" />

### Employee Check-In / Check-Out
<img width="1919" height="1076" alt="Screenshot 2026-02-11 121101" src="https://github.com/user-attachments/assets/44833688-e263-4789-85d6-62fb7f40f6d1" />

## Device Authorization & Control
<img width="1912" height="1079" alt="Screenshot 2026-02-11 145105" src="https://github.com/user-attachments/assets/81982b1a-68d3-4682-b178-cb277c5b1851" />

### Leave Policies
<img width="1919" height="1079" alt="Screenshot 2026-02-11 132630" src="https://github.com/user-attachments/assets/a1047d73-924f-4c92-8fe5-aa201590ce13" />


---
## Key Features

### Multi-Factor Attendance Validation
- GPS geofencing to verify employee location  
- IP & Wi-Fi network validation  
- Biometric authentication support  
- Branch-based attendance enforcement  

### Payroll Automation
- Attendance-based salary calculations  
- Automated deductions based on company policies  
- Configurable payroll rules  

### Leave Management Workflow
- Annual leave tracking  
- Paid and unpaid leave handling  
- Multi-level approval process  

### Role-Based Access Control (RBAC)
- Secure JWT authentication  
- Super Admin and Branch Admin roles  
- Permission-based system access  

### Multi-Branch Workforce Tracking
- Supports employees operating across multiple branches  
- Tracks movement and transition times  

### Background Jobs
- Automated notifications and reports using Agenda.js  
- Email services powered by Nodemailer  

---

## Tech Stack
- **Node.js**
- **Express.js**
- **MongoDB**
- **JWT Authentication**
- **Agenda.js**
- **Nodemailer**

---

## Design Decisions
- MongoDB was chosen for its flexibility in handling dynamic attendance policies.
- JWT was implemented to ensure stateless and secure authentication.
- Agenda.js enables reliable background job scheduling.

---

## Architecture Highlights
- Modular and scalable folder structure  
- Separation of concerns (Controllers, Services, Middleware)  
- Secure authentication flow  
- Policy-driven business logic  

---
## System Architecture

The backend follows a layered architecture designed to promote scalability, maintainability, and clear separation of concerns.

Client → Routes → Middleware → Controllers → Services → Database

- Controllers handle HTTP requests and responses  
- Services encapsulate business logic  
- Middleware manages authentication and validation  
- MongoDB supports flexible workforce data modeling  
- Agenda.js powers background job processing
  
---

## Status
Actively under development with upcoming enhancements including overtime management and production deployment.

---

## Getting Started

### Prerequisites
- Node.js  
- MongoDB  

### Installation

```bash
git clone https://github.com/Noura-Elbrashy/WorkGuard-BackEnd-Node.JS.git
cd WorkGuard-BackEnd-Node.JS
npm install
npm run dev
```
--- 
## Environment Variables
Create a `.env` file and configure:

PORT=

MONGO_URI=

JWT_SECRET=

EMAIL_USER=

EMAIL_PASS=

FRONTEND_URL=

---
## Client Application
👉 https://github.com/Noura-Elbrashy/WorkGuard-frontend.git
