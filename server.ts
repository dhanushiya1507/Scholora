import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { z } from 'zod';
import {
  type AuthedRequest,
  hashPassword,
  hashResetToken,
  requireAuth,
  requireRole,
  safeEqualString,
  signAuthToken,
  verifyPassword,
} from './server/auth.ts';
import {
  UPLOAD_DIR,
  readDb,
  safeUploadPath,
  toPublicDocument,
  toSafeUser,
  writeDb,
} from './server/store.ts';
import { evaluateEligibility } from './src/lib/eligibility.ts';
import {
  type ApplicationStatus,
  daysUntilDeadline,
  isValidHttpUrl,
} from './src/lib/types.ts';

const PORT = Number(process.env.PORT) || 3000;
const app = express();
app.disable('x-powered-by');

// Basic security headers (no X-Frame-Options so preview iframe works smoothly)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use(express.json({ limit: '2mb' }));

// Allowed document types for student uploads
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.png', '.jpg', '.jpeg', '.webp', '.doc', '.docx']);

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      fs.mkdirSync(UPLOAD_DIR, { recursive: true });
      cb(null, UPLOAD_DIR);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const safeExt = ALLOWED_EXTENSIONS.has(ext) ? ext : '.bin';
      cb(null, `${crypto.randomUUID()}${safeExt}`);
    },
  }),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB
    files: 5,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_MIME_TYPES.has(file.mimetype) || !ALLOWED_EXTENSIONS.has(ext)) {
      cb(new Error('Only PDF, PNG, JPG, WEBP, DOC, and DOCX files are allowed.'));
      return;
    }
    cb(null, true);
  },
});

function createNotification(
  userId: string,
  type: 'application_status' | 'deadline_reminder' | 'new_scholarship' | 'system',
  title: string,
  message: string,
  relatedId: string | null = null
) {
  const db = readDb();
  const note = {
    id: crypto.randomUUID(),
    userId,
    type,
    title,
    message,
    relatedId,
    isRead: false,
    createdAt: new Date().toISOString(),
  };
  db.notifications.unshift(note);
  return note;
}

function syncDeadlineRemindersForUser(userId: string) {
  const db = readDb();
  const userSavedIds = new Set(
    db.savedScholarships.filter((s) => s.userId === userId).map((s) => s.scholarshipId)
  );
  const appliedIds = new Set(
    db.applications.filter((a) => a.studentId === userId).map((a) => a.scholarshipId)
  );
  let changed = false;

  for (const sch of db.scholarships) {
    if (!sch.deadline || !/^\d{4}-\d{2}-\d{2}$/.test(sch.deadline)) continue;
    const days = daysUntilDeadline(sch.deadline);
    if (days >= 0 && days <= 14 && (userSavedIds.has(sch.id) || !appliedIds.has(sch.id))) {
      // Only remind about saved unapplied scholarships or featured urgent scholarships
      if (!userSavedIds.has(sch.id) && !sch.isFeatured) continue;
      if (appliedIds.has(sch.id)) continue;

      const reminderKey = `deadline:${sch.id}:${sch.deadline}`;
      const exists = db.notifications.some(
        (n) =>
          n.userId === userId &&
          n.type === 'deadline_reminder' &&
          n.relatedId === reminderKey
      );
      if (!exists) {
        db.notifications.unshift({
          id: crypto.randomUUID(),
          userId,
          type: 'deadline_reminder',
          title: `Deadline in ${days === 0 ? 'today' : `${days} day${days === 1 ? '' : 's'}`}`,
          message: `${sch.title} closes on ${sch.deadline}. Complete your application before the deadline.`,
          relatedId: reminderKey,
          isRead: false,
          createdAt: new Date().toISOString(),
        });
        changed = true;
      }
    }
  }

  if (changed) {
    writeDb(db);
  }
}

// Validation schemas
const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(120),
  email: z.string().trim().email('Enter a valid email address.').max(190),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128)
    .regex(/[A-Za-z]/, 'Password must include at least one letter.')
    .regex(/\d/, 'Password must include at least one number.'),
});

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.').max(190),
  password: z.string().min(1, 'Password is required.').max(128),
  role: z.enum(['student', 'admin']).optional(),
});

const profileSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(24),
  state: z.string().trim().max(80),
  district: z.string().trim().max(80),
  collegeName: z.string().trim().max(160),
  course: z.string().trim().max(120),
  educationLevel: z.enum([
    '',
    'High School',
    'Diploma',
    'Undergraduate',
    'Postgraduate',
    'Doctoral',
  ]),
  currentYear: z.string().trim().max(40),
  academicPercentage: z
    .union([z.number().min(0).max(100), z.null()])
    .optional()
    .transform((v) => (v === undefined ? null : v)),
  familyAnnualIncome: z
    .union([z.number().min(0).max(100000000), z.null()])
    .optional()
    .transform((v) => (v === undefined ? null : v)),
  category: z.string().trim().max(40),
  institutionType: z.enum(['', 'Government', 'Private', 'Aided', 'Autonomous']),
});

