import fs from 'node:fs';
import path from 'node:path';
import type {
  AppNotification,
  ApplicationRecord,
  DocumentRecord,
  EmailNotificationRecord,
  EmailPreferences,
  SavedScholarship,
  Scholarship,
  StudentProfile,
  StudentVaultDocument,
  UserRole,
} from '../src/lib/types.ts';
import { VERIFIED_SCHOLARSHIPS } from './seedData.ts';

export interface StoredUser {
  id: string;
  fullName: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  createdAt: string;
  updatedAt: string;
}

export interface StoredDocument extends DocumentRecord {
  storedName: string;
}

export interface StoredVaultDocument extends StudentVaultDocument {
  storedName: string;
}

export interface PasswordResetRecord {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: string;
  usedAt: string | null;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  createdAt: string;
}

export interface StudentDocumentChecklist {
  userId: string;
  readyKeys: string[];
  updatedAt: string;
}

export interface ComparisonList {
  userId: string;
  scholarshipIds: string[];
  updatedAt: string;
}

export interface ScholoraDatabase {
  users: StoredUser[];
  studentProfiles: StudentProfile[];
  scholarships: Scholarship[];
  applications: ApplicationRecord[];
  documents: StoredDocument[];
  studentDocuments: StoredVaultDocument[];
  savedScholarships: SavedScholarship[];
  notifications: AppNotification[];
  passwordResets: PasswordResetRecord[];
  contactMessages: ContactMessage[];
  documentChecklists: StudentDocumentChecklist[];
  comparisonLists: ComparisonList[];
  emailNotifications: EmailNotificationRecord[];
  emailPreferences: EmailPreferences[];
}

export const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOAD_DIR = path.resolve(DATA_DIR, 'uploads');
const DB_FILE = path.resolve(DATA_DIR, 'scholora-db.json');

function ensureDirectories(): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

function defaultDatabase(): ScholoraDatabase {
  return {
    users: [],
    studentProfiles: [],
    scholarships: structuredClone(VERIFIED_SCHOLARSHIPS),
    applications: [],
    documents: [],
    studentDocuments: [],
    savedScholarships: [],
    notifications: [],
    passwordResets: [],
    contactMessages: [],
    documentChecklists: [],
    comparisonLists: [],
    emailNotifications: [],
    emailPreferences: [],
  };
}

let cachedDb: ScholoraDatabase | null = null;

function mergeVerifiedScholarships(existing: Scholarship[]): {
  scholarships: Scholarship[];
  changed: boolean;
} {
  // Keep any custom/admin-created scholarships, replace legacy sch-sample-* placeholders
  const customOnly = existing.filter((s) => !s.id.startsWith('sch-sample-'));
  const hadLegacy = customOnly.length !== existing.length;
  const existingIds = new Set(customOnly.map((s) => s.id));
  let addedVerified = false;
  const merged: Scholarship[] = [...customOnly];

  for (const v of VERIFIED_SCHOLARSHIPS) {
    if (!existingIds.has(v.id)) {
      merged.push(structuredClone(v));
      addedVerified = true;
    }
  }

  // Ensure every existing record has the extended verified schema fields populated safely
  const normalized: Scholarship[] = merged.map((s) => ({
    ...s,
    targetDistrict: s.targetDistrict ?? 'All Districts',
    scholarshipTypes:
      Array.isArray(s.scholarshipTypes) && s.scholarshipTypes.length > 0
        ? s.scholarshipTypes
        : [
            s.providerType === 'Government'
              ? ('Central Government' as const)
              : ('Private Provider' as const),
          ],
    educationQualification: s.educationQualification ?? s.educationLevel,
    benefitSummary: s.benefitSummary ?? '',
    incomeRequirementNote: s.incomeRequirementNote ?? '',
    eligibilityCriteriaNote: s.eligibilityCriteriaNote ?? '',
    openingDate: s.openingDate ?? 'Not announced',
    closingDateLabel: s.closingDateLabel ?? (s.deadline ? '' : 'Not announced'),
    applicationStatus: s.applicationStatus ?? 'Upcoming',
    sourceName: s.sourceName ?? s.provider,
    sourceUrl: s.sourceUrl ?? s.officialUrl ?? '',
    lastVerifiedDate: s.lastVerifiedDate ?? '2026-12-29',
  }));

  return {
    scholarships: normalized,
    changed: hadLegacy || addedVerified,
  };
}

