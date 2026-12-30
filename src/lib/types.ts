export type UserRole = 'student' | 'admin';

export type ProviderType = 'Government' | 'Private';
export type ScholarshipScope = 'State' | 'National';
export type EducationLevel =
  | 'High School'
  | 'Diploma'
  | 'Undergraduate'
  | 'Postgraduate'
  | 'Doctoral';
export type InstitutionType = 'Government' | 'Private' | 'Aided' | 'Autonomous';
export type ApplicationStatus = 'Submitted' | 'Under Review' | 'Approved' | 'Rejected';
export type EligibilityStatus = 'Eligible' | 'Needs Verification' | 'Not Eligible';
export type CriterionStatus = 'satisfied' | 'failed' | 'missing' | 'needs_check';
export type ScholarshipPortalStatus = 'Open' | 'Upcoming' | 'Closed';
export type ScholarshipCategoryTag =
  | 'National Scholarship Portal (NSP)'
  | 'Tamil Nadu State Government'
  | 'Central Government'
  | 'Private Provider'
  | 'Merit-Based'
  | 'Need-Based'
  | 'College & University';

export type NotificationType =
  | 'application_status'
  | 'deadline_reminder'
  | 'new_scholarship'
  | 'system';

export interface SafeUser {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

export interface StudentProfile {
  userId: string;
  phone: string;
  state: string;
  district: string;
  collegeName: string;
  course: string;
  educationLevel: EducationLevel | '';
  currentYear: string;
  academicPercentage: number | null;
  familyAnnualIncome: number | null;
  category: string;
  institutionType: InstitutionType | '';
  updatedAt: string;
}

export interface Scholarship {
  id: string;
  title: string;
  provider: string;
  providerType: ProviderType;
  scope: ScholarshipScope;
  targetState: string;
  targetDistrict: string;
  scholarshipTypes: ScholarshipCategoryTag[];
  educationLevel: EducationLevel | 'Any';
  educationQualification: string;
  eligibleCourses: string[];
  eligibleCategories: string[];
  institutionTypes: string[];
  amount: number;
  benefitSummary: string;
  currency: string;
  minPercentage: number;
  maxAnnualIncome: number | null;
  incomeRequirementNote: string;
  eligibilityCriteriaNote: string;
  openingDate: string; // Official date or "Not announced"
  deadline: string; // YYYY-MM-DD when officially announced, or ""
  closingDateLabel: string; // Display text when unannounced ("Not announced")
  applicationStatus: ScholarshipPortalStatus;
  description: string;
  requiredDocuments: string[];
  officialUrl: string;
  sourceName: string;
  sourceUrl: string;
  lastVerifiedDate: string; // YYYY-MM-DD
  isSample: boolean;
  isFeatured: boolean;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export type DocumentVerificationStatus = 'Pending Verification' | 'Verified' | 'Rejected';

export type VaultDocumentType =
  | 'Aadhaar Card'
  | 'Income Certificate'
  | 'Community Certificate'
  | '10th Marksheet'
  | '12th Marksheet'
  | 'College ID'
  | 'Bonafide Certificate'
  | 'Bank Passbook';

export interface StudentVaultDocument {
  id: string;
  ownerId: string;
  documentType: VaultDocumentType;
  canonicalKey: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  uploadStatus: 'Uploaded';
  verificationStatus: DocumentVerificationStatus;
  reviewerNotes: string;
  uploadedAt: string;
  updatedAt: string;
}

export const VAULT_DOCUMENT_TYPES: VaultDocumentType[] = [
  'Aadhaar Card',
  'Income Certificate',
  'Community Certificate',
  '10th Marksheet',
  '12th Marksheet',
  'College ID',
  'Bonafide Certificate',
  'Bank Passbook',
];

export interface DocumentRecord {
  id: string;
  applicationId: string;
  ownerId: string;
  label: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
}

export interface ApplicationRecord {
  id: string;
  scholarshipId: string;
  studentId: string;
  status: ApplicationStatus;
  statementOfPurpose: string;
  academicPercentageSnapshot: number;
  familyIncomeSnapshot: number;
  reviewerNotes: string;
  submittedAt: string;
  updatedAt: string;
  scholarship?: Scholarship;
  student?: SafeUser;
  studentProfile?: StudentProfile;
  documents?: DocumentRecord[];
}

export interface SavedScholarship {
  userId: string;
  scholarshipId: string;
  savedAt: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  relatedId: string | null;
  isRead: boolean;
  createdAt: string;
}

export type EmailDeliveryStatus = 'Sent' | 'Failed' | 'Skipped';
export type EmailTriggerSource = 'admin_authorized' | 'student_official_portal';

export interface EmailNotificationRecord {
  id: string;
  userId: string;
  applicationId: string;
  scholarshipId: string;
  scholarshipName: string;
  recipientEmail: string;
  studentName: string;
  decisionStatus: 'Approved' | 'Rejected';
  triggerSource: EmailTriggerSource;
  provider: 'resend' | 'sendgrid' | 'unconfigured';
  providerMessageId: string | null;
  deliveryStatus: EmailDeliveryStatus;
  errorMessage: string;
  retryCount: number;
  sentAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface EmailPreferences {
  userId: string;
  statusDecisionEmails: boolean;
  deadlineReminders: boolean;
  newScholarshipAlerts: boolean;
  updatedAt: string;
}

export interface CriterionCheck {
  key: string;
  label: string;
  status: CriterionStatus;
  requirement: string;
  studentValue: string;
  explanation: string;
}

export interface EligibilityResult {
  status: EligibilityStatus;
  matchScore: number;
  matchedReasons: string[];
  unmetReasons: string[];
  missingProfileFields: string[];
  verificationNotes: string[];
  criteriaChecks: CriterionCheck[];
  sortWeight: number;
  disclaimer: string;
}

export interface AlternativeRecommendation {
  scholarship: Scholarship;
  eligibility: EligibilityResult;
  reason: string;
}

export interface DocumentReadinessItem {
  requiredName: string;
  canonicalKey: string;
  available: boolean;
  source: 'checklist' | 'uploaded' | 'missing';
  matchedLabel?: string;
  verificationStatus?: DocumentVerificationStatus;
}

export interface ScholarshipDocumentReadiness {
  items: DocumentReadinessItem[];
  availableCount: number;
  uploadedCount: number;
  verifiedCount: number;
  totalCount: number;
  percent: number;
}

export interface StudentMatchEntry {
  scholarship: Scholarship;
  eligibility: EligibilityResult;
  documentReadiness: ScholarshipDocumentReadiness;
  alternatives: AlternativeRecommendation[];
}

export interface DeadlineBuckets {
  upcoming: Array<{ scholarship: Scholarship; daysLeft: number; isSaved: boolean; hasApplied: boolean }>;
  unannounced: Array<{ scholarship: Scholarship; isSaved: boolean; hasApplied: boolean }>;
  expired: Array<{ scholarship: Scholarship; daysAgo: number | null; isSaved: boolean; hasApplied: boolean }>;
  savedReminders: Array<{
    scholarship: Scholarship;
    daysLeft: number | null;
    urgency: 'urgent' | 'upcoming' | 'check_portal' | 'closed';
    message: string;
    hasApplied: boolean;
  }>;
}

export const SCHOLARSHIP_TYPES: ScholarshipCategoryTag[] = [
  'National Scholarship Portal (NSP)',
  'Tamil Nadu State Government',
  'Central Government',
  'Private Provider',
  'Merit-Based',
  'Need-Based',
  'College & University',
];

export const INDIAN_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Delhi',
  'Gujarat',
  'Haryana',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'West Bengal',
] as const;

export const TAMIL_NADU_DISTRICTS = [
  'Ariyalur',
  'Chengalpattu',
  'Chennai',
  'Coimbatore',
  'Cuddalore',
  'Dharmapuri',
  'Dindigul',
  'Erode',
  'Kallakurichi',
  'Kanchipuram',
  'Kanyakumari',
  'Karur',
  'Krishnagiri',
  'Madurai',
  'Mayiladuthurai',
  'Nagapattinam',
  'Namakkal',
  'Nilgiris',
  'Perambalur',
  'Pudukkottai',
  'Ramanathapuram',
  'Ranipet',
  'Salem',
  'Sivaganga',
  'Tenkasi',
  'Thanjavur',
  'Theni',
  'Thoothukudi',
  'Tiruchirappalli',
  'Tirunelveli',
  'Tirupathur',
  'Tiruppur',
  'Tiruvallur',
  'Tiruvannamalai',
  'Tiruvarur',
  'Vellore',
  'Viluppuram',
  'Virudhunagar',
] as const;

export const CATEGORIES = ['General', 'BC', 'MBC/DNC', 'OBC', 'SC', 'ST', 'EWS', 'Minority'] as const;

export const EDUCATION_LEVELS: EducationLevel[] = [
  'High School',
  'Diploma',
  'Undergraduate',
  'Postgraduate',
  'Doctoral',
];

export const INSTITUTION_TYPES: InstitutionType[] = [
  'Government',
  'Private',
  'Aided',
  'Autonomous',
];

export const COURSES = [
  'Computer Science & Engineering',
  'Information Technology',
  'Electrical & Electronics',
  'Mechanical Engineering',
  'Civil Engineering',
  'Medicine & Allied Health',
  'Pharmacy',
  'Pure Sciences (B.Sc / M.Sc)',
  'Commerce & Finance',
  'Economics & Public Policy',
  'Arts & Humanities',
  'Law',
  'Education (B.Ed / M.Ed)',
  'Agriculture & Environmental Science',
  'Diploma in Engineering',
] as const;

export function calculateProfileCompletion(profile: StudentProfile | null): {
  percent: number;
  missingFields: string[];
} {
  if (!profile) {
    return {
      percent: 0,
      missingFields: [
        'Phone Number',
        'State',
        'District',
        'College Name',
        'Course',
        'Education Level',
        'Current Year',
        'Academic Percentage',
        'Family Annual Income',
        'Category',
        'Institution Type',
      ],
    };
  }

  const checks: Array<[string, boolean]> = [
    ['Phone Number', Boolean(profile.phone?.trim())],
    ['State', Boolean(profile.state?.trim())],
    ['District', Boolean(profile.district?.trim())],
    ['College Name', Boolean(profile.collegeName?.trim())],
    ['Course', Boolean(profile.course?.trim())],
    ['Education Level', Boolean(profile.educationLevel?.trim())],
    ['Current Year', Boolean(profile.currentYear?.trim())],
    ['Academic Percentage', profile.academicPercentage !== null && profile.academicPercentage >= 0],
    ['Family Annual Income', profile.familyAnnualIncome !== null && profile.familyAnnualIncome >= 0],
    ['Category', Boolean(profile.category?.trim())],
    ['Institution Type', Boolean(profile.institutionType?.trim())],
  ];

  const completed = checks.filter(([, ok]) => ok).length;
  const missingFields = checks.filter(([, ok]) => !ok).map(([label]) => label);
  return {
    percent: Math.round((completed / checks.length) * 100),
    missingFields,
  };
}

export function formatCurrency(amount: number, currency = 'INR'): string {
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `₹${amount.toLocaleString('en-IN')}`;
  }
}

export function formatDate(dateStr: string): string {
  if (!dateStr) return 'Not announced';
  if (dateStr.toLowerCase() === 'not announced') return 'Not announced';
  const parsed = new Date(dateStr.includes('T') ? dateStr : `${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function getDisplayDeadline(scholarship: Pick<Scholarship, 'deadline' | 'closingDateLabel'>): string {
  if (scholarship.deadline && /^\d{4}-\d{2}-\d{2}$/.test(scholarship.deadline)) {
    return formatDate(scholarship.deadline);
  }
  return scholarship.closingDateLabel?.trim() || 'Not announced';
}

export function daysUntilDeadline(dateStr: string): number {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return 9999;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const target = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(target.getTime())) return 9999;
  const diffMs = target.getTime() - now.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

export function isValidHttpUrl(url: string): boolean {
  if (!url) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