const scholarshipSchema = z.object({
  title: z.string().trim().min(3, 'Title is required.').max(200),
  provider: z.string().trim().min(2, 'Provider is required.').max(200),
  providerType: z.enum(['Government', 'Private']),
  scope: z.enum(['State', 'National']),
  targetState: z.string().trim().max(200).default(''),
  targetDistrict: z.string().trim().max(120).default('All Districts'),
  scholarshipTypes: z
    .array(
      z.enum([
        'National Scholarship Portal (NSP)',
        'Tamil Nadu State Government',
        'Central Government',
        'Private Provider',
        'Merit-Based',
        'Need-Based',
        'College & University',
      ])
    )
    .default(['Private Provider']),
  educationLevel: z.enum([
    'Any',
    'High School',
    'Diploma',
    'Undergraduate',
    'Postgraduate',
    'Doctoral',
  ]),
  educationQualification: z.string().trim().max(600).default(''),
  eligibleCourses: z.array(z.string().trim().min(1).max(120)).min(1),
  eligibleCategories: z.array(z.string().trim().min(1).max(40)).min(1),
  institutionTypes: z.array(z.string().trim().min(1).max(40)).min(1),
  amount: z.number().min(0).max(100000000),
  benefitSummary: z.string().trim().max(500).default(''),
  currency: z.string().trim().min(3).max(8).default('INR'),
  minPercentage: z.number().min(0).max(100).default(0),
  maxAnnualIncome: z.union([z.number().positive().max(100000000), z.null()]).default(null),
  incomeRequirementNote: z.string().trim().max(400).default(''),
  eligibilityCriteriaNote: z.string().trim().max(600).default(''),
  openingDate: z.string().trim().max(60).default('Not announced'),
  deadline: z
    .string()
    .trim()
    .refine((v) => v === '' || /^\d{4}-\d{2}-\d{2}$/.test(v), 'Use YYYY-MM-DD or leave empty.')
    .default(''),
  closingDateLabel: z.string().trim().max(60).default('Not announced'),
  applicationStatus: z.enum(['Open', 'Upcoming', 'Closed']).default('Upcoming'),
  description: z.string().trim().min(10, 'Description must be at least 10 characters.').max(2500),
  requiredDocuments: z.array(z.string().trim().min(1).max(160)).min(1),
  officialUrl: z
    .string()
    .trim()
    .max(255)
    .default('')
    .refine((v) => isValidHttpUrl(v), 'Official URL must start with http:// or https://.'),
  sourceName: z.string().trim().max(200).default(''),
  sourceUrl: z
    .string()
    .trim()
    .max(255)
    .default('')
    .refine((v) => isValidHttpUrl(v), 'Source URL must start with http:// or https://.'),
  lastVerifiedDate: z.string().trim().max(20).default('2026-12-29'),
  isFeatured: z.boolean().default(false),
  isSample: z.boolean().default(false),
});

// ======================== AUTH & BOOTSTRAP ========================

app.get('/api/auth/admin-status', (_req, res) => {
  const db = readDb();
  const hasAdmin = db.users.some((u) => u.role === 'admin');
  const passcodeConfigured = Boolean(process.env.ADMIN_PASSCODE?.trim());
  res.json({
    adminExists: hasAdmin,
    requiresPasscode: passcodeConfigured,
  });
});