export function readDb(): ScholoraDatabase {
  ensureDirectories();
  if (cachedDb) {
    return cachedDb;
  }

  if (!fs.existsSync(DB_FILE)) {
    const initial = defaultDatabase();
    writeDb(initial);
    return initial;
  }

  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<ScholoraDatabase>;
    const rawScholarships = Array.isArray(parsed.scholarships) ? parsed.scholarships : [];
    const { scholarships, changed } =
      rawScholarships.length > 0
        ? mergeVerifiedScholarships(rawScholarships)
        : { scholarships: structuredClone(VERIFIED_SCHOLARSHIPS), changed: true };

    cachedDb = {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      studentProfiles: Array.isArray(parsed.studentProfiles) ? parsed.studentProfiles : [],
      scholarships,
      applications: Array.isArray(parsed.applications) ? parsed.applications : [],
      documents: Array.isArray(parsed.documents) ? parsed.documents : [],
      studentDocuments: Array.isArray(parsed.studentDocuments)
        ? parsed.studentDocuments
        : [],
      savedScholarships: Array.isArray(parsed.savedScholarships)
        ? parsed.savedScholarships
        : [],
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
      passwordResets: Array.isArray(parsed.passwordResets) ? parsed.passwordResets : [],
      contactMessages: Array.isArray(parsed.contactMessages) ? parsed.contactMessages : [],
      documentChecklists: Array.isArray(parsed.documentChecklists)
        ? parsed.documentChecklists
        : [],
      comparisonLists: Array.isArray(parsed.comparisonLists) ? parsed.comparisonLists : [],
      emailNotifications: Array.isArray(parsed.emailNotifications)
        ? parsed.emailNotifications
        : [],
      emailPreferences: Array.isArray(parsed.emailPreferences) ? parsed.emailPreferences : [],
    };

    if (changed) {
      writeDb(cachedDb);
    }
    return cachedDb;
  } catch (err) {
    console.error('Failed to read database file, initializing fresh store:', err);
    const initial = defaultDatabase();
    writeDb(initial);
    return initial;
  }
}

export function writeDb(db: ScholoraDatabase): void {
  ensureDirectories();
  cachedDb = db;
  const tmpFile = `${DB_FILE}.tmp.${process.pid}`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpFile, DB_FILE);
}

export function safeUploadPath(storedName: string): string | null {
  ensureDirectories();
  const baseName = path.basename(storedName);
  const resolved = path.resolve(UPLOAD_DIR, baseName);
  if (!resolved.startsWith(UPLOAD_DIR + path.sep)) {
    return null;
  }
  return resolved;
}

export function toSafeUser(user: StoredUser) {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}

export function toPublicDocument(doc: StoredDocument): DocumentRecord {
  return {
    id: doc.id,
    applicationId: doc.applicationId,
    ownerId: doc.ownerId,
    label: doc.label,
    originalName: doc.originalName,
    mimeType: doc.mimeType,
    sizeBytes: doc.sizeBytes,
    uploadedAt: doc.uploadedAt,
  };
}

export function toPublicVaultDocument(doc: StoredVaultDocument): StudentVaultDocument {
  return {
    id: doc.id,
    ownerId: doc.ownerId,
    documentType: doc.documentType,
    canonicalKey: doc.canonicalKey,
    originalName: doc.originalName,
    mimeType: doc.mimeType,
    sizeBytes: doc.sizeBytes,
    uploadStatus: doc.uploadStatus,
    verificationStatus: doc.verificationStatus,
    reviewerNotes: doc.reviewerNotes || '',
    uploadedAt: doc.uploadedAt,
    updatedAt: doc.updatedAt,
  };
}
