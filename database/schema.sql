-- Scholora — Smart Scholarship Management System
-- MySQL 8.0+ Relational Database Schema
-- Mirrors all 7 core tables: users, student_profiles, scholarships,
-- applications, documents, saved_scholarships, and notifications.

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

-- 3. Scholarships table
CREATE TABLE scholarships (
  id VARCHAR(36) PRIMARY KEY,
  title VARCHAR(180) NOT NULL,
  provider VARCHAR(160) NOT NULL,
  provider_type ENUM('Government', 'Private') NOT NULL,
  scope ENUM('State', 'National') NOT NULL,
  target_state VARCHAR(80) NULL,
  education_level VARCHAR(60) NOT NULL,
  eligible_courses TEXT NOT NULL,
  eligible_categories TEXT NOT NULL,
  institution_types TEXT NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  currency VARCHAR(8) NOT NULL DEFAULT 'INR',
  min_percentage DECIMAL(5,2) NOT NULL DEFAULT 0,
  max_annual_income DECIMAL(12,2) NULL,
  deadline DATE NOT NULL,
  description TEXT NOT NULL,
  required_documents TEXT NOT NULL,
  official_url VARCHAR(255) NULL,
  is_sample BOOLEAN NOT NULL DEFAULT TRUE,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  created_by VARCHAR(36) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_scholarship_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_scholarships_deadline (deadline),
  INDEX idx_scholarships_scope (scope, provider_type)
);

-- 4. Applications table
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

-- 7. Notifications table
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