app.post('/api/auth/setup-admin', (req, res) => {
  const parsed = registerSchema
    .extend({
      passcode: z.string().optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid input.' });
    return;
  }

  const envPasscode = process.env.ADMIN_PASSCODE?.trim();
  const db = readDb();
  const adminExists = db.users.some((u) => u.role === 'admin');

  if (envPasscode) {
    if (!parsed.data.passcode || !safeEqualString(parsed.data.passcode, envPasscode)) {
      res.status(403).json({ error: 'Invalid admin setup passcode.' });
      return;
    }
  } else if (adminExists) {
    res.status(409).json({
      error: 'An administrator account has already been configured. Please sign in instead.',
    });
    return;
  }

  const email = parsed.data.email.toLowerCase();
  if (db.users.some((u) => u.email === email)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const now = new Date().toISOString();
  const user = {
    id: crypto.randomUUID(),
    fullName: parsed.data.fullName,
    email,
    passwordHash: hashPassword(parsed.data.password),
    role: 'admin' as const,
    createdAt: now,
    updatedAt: now,
  };
  db.users.push(user);
  writeDb(db);

  const token = signAuthToken(user.id, user.role);
  res.status(201).json({ token, user: toSafeUser(user), profile: null });
});

app.post('/api/auth/register', (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid input.' });
    return;
  }

  const db = readDb();
  const email = parsed.data.email.toLowerCase();
  if (db.users.some((u) => u.email === email)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const now = new Date().toISOString();
  const userId = crypto.randomUUID();
  const user = {
    id: userId,
    fullName: parsed.data.fullName,
    email,
    passwordHash: hashPassword(parsed.data.password),
    role: 'student' as const,
    createdAt: now,
    updatedAt: now,
  };
  const profile = {
    userId,
    phone: '',
    state: '',
    district: '',
    collegeName: '',
    course: '',
    educationLevel: '' as const,
    currentYear: '',
    academicPercentage: null,
    familyAnnualIncome: null,
    category: '',
    institutionType: '' as const,
    updatedAt: now,
  };

  db.users.push(user);
  db.studentProfiles.push(profile);
  db.notifications.unshift({
    id: crypto.randomUUID(),
    userId,
    type: 'system',
    title: 'Welcome to Scholora',
    message:
      'Complete your academic and financial profile to unlock personalized rule-based eligibility matching.',
    relatedId: null,
    isRead: false,
    createdAt: now,
  });
  writeDb(db);

  syncDeadlineRemindersForUser(userId);
  const token = signAuthToken(user.id, user.role);
  res.status(201).json({ token, user: toSafeUser(user), profile });
});

app.post('/api/auth/login', (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid credentials.' });
    return;
  }

  const db = readDb();
  const email = parsed.data.email.toLowerCase();
  const user = db.users.find((u) => u.email === email);

  if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
    res.status(401).json({ error: 'Incorrect email address or password.' });
    return;
  }

  if (parsed.data.role && user.role !== parsed.data.role) {
    res.status(403).json({
      error: `This account is registered as a ${user.role}. Please switch to the ${user.role} sign-in tab.`,
    });
    return;
  }

  if (user.role === 'student') {
    syncDeadlineRemindersForUser(user.id);
  }

  const profile =
    user.role === 'student'
      ? db.studentProfiles.find((p) => p.userId === user.id) ?? null
      : null;

  const token = signAuthToken(user.id, user.role);
  res.json({ token, user: toSafeUser(user), profile });
});

app.post('/api/auth/forgot-password', (req, res) => {
  const parsed = z.object({ email: z.string().trim().email() }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  const db = readDb();
  const user = db.users.find((u) => u.email === parsed.data.email.toLowerCase());
  if (!user) {
    // Return uniform success message to avoid account enumeration
    res.json({
      message:
        'If an account matches that email address, a password reset code has been generated.',
      previewResetCode: null,
    });
    return;
  }

  const rawCode = String(crypto.randomInt(100000, 999999));
  db.passwordResets.push({
    id: crypto.randomUUID(),
    userId: user.id,
    tokenHash: hashResetToken(rawCode),
    expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
    usedAt: null,
  });
  writeDb(db);

  res.json({
    message:
      'Reset code generated (valid for 15 minutes). Because no email server is configured in preview, your demo code is shown below.',
    previewResetCode: rawCode,
  });
});

app.post('/api/auth/reset-password', (req, res) => {
  const parsed = z
    .object({
      email: z.string().trim().email(),
      code: z.string().trim().length(6, 'Enter the 6-digit reset code.'),
      newPassword: z
        .string()
        .min(8, 'New password must be at least 8 characters.')
        .max(128)
        .regex(/[A-Za-z]/, 'Password must include a letter.')
        .regex(/\d/, 'Password must include a number.'),
    })
    .safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid input.' });
    return;
  }

  const db = readDb();
  const user = db.users.find((u) => u.email === parsed.data.email.toLowerCase());
  if (!user) {
    res.status(400).json({ error: 'Invalid email or reset code.' });
    return;
  }

  const tokenHash = hashResetToken(parsed.data.code);
  const record = [...db.passwordResets]
    .reverse()
    .find(
      (r) =>
        r.userId === user.id &&
        !r.usedAt &&
        new Date(r.expiresAt).getTime() > Date.now() &&
        safeEqualString(r.tokenHash, tokenHash)
    );

  if (!record) {
    res.status(400).json({ error: 'Reset code is invalid or expired.' });
    return;
  }

  record.usedAt = new Date().toISOString();
  user.passwordHash = hashPassword(parsed.data.newPassword);
  user.updatedAt = new Date().toISOString();
  writeDb(db);

  res.json({ message: 'Your password has been updated. You can now sign in.' });
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
  const db = readDb();
  const user = req.authUser!;
  if (user.role === 'student') {
    syncDeadlineRemindersForUser(user.id);
  }
  const profile =
    user.role === 'student'
      ? db.studentProfiles.find((p) => p.userId === user.id) ?? null
      : null;
  res.json({ user: toSafeUser(user), profile });
});

