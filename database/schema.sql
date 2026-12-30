-- Scholora — Smart Scholarship Management System
-- MySQL 8.0+ Relational Database Schema
-- Covers users, student_profiles, verified scholarships, applications,
-- documents, saved_scholarships, notifications, student_document_checklist,
-- scholarship_comparisons, and contact_messages.

CREATE DATABASE IF NOT EXISTS scholora_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE scholora_db;

-- 1. Users table (role-based access with salted scrypt/bcrypt password hashes)
CREATE TABLE users (
  id VARCHAR(36) PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('student', 'admin') NOT NULL DEFAULT 'student',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 2. Student Profiles table
CREATE TABLE student_profiles (
  user_id VARCHAR(36) PRIMARY KEY,
  phone VARCHAR(24) NOT NULL DEFAULT '',
  state VARCHAR(80) NOT NULL DEFAULT '',
  district VARCHAR(80) NOT NULL DEFAULT '',
  college_name VARCHAR(160) NOT NULL DEFAULT '',
  course VARCHAR(120) NOT NULL DEFAULT '',
  education_level ENUM('High School', 'Diploma', 'Undergraduate', 'Postgraduate', 'Doctoral', '') NOT NULL DEFAULT '',
  current_year VARCHAR(40) NOT NULL DEFAULT '',
  academic_percentage DECIMAL(5,2) NULL,
  family_annual_income DECIMAL(12,2) NULL,
  category VARCHAR(40) NOT NULL DEFAULT '',
  institution_type ENUM('Government', 'Private', 'Aided', 'Autonomous', '') NOT NULL DEFAULT '',
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_profile_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 3. Verified Scholarships table
CREATE TABLE scholarships (
  id VARCHAR(36) PRIMARY KEY,
  title VARCHAR(200) NOT NULL,
  provider VARCHAR(200) NOT NULL,
  provider_type ENUM('Government', 'Private') NOT NULL,
  scope ENUM('State', 'National') NOT NULL,
  target_state VARCHAR(200) NOT NULL DEFAULT '',
  target_district VARCHAR(120) NOT NULL DEFAULT 'All Districts',
  scholarship_types JSON NOT NULL,
  education_level VARCHAR(60) NOT NULL,
  education_qualification TEXT NOT NULL,
  eligible_courses JSON NOT NULL,
  eligible_categories JSON NOT NULL,
  institution_types JSON NOT NULL,
  amount DECIMAL(12,2) NOT NULL DEFAULT 0,
  benefit_summary TEXT NOT NULL,
  currency VARCHAR(8) NOT NULL DEFAULT 'INR',
  min_percentage DECIMAL(5,2) NOT NULL DEFAULT 0,
  max_annual_income DECIMAL(12,2) NULL,
  income_requirement_note TEXT NOT NULL,
  eligibility_criteria_note TEXT NOT NULL,
  opening_date VARCHAR(60) NOT NULL DEFAULT 'Not announced',
  deadline DATE NULL,
  closing_date_label VARCHAR(60) NOT NULL DEFAULT 'Not announced',
  application_status ENUM('Open', 'Upcoming', 'Closed') NOT NULL DEFAULT 'Upcoming',
  description TEXT NOT NULL,
  required_documents JSON NOT NULL,
  official_url VARCHAR(255) NOT NULL DEFAULT '',
  source_name VARCHAR(200) NOT NULL DEFAULT '',
  source_url VARCHAR(255) NOT NULL DEFAULT '',
  last_verified_date DATE NOT NULL,
  is_sample BOOLEAN NOT NULL DEFAULT FALSE,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  created_by VARCHAR(36) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_scholarship_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_scholarships_deadline (deadline),
  INDEX idx_scholarships_status (application_status),
  INDEX idx_scholarships_scope (scope, provider_type)
);

-- 4. Applications table (internal tracker — never stores government portal passwords)
CREATE TABLE applications (
  id VARCHAR(36) PRIMARY KEY,
  scholarship_id VARCHAR(36) NOT NULL,
  student_id VARCHAR(36) NOT NULL,
  status ENUM('Submitted', 'Under Review', 'Approved', 'Rejected') NOT NULL DEFAULT 'Submitted',
  statement_of_purpose TEXT NOT NULL,
  academic_percentage_snapshot DECIMAL(5,2) NOT NULL,
  family_income_snapshot DECIMAL(12,2) NOT NULL,
  reviewer_notes TEXT NOT NULL DEFAULT '',
  submitted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_student_scholarship (student_id, scholarship_id),
  CONSTRAINT fk_app_scholarship FOREIGN KEY (scholarship_id) REFERENCES scholarships(id) ON DELETE CASCADE,
  CONSTRAINT fk_app_student FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_applications_status (status)
);

-- 5. Documents table (files stored outside web root with UUID names)
CREATE TABLE documents (
  id VARCHAR(36) PRIMARY KEY,
  application_id VARCHAR(36) NOT NULL,
  owner_id VARCHAR(36) NOT NULL,
  label VARCHAR(100) NOT NULL,
  original_name VARCHAR(255) NOT NULL,
  stored_name VARCHAR(255) NOT NULL UNIQUE,
  mime_type VARCHAR(120) NOT NULL,
  size_bytes INT UNSIGNED NOT NULL,
  uploaded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_doc_application FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE,
  CONSTRAINT fk_doc_owner FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 6. Saved Scholarships table
CREATE TABLE saved_scholarships (
  user_id VARCHAR(36) NOT NULL,
  scholarship_id VARCHAR(36) NOT NULL,
  saved_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, scholarship_id),
  CONSTRAINT fk_saved_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_saved_scholarship FOREIGN KEY (scholarship_id) REFERENCES scholarships(id) ON DELETE CASCADE
);

-- 7. Student Document Readiness Checklist table
CREATE TABLE student_document_checklist (
  user_id VARCHAR(36) PRIMARY KEY,
  ready_keys JSON NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_checklist_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 8. Scholarship Comparison Shortlist table (max 4 per student)
CREATE TABLE scholarship_comparisons (
  user_id VARCHAR(36) PRIMARY KEY,
  scholarship_ids JSON NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_compare_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 9. Notifications table
CREATE TABLE notifications (
  id VARCHAR(36) PRIMARY KEY,
  user_id VARCHAR(36) NOT NULL,
  type ENUM('application_status', 'deadline_reminder', 'new_scholarship', 'system') NOT NULL,
  title VARCHAR(180) NOT NULL,
  message TEXT NOT NULL,
  related_id VARCHAR(36) NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_notification_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_notifications_user_read (user_id, is_read, created_at)
);

-- 10. Contact Messages table
CREATE TABLE contact_messages (
  id VARCHAR(36) PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(190) NOT NULL,
  subject VARCHAR(150) NOT NULL,
  message TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 11. Student Vault Documents table (stores file metadata only; bytes stay in private server storage)
CREATE TABLE student_documents (
  id VARCHAR(36) PRIMARY KEY,
  owner_id VARCHAR(36) NOT NULL,
  document_type ENUM(
    'Aadhaar Card',
    'Income Certificate',
    'Community Certificate',
    '10th Marksheet',
    '12th Marksheet',
    'College ID',
    'Bonafide Certificate',
    'Bank Passbook'
  ) NOT NULL,
  canonical_key VARCHAR(40) NOT NULL,
  original_name VARCHAR(255) NOT NULL,
  stored_name VARCHAR(255) NOT NULL UNIQUE,
  mime_type VARCHAR(80) NOT NULL,
  size_bytes INT UNSIGNED NOT NULL,
  upload_status ENUM('Uploaded') NOT NULL DEFAULT 'Uploaded',
  verification_status ENUM('Pending Verification', 'Verified', 'Rejected') NOT NULL DEFAULT 'Pending Verification',
  reviewer_notes TEXT NOT NULL DEFAULT '',
  uploaded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_vault_doc_owner FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_vault_doc_owner_type (owner_id, canonical_key),
  INDEX idx_vault_doc_verification (verification_status)
);

-- 12. Automated Email Notifications history table
CREATE TABLE email_notifications (
  id VARCHAR(36) PRIMARY KEY,
  user_id VARCHAR(36) NOT NULL,
  application_id VARCHAR(36) NOT NULL,
  scholarship_id VARCHAR(36) NOT NULL,
  scholarship_name VARCHAR(200) NOT NULL,
  recipient_email VARCHAR(190) NOT NULL,
  decision_status ENUM('Approved', 'Rejected') NOT NULL,
  trigger_source ENUM('admin_authorized', 'student_official_portal') NOT NULL,
  provider VARCHAR(40) NOT NULL DEFAULT 'unconfigured',
  provider_message_id VARCHAR(190) NULL,
  delivery_status ENUM('Sent', 'Failed', 'Skipped') NOT NULL,
  error_message TEXT NOT NULL DEFAULT '',
  retry_count INT UNSIGNED NOT NULL DEFAULT 0,
  sent_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_email_notif_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_email_notif_app FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE,
  INDEX idx_email_notif_app_status (application_id, decision_status, delivery_status),
  INDEX idx_email_notif_user_created (user_id, created_at)
);

-- 13. Student Email Notification Preferences table
CREATE TABLE email_preferences (
  user_id VARCHAR(36) PRIMARY KEY,
  status_decision_emails BOOLEAN NOT NULL DEFAULT TRUE,
  deadline_reminders BOOLEAN NOT NULL DEFAULT TRUE,
  new_scholarship_alerts BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_email_prefs_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
