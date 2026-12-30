# Scholora — Smart Scholarship Management System

**"Your Dreams, Our Opportunities."**

Scholora is a responsive full-stack scholarship discovery, rule-based eligibility matching, application tracking, and administration web application built with React, TypeScript, Tailwind CSS, and an Express REST API.

## Core Features

- **Landing Page**: Hero with tagline, live scholarship search, featured sample scholarships, how it works, platform benefits, clearly labeled sample student stories, FAQ accordion, and validated contact form.
- **Role-Based Authentication**: Student registration, login/logout, password visibility toggle, forgot-password reset code flow, salted `scrypt` password hashing, and in-memory Bearer token sessions.
- **First-Run Admin Setup**: Claim the initial administrator account securely on first launch (or set `ADMIN_PASSCODE` in `.env` to protect admin provisioning).
- **Student Dashboard & Profile**: Complete academic and financial profile, profile completion meter, dashboard KPIs, upcoming deadlines, saved scholarships, and in-app notification centre.
- **Scholarship Explorer & Filters**: Search and filter by Government/Private, State/National, course, education level, category, family annual income, academic percentage, and deadline.
- **Smart Eligibility Matching**: Transparent rule-based comparison showing *Eligible*, *Potentially Eligible*, and *Not Eligible* scholarships with itemized reasons and missing profile prompts. Matching provides guidance only and never guarantees approval.
- **Application & Protected Documents**: Online application form with multi-document upload (PDF, PNG, JPG, WEBP, DOC, DOCX up to 5 MB each), stored outside web root with ownership-checked downloads and status tracking (`Submitted`, `Under Review`, `Approved`, `Rejected`).
- **Admin Dashboard**: Add, edit, and delete scholarships, manage deadlines, view registered students, review submitted applications and uploaded documents, and update application statuses with reviewer notes.

## Running Locally

1. Install dependencies:
   ```bash
   npm install
   ```
2. Optional environment configuration (copy `.env.example` to `.env`):
   - `ADMIN_PASSCODE` — Optional passcode to guard initial admin account setup.
   - `SESSION_SECRET` — Optional random signing secret for session tokens (a random per-process secret is generated if omitted).
3. Start the full-stack development server (Express API + Vite frontend on port 3000):
   ```bash
   npm run dev
   ```
4. Build and run for production:
   ```bash
   npm run build
   NODE_ENV=production npm start
   ```

## Database Notes

- The live application runs out-of-the-box with an atomic server-side JSON store (`data/scholora-db.json`) and private upload directory (`data/uploads/`) mirroring all 7 relational entities (`users`, `student_profiles`, `scholarships`, `applications`, `documents`, `saved_scholarships`, `notifications`).
- A complete MySQL 8.0+ relational schema DDL is provided in `database/schema.sql` for deploying with a standalone MySQL server.

## Sample Data Notice

All seeded scholarships and student testimonials are clearly marked **sample data** created for demonstration purposes and do not represent fabricated real-world government schemes.