// ======================== PUBLIC CONTACT ========================

app.post('/api/contact', (req, res) => {
  const parsed = z
    .object({
      name: z.string().trim().min(2, 'Name is required.').max(100),
      email: z.string().trim().email('Enter a valid email address.').max(190),
      subject: z.string().trim().min(3, 'Subject is required.').max(150),
      message: z.string().trim().min(10, 'Message must be at least 10 characters.').max(2000),
    })
    .safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid form input.' });
    return;
  }

  const db = readDb();
  db.contactMessages.unshift({
    id: crypto.randomUUID(),
    ...parsed.data,
    createdAt: new Date().toISOString(),
  });
  for (const admin of db.users.filter((u) => u.role === 'admin')) {
    db.notifications.unshift({
      id: crypto.randomUUID(),
      userId: admin.id,
      type: 'system',
      title: `New inquiry: ${parsed.data.subject}`,
      message: `From ${parsed.data.name} (${parsed.data.email})`,
      relatedId: null,
      isRead: false,
      createdAt: new Date().toISOString(),
    });
  }
  writeDb(db);
  res.status(201).json({ message: 'Thank you for reaching out. Our team has received your message.' });
});

// ======================== STUDENT PROFILE ========================

app.get('/api/profile', requireRole('student'), (req: AuthedRequest, res) => {
  const db = readDb();
  const profile = db.studentProfiles.find((p) => p.userId === req.authUser!.id) ?? {
    userId: req.authUser!.id,
    phone: '',
    state: '',
    district: '',
    collegeName: '',
    course: '',
    educationLevel: '' as const,
    currentYear: '',
    academicPercentage: null,
    familyAnnualIncome: null,
    category: '',
    institutionType: '' as const,
    updatedAt: new Date().toISOString(),
  };
  res.json({ user: toSafeUser(req.authUser!), profile });
});

app.put('/api/profile', requireRole('student'), (req: AuthedRequest, res) => {
  const parsed = profileSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile data.' });
    return;
  }

  const db = readDb();
  const user = db.users.find((u) => u.id === req.authUser!.id);
  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  const { fullName, ...profileFields } = parsed.data;
  const now = new Date().toISOString();
  if (fullName) {
    user.fullName = fullName;
    user.updatedAt = now;
  }

  const existingIdx = db.studentProfiles.findIndex((p) => p.userId === user.id);
  const updatedProfile = {
    userId: user.id,
    ...profileFields,
    updatedAt: now,
  };
  if (existingIdx >= 0) {
    db.studentProfiles[existingIdx] = updatedProfile;
  } else {
    db.studentProfiles.push(updatedProfile);
  }
  writeDb(db);

  res.json({ user: toSafeUser(user), profile: updatedProfile });
});

// ======================== SCHOLARSHIPS (PUBLIC + FILTERED) ========================

app.get('/api/scholarships', (req, res) => {
  const db = readDb();
  let items = [...db.scholarships];

  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
  const providerType =
    typeof req.query.providerType === 'string' ? req.query.providerType.trim() : '';
  const scope = typeof req.query.scope === 'string' ? req.query.scope.trim() : '';
  const state = typeof req.query.state === 'string' ? req.query.state.trim() : '';
  const district = typeof req.query.district === 'string' ? req.query.district.trim() : '';
  const scholarshipType =
    typeof req.query.scholarshipType === 'string' ? req.query.scholarshipType.trim() : '';
  const applicationStatus =
    typeof req.query.applicationStatus === 'string' ? req.query.applicationStatus.trim() : '';
  const course = typeof req.query.course === 'string' ? req.query.course.trim() : '';
  const educationLevel =
    typeof req.query.educationLevel === 'string' ? req.query.educationLevel.trim() : '';
  const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
  const maxIncomeParam =
    typeof req.query.maxIncome === 'string' && req.query.maxIncome !== ''
      ? Number(req.query.maxIncome)
      : null;
  const percentageParam =
    typeof req.query.percentage === 'string' && req.query.percentage !== ''
      ? Number(req.query.percentage)
      : null;
  const deadlineBefore =
    typeof req.query.deadlineBefore === 'string' ? req.query.deadlineBefore.trim() : '';
  const featuredOnly = req.query.featured === 'true';

  if (featuredOnly) {
    items = items.filter((s) => s.isFeatured);
  }
  if (q) {
    items = items.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.provider.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.eligibleCourses.some((c) => c.toLowerCase().includes(q)) ||
        s.targetState.toLowerCase().includes(q) ||
        (s.scholarshipTypes || []).some((t) => t.toLowerCase().includes(q)) ||
        (s.sourceName || '').toLowerCase().includes(q)
    );
  }
  if (providerType && providerType !== 'All') {
    items = items.filter((s) => s.providerType === providerType);
  }
  if (scope && scope !== 'All') {
    items = items.filter((s) => s.scope === scope);
  }
  if (state && state !== 'All') {
    const stateLower = state.toLowerCase();
    items = items.filter(
      (s) =>
        s.scope === 'National' ||
        s.targetState
          .split(',')
          .map((t) => t.trim().toLowerCase())
          .includes(stateLower)
    );
  }
  if (district && district !== 'All') {
    const distLower = district.toLowerCase();
    items = items.filter((s) => {
      const td = (s.targetDistrict || '').toLowerCase();
      return (
        !td ||
        td.includes('all') ||
        td.includes(distLower) ||
        (s.targetState.toLowerCase().includes('tamil nadu') && td.includes('tn'))
      );
    });
  }
  if (scholarshipType && scholarshipType !== 'All') {
    items = items.filter((s) => (s.scholarshipTypes || []).includes(scholarshipType as never));
  }
  if (applicationStatus && applicationStatus !== 'All') {
    items = items.filter((s) => s.applicationStatus === applicationStatus);
  }
  if (educationLevel && educationLevel !== 'All') {
    items = items.filter(
      (s) => s.educationLevel === 'Any' || s.educationLevel === educationLevel
    );
  }
  if (course && course !== 'All') {
    const courseLower = course.toLowerCase();
    items = items.filter((s) =>
      s.eligibleCourses.some(
        (c) =>
          c.toLowerCase() === 'all courses' ||
          c.toLowerCase() === 'any' ||
          c.toLowerCase().includes(courseLower) ||
          courseLower.includes(c.toLowerCase())
      )
    );
  }
  if (category && category !== 'All') {
    items = items.filter((s) =>
      s.eligibleCategories.some(
        (c) => c.toLowerCase() === 'all' || c.toLowerCase() === category.toLowerCase()
      )
    );
  }
  if (maxIncomeParam !== null && Number.isFinite(maxIncomeParam) && maxIncomeParam >= 0) {
    items = items.filter(
      (s) => s.maxAnnualIncome === null || s.maxAnnualIncome >= maxIncomeParam
    );
  }
  if (percentageParam !== null && Number.isFinite(percentageParam) && percentageParam >= 0) {
    items = items.filter((s) => s.minPercentage <= percentageParam);
  }
  if (deadlineBefore && /^\d{4}-\d{2}-\d{2}$/.test(deadlineBefore)) {
    items = items.filter((s) => Boolean(s.deadline) && s.deadline <= deadlineBefore);
  }

  // Sort verified Open first, then announced deadlines, then Upcoming
  items.sort((a, b) => {
    const statusOrder = { Open: 0, Upcoming: 1, Closed: 2 };
    const sDiff = (statusOrder[a.applicationStatus] ?? 1) - (statusOrder[b.applicationStatus] ?? 1);
    if (sDiff !== 0) return sDiff;
    if (a.deadline && b.deadline) return a.deadline.localeCompare(b.deadline);
    if (a.deadline) return -1;
    if (b.deadline) return 1;
    return a.title.localeCompare(b.title);
  });
  res.json({ scholarships: items });
});

app.get('/api/scholarships/:id', (req, res) => {
  const db = readDb();
  const scholarship = db.scholarships.find((s) => s.id === req.params.id);
  if (!scholarship) {
    res.status(404).json({ error: 'Scholarship not found.' });
    return;
  }
  res.json({ scholarship });
});

// ======================== SMART ELIGIBILITY MATCHING ========================

app.get('/api/student/matches', requireRole('student'), (req: AuthedRequest, res) => {
  const db = readDb();
  const profile = db.studentProfiles.find((p) => p.userId === req.authUser!.id) ?? null;
  const matches = db.scholarships
    .map((scholarship) => ({
      scholarship,
      eligibility: evaluateEligibility(profile, scholarship),
    }))
    .sort((a, b) => b.eligibility.sortWeight - a.eligibility.sortWeight);
  res.json({ matches });
});

// ======================== SAVED SCHOLARSHIPS ========================

app.get('/api/saved', requireRole('student'), (req: AuthedRequest, res) => {
  const db = readDb();
  const ids = db.savedScholarships
    .filter((s) => s.userId === req.authUser!.id)
    .map((s) => s.scholarshipId);
  const scholarships = db.scholarships.filter((s) => ids.includes(s.id));
  res.json({ savedIds: ids, scholarships });
});

app.post('/api/saved/:scholarshipId', requireRole('student'), (req: AuthedRequest, res) => {
  const db = readDb();
  const { scholarshipId } = req.params;
  if (!db.scholarships.some((s) => s.id === scholarshipId)) {
    res.status(404).json({ error: 'Scholarship not found.' });
    return;
  }

  const exists = db.savedScholarships.some(
    (s) => s.userId === req.authUser!.id && s.scholarshipId === scholarshipId
  );
  if (!exists) {
    db.savedScholarships.push({
      userId: req.authUser!.id,
      scholarshipId,
      savedAt: new Date().toISOString(),
    });
    writeDb(db);
    syncDeadlineRemindersForUser(req.authUser!.id);
  }
  res.status(201).json({ saved: true, scholarshipId });
});

app.delete('/api/saved/:scholarshipId', requireRole('student'), (req: AuthedRequest, res) => {
  const db = readDb();
  const { scholarshipId } = req.params;
  db.savedScholarships = db.savedScholarships.filter(
    (s) => !(s.userId === req.authUser!.id && s.scholarshipId === scholarshipId)
  );
  writeDb(db);
  res.json({ saved: false, scholarshipId });
});

// ======================== APPLICATIONS & PROTECTED DOCUMENT UPLOADS ========================

app.get('/api/applications', requireRole('student'), (req: AuthedRequest, res) => {
  const db = readDb();
  const apps = db.applications
    .filter((a) => a.studentId === req.authUser!.id)
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))
    .map((a) => ({
      ...a,
      scholarship: db.scholarships.find((s) => s.id === a.scholarshipId),
      documents: db.documents
        .filter((d) => d.applicationId === a.id && d.ownerId === req.authUser!.id)
        .map(toPublicDocument),
    }));
  res.json({ applications: apps });
});

app.post(
  '/api/applications',
  requireRole('student'),
  (req: Request, res: Response, next: NextFunction) => {
    upload.array('documents', 5)(req, res, (err: unknown) => {
      if (err) {
        const message =
          err instanceof Error ? err.message : 'File upload failed. Check size and format.';
        res.status(400).json({ error: message });
        return;
      }
      next();
    });
  },
  (req: AuthedRequest, res: Response) => {
    const db = readDb();
    const files = (req.files as Express.Multer.File[]) || [];

    const cleanupUploadedFiles = () => {
      for (const f of files) {
        const safePath = safeUploadPath(f.filename);
        if (safePath && fs.existsSync(safePath)) {
          fs.unlinkSync(safePath);
        }
      }
    };

    const parsed = z
      .object({
        scholarshipId: z.string().trim().min(1),
        statementOfPurpose: z
          .string()
          .trim()
          .min(20, 'Statement of purpose must be at least 20 characters.')
          .max(2500),
        academicPercentage: z.coerce.number().min(0).max(100),
        familyAnnualIncome: z.coerce.number().min(0).max(100000000),
      })
      .safeParse(req.body);

    if (!parsed.success) {
      cleanupUploadedFiles();
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid application.' });
      return;
    }

    const scholarship = db.scholarships.find((s) => s.id === parsed.data.scholarshipId);
    if (!scholarship) {
      cleanupUploadedFiles();
      res.status(404).json({ error: 'Selected scholarship does not exist.' });
      return;
    }

    if (scholarship.deadline && daysUntilDeadline(scholarship.deadline) < 0) {
      cleanupUploadedFiles();
      res.status(400).json({ error: 'The application deadline for this scholarship has passed.' });
      return;
    }

    const duplicate = db.applications.some(
      (a) => a.studentId === req.authUser!.id && a.scholarshipId === scholarship.id
    );
    if (duplicate) {
      cleanupUploadedFiles();
      res.status(409).json({ error: 'You have already submitted an application for this scholarship.' });
      return;
    }

    let documentLabels: string[] = [];
    if (typeof req.body.documentLabels === 'string') {
      try {
        const maybeArr = JSON.parse(req.body.documentLabels);
        if (Array.isArray(maybeArr)) {
          documentLabels = maybeArr.map((item) => String(item).slice(0, 100));
        }
      } catch {
        documentLabels = [];
      }
    }

    const now = new Date().toISOString();
    const applicationId = crypto.randomUUID();
    const application = {
      id: applicationId,
      scholarshipId: scholarship.id,
      studentId: req.authUser!.id,
      status: 'Submitted' as ApplicationStatus,
      statementOfPurpose: parsed.data.statementOfPurpose,
      academicPercentageSnapshot: parsed.data.academicPercentage,
      familyIncomeSnapshot: parsed.data.familyAnnualIncome,
      reviewerNotes: '',
      submittedAt: now,
      updatedAt: now,
    };

    const storedDocs = files.map((file, idx) => ({
      id: crypto.randomUUID(),
      applicationId,
      ownerId: req.authUser!.id,
      label: documentLabels[idx]?.trim() || 'Supporting Document',
      originalName: path.basename(file.originalname).slice(0, 200),
      storedName: path.basename(file.filename),
      mimeType: file.mimetype,
      sizeBytes: file.size,
      uploadedAt: now,
    }));

    db.applications.unshift(application);
    db.documents.push(...storedDocs);

    db.notifications.unshift({
      id: crypto.randomUUID(),
      userId: req.authUser!.id,
      type: 'application_status',
      title: 'Application submitted',
      message: `Your application for ${scholarship.title} has been submitted with ${storedDocs.length} attached document(s).`,
      relatedId: applicationId,
      isRead: false,
      createdAt: now,
    });

    for (const admin of db.users.filter((u) => u.role === 'admin')) {
      db.notifications.unshift({
        id: crypto.randomUUID(),
        userId: admin.id,
        type: 'application_status',
        title: 'New application received',
        message: `${req.authUser!.fullName} applied for ${scholarship.title}.`,
        relatedId: applicationId,
        isRead: false,
        createdAt: now,
      });
    }

    writeDb(db);

    res.status(201).json({
      application: {
        ...application,
        scholarship,
        documents: storedDocs.map(toPublicDocument),
      },
    });
  }
);

// Protected document download — strictly checks ownership or admin role + path confinement
app.get('/api/documents/:id/download', requireAuth, (req: AuthedRequest, res) => {
  const db = readDb();
  const doc = db.documents.find((d) => d.id === req.params.id);
  if (!doc) {
    res.status(404).json({ error: 'Document not found.' });
    return;
  }

  const user = req.authUser!;
  if (user.role !== 'admin' && doc.ownerId !== user.id) {
    res.status(403).json({ error: 'You do not have permission to access this document.' });
    return;
  }

  const filePath = safeUploadPath(doc.storedName);
  if (!filePath || !fs.existsSync(filePath)) {
    res.status(404).json({ error: 'Document file is unavailable.' });
    return;
  }

  const safeDownloadName = doc.originalName.replace(/["\r\n]/g, '_');
  res.setHeader('Content-Type', doc.mimeType || 'application/octet-stream');
  res.setHeader('Content-Disposition', `attachment; filename="${safeDownloadName}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.sendFile(filePath);
});

// ======================== NOTIFICATIONS ========================

app.get('/api/notifications', requireAuth, (req: AuthedRequest, res) => {
  const db = readDb();
  if (req.authUser!.role === 'student') {
    syncDeadlineRemindersForUser(req.authUser!.id);
  }
  const items = db.notifications
    .filter((n) => n.userId === req.authUser!.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json({ notifications: items });
});

app.patch('/api/notifications/:id/read', requireAuth, (req: AuthedRequest, res) => {
  const db = readDb();
  const note = db.notifications.find(
    (n) => n.id === req.params.id && n.userId === req.authUser!.id
  );
  if (!note) {
    res.status(404).json({ error: 'Notification not found.' });
    return;
  }
  note.isRead = true;
  writeDb(db);
  res.json({ notification: note });
});

app.post('/api/notifications/read-all', requireAuth, (req: AuthedRequest, res) => {
  const db = readDb();
  for (const n of db.notifications) {
    if (n.userId === req.authUser!.id) {
      n.isRead = true;
    }
  }
  writeDb(db);
  res.json({ success: true });
});

// ======================== ADMIN ENDPOINTS (RBAC) ========================

app.get('/api/admin/overview', requireRole('admin'), (_req, res) => {
  const db = readDb();
  const students = db.users.filter((u) => u.role === 'student');
  const statusCounts = {
    Submitted: 0,
    'Under Review': 0,
    Approved: 0,
    Rejected: 0,
  };
  for (const a of db.applications) {
    if (a.status in statusCounts) {
      statusCounts[a.status] += 1;
    }
  }
  res.json({
    totalScholarships: db.scholarships.length,
    totalStudents: students.length,
    totalApplications: db.applications.length,
    statusCounts,
    recentMessages: db.contactMessages.slice(0, 10),
  });
});

app.get('/api/admin/students', requireRole('admin'), (_req, res) => {
  const db = readDb();
  const students = db.users
    .filter((u) => u.role === 'student')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((u) => ({
      ...toSafeUser(u),
      profile: db.studentProfiles.find((p) => p.userId === u.id) ?? null,
      applicationCount: db.applications.filter((a) => a.studentId === u.id).length,
    }));
  res.json({ students });
});

app.get('/api/admin/applications', requireRole('admin'), (_req, res) => {
  const db = readDb();
  const applications = db.applications
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))
    .map((a) => {
      const student = db.users.find((u) => u.id === a.studentId);
      const profile = db.studentProfiles.find((p) => p.userId === a.studentId);
      const scholarship = db.scholarships.find((s) => s.id === a.scholarshipId);
      const documents = db.documents
        .filter((d) => d.applicationId === a.id)
        .map(toPublicDocument);
      return {
        ...a,
        student: student ? toSafeUser(student) : undefined,
        studentProfile: profile,
        scholarship,
        documents,
      };
    });
  res.json({ applications });
});

app.patch('/api/admin/applications/:id/status', requireRole('admin'), (req, res) => {
  const parsed = z
    .object({
      status: z.enum(['Submitted', 'Under Review', 'Approved', 'Rejected']),
      reviewerNotes: z.string().trim().max(1000).default(''),
    })
    .safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid status update.' });
    return;
  }

  const db = readDb();
  const application = db.applications.find((a) => a.id === req.params.id);
  if (!application) {
    res.status(404).json({ error: 'Application not found.' });
    return;
  }

  application.status = parsed.data.status;
  application.reviewerNotes = parsed.data.reviewerNotes;
  application.updatedAt = new Date().toISOString();

  const sch = db.scholarships.find((s) => s.id === application.scholarshipId);
  db.notifications.unshift({
    id: crypto.randomUUID(),
    userId: application.studentId,
    type: 'application_status',
    title: `Application ${parsed.data.status}`,
    message: `Your application for ${sch?.title || 'a scholarship'} is now marked as ${parsed.data.status}.${
      parsed.data.reviewerNotes ? ` Reviewer note: ${parsed.data.reviewerNotes}` : ''
    }`,
    relatedId: application.id,
    isRead: false,
    createdAt: new Date().toISOString(),
  });
  writeDb(db);

  res.json({ application });
});

app.post('/api/admin/scholarships', requireRole('admin'), (req: AuthedRequest, res) => {
  const parsed = scholarshipSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid scholarship data.' });
    return;
  }

  const db = readDb();
  const now = new Date().toISOString();
  const scholarship = {
    id: `sch-${crypto.randomUUID().slice(0, 8)}`,
    ...parsed.data,
    createdBy: req.authUser!.id,
    createdAt: now,
    updatedAt: now,
  };
  db.scholarships.unshift(scholarship);

  // Notify all students about the newly added scholarship
  for (const student of db.users.filter((u) => u.role === 'student')) {
    db.notifications.unshift({
      id: crypto.randomUUID(),
      userId: student.id,
      type: 'new_scholarship',
      title: 'New scholarship added',
      message: `${scholarship.title} by ${scholarship.provider} is now open until ${scholarship.deadline}.`,
      relatedId: scholarship.id,
      isRead: false,
      createdAt: now,
    });
  }

  writeDb(db);
  res.status(201).json({ scholarship });
});

app.put('/api/admin/scholarships/:id', requireRole('admin'), (req, res) => {
  const parsed = scholarshipSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid scholarship data.' });
    return;
  }

  const db = readDb();
  const idx = db.scholarships.findIndex((s) => s.id === req.params.id);
  if (idx < 0) {
    res.status(404).json({ error: 'Scholarship not found.' });
    return;
  }

  const existing = db.scholarships[idx];
  const updated = {
    ...existing,
    ...parsed.data,
    updatedAt: new Date().toISOString(),
  };
  db.scholarships[idx] = updated;
  writeDb(db);
  res.json({ scholarship: updated });
});

app.delete('/api/admin/scholarships/:id', requireRole('admin'), (req, res) => {
  const db = readDb();
  const idx = db.scholarships.findIndex((s) => s.id === req.params.id);
  if (idx < 0) {
    res.status(404).json({ error: 'Scholarship not found.' });
    return;
  }
  const removedId = db.scholarships[idx].id;
  db.scholarships.splice(idx, 1);
  db.savedScholarships = db.savedScholarships.filter((s) => s.scholarshipId !== removedId);
  writeDb(db);
  res.json({ deleted: true, id: removedId });
});

// ======================== ERROR HANDLING ========================

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error('Server error:', err);
  res.status(500).json({ error: 'An unexpected server error occurred.' });
});

// ======================== VITE MIDDLEWARE / STATIC SERVING ========================

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Scholora server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Scholora server:', err);
  process.exit(1);
});
