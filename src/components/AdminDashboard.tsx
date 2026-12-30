import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Download,
  Eye,
  FileText,
  GraduationCap,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { api } from '../lib/api.ts';
import type {
  AppNotification,
  ApplicationRecord,
  ApplicationStatus,
  DocumentVerificationStatus,
  EducationLevel,
  EmailNotificationRecord,
  ProviderType,
  SafeUser,
  Scholarship,
  ScholarshipCategoryTag,
  ScholarshipPortalStatus,
  ScholarshipScope,
  StudentProfile,
  StudentVaultDocument,
} from '../lib/types.ts';
import {
  CATEGORIES,
  COURSES,
  EDUCATION_LEVELS,
  INDIAN_STATES,
  INSTITUTION_TYPES,
  SCHOLARSHIP_TYPES,
  calculateProfileCompletion,
  formatCurrency,
  formatDate,
  getDisplayDeadline,
} from '../lib/types.ts';
import { BrandMark } from './BrandMark.tsx';
import { EmailDeliveryHistory } from './EmailNotificationsPanel.tsx';
import { ApplicationStatusText } from './StatusText.tsx';
import { Button } from './ui/button.tsx';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from './ui/dialog.tsx';
import { Skeleton } from './ui/skeleton.tsx';

type AdminSection = 'overview' | 'scholarships' | 'applications' | 'students' | 'notifications';

interface AdminDashboardProps {
  user: SafeUser;
  notifications: AppNotification[];
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onGoHome: () => void;
  onLogout: () => void;
}

const EMPTY_FORM = {
  title: '',
  provider: '',
  providerType: 'Government' as ProviderType,
  scope: 'National' as ScholarshipScope,
  targetState: '',
  targetDistrict: 'All Districts',
  scholarshipTypes: ['Central Government'] as ScholarshipCategoryTag[],
  educationLevel: 'Undergraduate' as EducationLevel | 'Any',
  educationQualification: '',
  eligibleCourses: 'All Courses',
  eligibleCategories: ['All'] as string[],
  institutionTypes: ['Government', 'Private', 'Aided', 'Autonomous'] as string[],
  amount: '50000',
  benefitSummary: '',
  currency: 'INR',
  minPercentage: '0',
  maxAnnualIncome: '',
  incomeRequirementNote: '',
  eligibilityCriteriaNote: '',
  openingDate: 'Not announced',
  deadline: '',
  closingDateLabel: 'Not announced',
  applicationStatus: 'Upcoming' as ScholarshipPortalStatus,
  description: '',
  requiredDocuments: 'Academic Marksheet, Income Certificate, Bonafide Certificate',
  officialUrl: '',
  sourceName: '',
  sourceUrl: '',
  lastVerifiedDate: new Date().toISOString().slice(0, 10),
  isFeatured: false,
  isSample: false,
};

export function AdminDashboard({
  user,
  notifications,
  onMarkRead,
  onMarkAllRead,
  onGoHome,
  onLogout,
}: AdminDashboardProps) {
  const [section, setSection] = useState<AdminSection>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [overview, setOverview] = useState<{
    totalScholarships: number;
    totalStudents: number;
    totalApplications: number;
    statusCounts: Record<ApplicationStatus, number>;
    recentMessages: Array<{
      id: string;
      name: string;
      email: string;
      subject: string;
      message: string;
      createdAt: string;
    }>;
  } | null>(null);
  const [scholarships, setScholarships] = useState<Scholarship[]>([]);
  const [students, setStudents] = useState<
    Array<
      SafeUser & {
        profile: StudentProfile | null;
        applicationCount: number;
        vaultDocumentCount?: number;
      }
    >
  >([]);
  const [applications, setApplications] = useState<ApplicationRecord[]>([]);
  const [emailNotifications, setEmailNotifications] = useState<EmailNotificationRecord[]>([]);
  const [emailProviderStatus, setEmailProviderStatus] = useState<{
    configured: boolean;
    provider: 'resend' | 'sendgrid' | 'unconfigured';
  } | null>(null);
  // Admin vault document review modal state
  const [reviewStudent, setReviewStudent] = useState<SafeUser | null>(null);
  const [reviewDocs, setReviewDocs] = useState<StudentVaultDocument[]>([]);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewError, setReviewError] = useState('');
  const [verifyingDocId, setVerifyingDocId] = useState<string | null>(null);
  const [adminPreviewUrl, setAdminPreviewUrl] = useState<string | null>(null);
  const [adminPreviewMime, setAdminPreviewMime] = useState('');
  const [adminPreviewName, setAdminPreviewName] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  // Filters
  const [appStatusFilter, setAppStatusFilter] = useState<ApplicationStatus | 'All'>('All');
  const [studentQuery, setStudentQuery] = useState('');

  // Scholarship Add/Edit modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [formSaving, setFormSaving] = useState(false);

  // Reviewer note drafts keyed by application ID
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [statusDrafts, setStatusDrafts] = useState<Record<string, ApplicationStatus>>({});
  const [updatingAppId, setUpdatingAppId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const loadAll = async () => {
    setLoading(true);
    setError('');
    try {
      const [ov, sch, st, apps, emailRes] = await Promise.all([
        api.adminOverview(),
        api.getScholarships(),
        api.adminStudents(),
        api.adminApplications(),
        api.adminEmailNotifications(),
      ]);
      setOverview(ov);
      setScholarships(sch.scholarships);
      setStudents(st.students);
      setApplications(apps.applications);
      setEmailNotifications(emailRes.emailNotifications);
      setEmailProviderStatus(emailRes.providerStatus);

      const nMap: Record<string, string> = {};
      const sMap: Record<string, ApplicationStatus> = {};
      for (const a of apps.applications) {
        nMap[a.id] = a.reviewerNotes || '';
        sMap[a.id] = a.status;
      }
      setNoteDrafts(nMap);
      setStatusDrafts(sMap);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  const filteredApplications = useMemo(() => {
    if (appStatusFilter === 'All') return applications;
    return applications.filter((a) => a.status === appStatusFilter);
  }, [applications, appStatusFilter]);

  const filteredStudents = useMemo(() => {
    const q = studentQuery.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.fullName.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.profile?.collegeName.toLowerCase().includes(q) ||
        s.profile?.state.toLowerCase().includes(q) ||
        s.profile?.course.toLowerCase().includes(q)
    );
  }, [students, studentQuery]);

  const openAddModal = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      lastVerifiedDate: new Date().toISOString().slice(0, 10),
    });
    setFormError('');
    setFormOpen(true);
  };

  const openEditModal = (sch: Scholarship) => {
    setEditingId(sch.id);
    setForm({
      title: sch.title,
      provider: sch.provider,
      providerType: sch.providerType,
      scope: sch.scope,
      targetState: sch.targetState,
      targetDistrict: sch.targetDistrict || 'All Districts',
      scholarshipTypes:
        Array.isArray(sch.scholarshipTypes) && sch.scholarshipTypes.length > 0
          ? sch.scholarshipTypes
          : ['Central Government'],
      educationLevel: sch.educationLevel,
      educationQualification: sch.educationQualification || '',
      eligibleCourses: sch.eligibleCourses.join(', '),
      eligibleCategories: sch.eligibleCategories,
      institutionTypes: sch.institutionTypes,
      amount: String(sch.amount),
      benefitSummary: sch.benefitSummary || '',
      currency: sch.currency,
      minPercentage: String(sch.minPercentage),
      maxAnnualIncome: sch.maxAnnualIncome !== null ? String(sch.maxAnnualIncome) : '',
      incomeRequirementNote: sch.incomeRequirementNote || '',
      eligibilityCriteriaNote: sch.eligibilityCriteriaNote || '',
      openingDate: sch.openingDate || 'Not announced',
      deadline: sch.deadline || '',
      closingDateLabel: sch.closingDateLabel || 'Not announced',
      applicationStatus: sch.applicationStatus || 'Upcoming',
      description: sch.description,
      requiredDocuments: sch.requiredDocuments.join(', '),
      officialUrl: sch.officialUrl,
      sourceName: sch.sourceName || '',
      sourceUrl: sch.sourceUrl || '',
      lastVerifiedDate: sch.lastVerifiedDate || new Date().toISOString().slice(0, 10),
      isFeatured: sch.isFeatured,
      isSample: sch.isSample,
    });
    setFormError('');
    setFormOpen(true);
  };

  const handleSaveScholarship = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const amountNum = Number(form.amount || 0);
    const minPct = Number(form.minPercentage || 0);
    const maxInc = form.maxAnnualIncome.trim() === '' ? null : Number(form.maxAnnualIncome);

    if (form.title.trim().length < 3) {
      setFormError('Scholarship title must be at least 3 characters.');
      return;
    }
    if (!Number.isFinite(amountNum) || amountNum < 0) {
      setFormError('Award amount must be 0 or greater.');
      return;
    }
    if (form.description.trim().length < 10) {
      setFormError('Description must be at least 10 characters.');
      return;
    }

    const coursesArr = form.eligibleCourses
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const docsArr = form.requiredDocuments
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      title: form.title.trim(),
      provider: form.provider.trim(),
      providerType: form.providerType,
      scope: form.scope,
      targetState: form.scope === 'State' ? form.targetState : '',
      targetDistrict: form.targetDistrict.trim() || 'All Districts',
      scholarshipTypes:
        form.scholarshipTypes.length > 0 ? form.scholarshipTypes : ['Private Provider' as ScholarshipCategoryTag],
      educationLevel: form.educationLevel,
      educationQualification: form.educationQualification.trim(),
      eligibleCourses: coursesArr.length > 0 ? coursesArr : ['All Courses'],
      eligibleCategories:
        form.eligibleCategories.length > 0 ? form.eligibleCategories : ['All'],
      institutionTypes:
        form.institutionTypes.length > 0
          ? form.institutionTypes
          : ['Government', 'Private', 'Aided', 'Autonomous'],
      amount: amountNum,
      benefitSummary: form.benefitSummary.trim(),
      currency: form.currency || 'INR',
      minPercentage: Number.isFinite(minPct) ? minPct : 0,
      maxAnnualIncome: maxInc !== null && Number.isFinite(maxInc) && maxInc > 0 ? maxInc : null,
      incomeRequirementNote: form.incomeRequirementNote.trim(),
      eligibilityCriteriaNote: form.eligibilityCriteriaNote.trim(),
      openingDate: form.openingDate.trim() || 'Not announced',
      deadline: form.deadline.trim(),
      closingDateLabel: form.deadline.trim() ? '' : form.closingDateLabel.trim() || 'Not announced',
      applicationStatus: form.applicationStatus,
      description: form.description.trim(),
      requiredDocuments: docsArr.length > 0 ? docsArr : ['Academic Marksheet'],
      officialUrl: form.officialUrl.trim(),
      sourceName: form.sourceName.trim() || form.provider.trim(),
      sourceUrl: form.sourceUrl.trim() || form.officialUrl.trim(),
      lastVerifiedDate: form.lastVerifiedDate || new Date().toISOString().slice(0, 10),
      isFeatured: form.isFeatured,
      isSample: form.isSample,
    };

    setFormSaving(true);
    try {
      if (editingId) {
        await api.adminUpdateScholarship(editingId, payload);
        setFeedback('Scholarship updated successfully.');
      } else {
        await api.adminCreateScholarship(payload);
        setFeedback('Scholarship added and students notified.');
      }
      setFormOpen(false);
      await loadAll();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save scholarship.');
    } finally {
      setFormSaving(false);
    }
  };

  const handleDeleteScholarship = async (sch: Scholarship) => {
    setError('');
    setFeedback('');
    setConfirmDeleteId(null);
    try {
      await api.adminDeleteScholarship(sch.id);
      setFeedback(`Deleted "${sch.title}".`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete scholarship.');
    }
  };

  const handleUpdateApplication = async (appId: string) => {
    const status = statusDrafts[appId];
    const reviewerNotes = noteDrafts[appId] || '';
    if (!status) return;
    setUpdatingAppId(appId);
    setError('');
    setFeedback('');
    try {
      const res = await api.adminUpdateApplicationStatus(appId, { status, reviewerNotes });
      let msg = `Application updated to "${status}" and student notified.`;
      if (status === 'Approved' || status === 'Rejected') {
        if (res.emailOutcome === 'sent') {
          msg = `Application updated to "${status}" — confirmation email sent.`;
        } else if (res.emailOutcome === 'failed') {
          msg = `Application updated to "${status}", but email delivery failed. Open Admin Notifications to retry.`;
        } else if (res.emailOutcome === 'skipped_duplicate') {
          msg = `Application updated to "${status}" — duplicate email prevented.`;
        } else if (res.emailOutcome === 'skipped_preference') {
          msg = `Application updated to "${status}" — email skipped per student preferences.`;
        } else if (res.emailOutcome === 'skipped_unchanged') {
          msg = `Application notes saved. Status remained "${status}", so no duplicate email was sent.`;
        }
      }
      setFeedback(msg);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update application status.');
    } finally {
      setUpdatingAppId(null);
    }
  };

  const handleDownload = async (docId: string, originalName: string) => {
    setError('');
    try {
      await api.downloadDocument(docId, originalName);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not download document.');
    }
  };

  const toggleCategory = (cat: string) => {
    if (cat === 'All') {
      setForm((f) => ({ ...f, eligibleCategories: ['All'] }));
      return;
    }
    setForm((f) => {
      const withoutAll = f.eligibleCategories.filter((c) => c !== 'All');
      const next = withoutAll.includes(cat)
        ? withoutAll.filter((c) => c !== cat)
        : [...withoutAll, cat];
      return { ...f, eligibleCategories: next.length ? next : ['All'] };
    });
  };

  const toggleInstitution = (inst: string) => {
    setForm((f) => {
      const next = f.institutionTypes.includes(inst)
        ? f.institutionTypes.filter((i) => i !== inst)
        : [...f.institutionTypes, inst];
      return { ...f, institutionTypes: next };
    });
  };

  const navItems: Array<{
    id: AdminSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'scholarships', label: 'Scholarships', icon: GraduationCap, count: scholarships.length },
    { id: 'applications', label: 'Applications', icon: FileText, count: applications.length },
    { id: 'students', label: 'Students', icon: Users, count: students.length },
    { id: 'notifications', label: 'Notifications', icon: Bell, count: unreadCount },
  ];

  const selectSection = (next: AdminSection) => {
    setSection(next);
    setFeedback('');
    setSidebarOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#F4F0E6] flex">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-[#24332D]/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-[#0E4332] text-[#F4F0E6] flex flex-col transition-transform duration-200 lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-white/15">
          <button type="button" onClick={onGoHome} className="inline-flex items-center gap-2.5">
            <BrandMark className="w-7 h-7" />
            <span className="font-display text-lg font-semibold text-white">Scholora</span>
          </button>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
            className="lg:hidden p-1.5 rounded-lg text-white/80 hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Admin menu">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectSection(item.id)}
                className={`w-full flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white text-[#0E4332]'
                    : 'text-[#DCE5DF] hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.count !== undefined && item.count > 0 && (
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      active ? 'text-[#0E4332]' : 'text-[#D6B66A]'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/15 space-y-2">
          <button
            type="button"
            onClick={onGoHome}
            className="w-full flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-sm text-[#DCE5DF] hover:bg-white/10 hover:text-white"
          >
            <Home className="w-4 h-4" />
            <span>View landing page</span>
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-sm text-[#DCE5DF] hover:bg-white/10 hover:text-white"
          >
            <LogOut className="w-4 h-4" />
            <span>Log out</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-16 bg-[#F4F0E6]/95 backdrop-blur-sm border-b border-[#E3DCCD] px-5 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 rounded-lg text-[#24332D] hover:bg-[#ECE6D8]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <p className="text-xs text-[#52645C]">Administration Console</p>
              <p className="font-display text-sm font-semibold text-[#24332D]">
                {navItems.find((i) => i.id === section)?.label}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#145C45] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0E4332] whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Add scholarship</span>
            </button>
            <span className="hidden sm:inline text-xs font-medium text-[#52645C] truncate max-w-[140px]">
              {user.fullName}
            </span>
          </div>
        </header>

        <main className="flex-1 p-5 sm:p-8 max-w-6xl w-full mx-auto space-y-6">
          {error && (
            <div className="rounded-xl bg-[#FDF2F2] border border-[#F1C5C5] px-4 py-3 text-sm text-[#8C2B2B]">
              {error}
            </div>
          )}
          {feedback && (
            <div className="rounded-xl bg-[#EDF5F1] border border-[#C3DEC9] px-4 py-3 text-sm text-[#145C45]">
              {feedback}
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="card-surface rounded-2xl h-28 animate-pulse" />
              ))}
            </div>
          ) : (
            <>
              {/* OVERVIEW */}
              {section === 'overview' && overview && (
                <div className="space-y-6">
                  <div>
                    <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#24332D]">
                      Admin Overview
                    </h1>
                    <p className="mt-1 text-sm text-[#52645C]">
                      Manage listings, review student documents, and keep deadlines current.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="card-surface rounded-2xl p-5">
                      <p className="text-xs text-[#52645C]">Scholarships</p>
                      <p className="mt-2 font-mono text-3xl font-semibold text-[#145C45] tabular-nums">
                        {overview.totalScholarships}
                      </p>
                    </div>
                    <div className="card-surface rounded-2xl p-5">
                      <p className="text-xs text-[#52645C]">Registered Students</p>
                      <p className="mt-2 font-mono text-3xl font-semibold text-[#24332D] tabular-nums">
                        {overview.totalStudents}
                      </p>
                    </div>
                    <div className="card-surface rounded-2xl p-5">
                      <p className="text-xs text-[#52645C]">Applications</p>
                      <p className="mt-2 font-mono text-3xl font-semibold text-[#24332D] tabular-nums">
                        {overview.totalApplications}
                      </p>
                    </div>
                    <div className="card-surface rounded-2xl p-5">
                      <p className="text-xs text-[#52645C]">Pending Review</p>
                      <p className="mt-2 font-mono text-3xl font-semibold text-[#8A691E] tabular-nums">
                        {overview.statusCounts.Submitted + overview.statusCounts['Under Review']}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="card-surface rounded-2xl p-6">
                      <h2 className="font-display text-base font-semibold text-[#24332D] mb-4">
                        Application Status Breakdown
                      </h2>
                      <dl className="divide-y divide-[#ECE6D8] text-sm">
                        {(['Submitted', 'Under Review', 'Approved', 'Rejected'] as const).map(
                          (st) => (
                            <div
                              key={st}
                              className="py-3 flex items-center justify-between gap-4"
                            >
                              <ApplicationStatusText status={st} />
                              <span className="font-mono font-semibold text-[#24332D] tabular-nums">
                                {overview.statusCounts[st]}
                              </span>
                            </div>
                          )
                        )}
                      </dl>
                    </div>

                    <div className="card-surface rounded-2xl p-6">
                      <h2 className="font-display text-base font-semibold text-[#24332D] mb-4">
                        Recent Contact Inquiries
                      </h2>
                      {overview.recentMessages.length === 0 ? (
                        <p className="text-sm text-[#52645C] py-4">
                          No contact messages submitted yet.
                        </p>
                      ) : (
                        <ul className="divide-y divide-[#ECE6D8]">
                          {overview.recentMessages.slice(0, 4).map((msg) => (
                            <li key={msg.id} className="py-3">
                              <p className="text-sm font-semibold text-[#24332D]">
                                {msg.subject}
                              </p>
                              <p className="text-xs text-[#52645C]">
                                {msg.name} · {msg.email}
                              </p>
                              <p className="mt-1 text-xs text-[#52645C] line-clamp-2">
                                {msg.message}
                              </p>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* MANAGE SCHOLARSHIPS */}
              {section === 'scholarships' && (
                <div className="space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                    <div>
                      <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#24332D]">
                        Manage Scholarships
                      </h1>
                      <p className="mt-1 text-sm text-[#52645C]">
                        Create, edit, delete listings, and update application deadlines.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={openAddModal}
                      className="rounded-xl bg-[#145C45] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0E4332] whitespace-nowrap self-start sm:self-auto"
                    >
                      New scholarship
                    </button>
                  </div>

                  <div className="card-surface rounded-2xl overflow-x-auto">
                    <table className="w-full text-left text-sm min-w-[740px]">
                      <thead className="border-b border-[#E3DCCD] bg-[#FAF8F3] text-xs font-semibold text-[#52645C]">
                        <tr>
                          <th className="py-3 px-5">Scholarship</th>
                          <th className="py-3 px-4">Type / Scope</th>
                          <th className="py-3 px-4 text-right">Amount</th>
                          <th className="py-3 px-4">Deadline</th>
                          <th className="py-3 px-5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#ECE6D8]">
                        {scholarships.map((sch) => (
                          <tr key={sch.id} className="hover:bg-[#FAF8F3]/60">
                            <td className="py-3.5 px-5">
                              <p className="font-semibold text-[#24332D]">{sch.title}</p>
                              <p className="text-xs text-[#52645C]">
                                {sch.provider}
                                {sch.isSample ? ' · Sample' : ''}
                                {sch.isFeatured ? ' · Featured' : ''}
                              </p>
                            </td>
                            <td className="py-3.5 px-4 text-xs text-[#52645C]">
                              {sch.providerType} ·{' '}
                              {sch.scope === 'State' && sch.targetState
                                ? sch.targetState
                                : 'National'}
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono font-semibold text-[#145C45] tabular-nums">
                              {sch.amount > 0
                                ? formatCurrency(sch.amount, sch.currency)
                                : 'Fee waiver'}
                            </td>
                            <td className="py-3.5 px-4 text-xs font-medium text-[#24332D] tabular-nums">
                              <p>{getDisplayDeadline(sch)}</p>
                              <p className="text-[#52645C]">{sch.applicationStatus}</p>
                            </td>
                            <td className="py-3.5 px-5 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => openEditModal(sch)}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#DDD5C4] bg-white px-2.5 py-1.5 text-xs font-medium text-[#24332D] hover:bg-[#ECE6D8] mr-2"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                <span>Edit</span>
                              </button>
                              {confirmDeleteId === sch.id ? (
                                <span className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteScholarship(sch)}
                                    className="rounded-lg bg-[#8C2B2B] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#702020]"
                                  >
                                    Confirm
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="rounded-lg border border-[#DDD5C4] bg-white px-2 py-1.5 text-xs font-medium text-[#52645C]"
                                  >
                                    Cancel
                                  </button>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(sch.id)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#EBC7C7] bg-white px-2.5 py-1.5 text-xs font-medium text-[#8C2B2B] hover:bg-[#FDF2F2]"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Delete</span>
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* APPLICATIONS REVIEW */}
              {section === 'applications' && (
                <div className="space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                    <div>
                      <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#24332D]">
                        Applications & Documents
                      </h1>
                      <p className="mt-1 text-sm text-[#52645C]">
                        Review submitted applications, download uploaded student documents, and
                        update review statuses.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1 p-1 rounded-xl bg-[#ECE6D8] w-fit">
                    {(['All', 'Submitted', 'Under Review', 'Approved', 'Rejected'] as const).map(
                      (st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setAppStatusFilter(st)}
                          className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                            appStatusFilter === st
                              ? 'bg-white text-[#145C45] shadow-xs'
                              : 'text-[#52645C] hover:text-[#24332D]'
                          }`}
                        >
                          {st}
                        </button>
                      )
                    )}
                  </div>

                  {filteredApplications.length === 0 ? (
                    <div className="card-surface rounded-2xl p-10 text-center text-sm text-[#52645C]">
                      No applications match the selected status filter.
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {filteredApplications.map((app) => (
                        <article key={app.id} className="card-surface rounded-2xl p-6 space-y-4">
                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                            <div>
                              <h3 className="font-display text-lg font-semibold text-[#24332D]">
                                {app.scholarship?.title || 'Scholarship'}
                              </h3>
                              <p className="text-sm text-[#52645C]">
                                Applicant:{' '}
                                <span className="font-semibold text-[#24332D]">
                                  {app.student?.fullName || 'Student'}
                                </span>{' '}
                                ({app.student?.email})
                              </p>
                              <p className="mt-1 text-xs text-[#52645C] tabular-nums">
                                Submitted {formatDate(app.submittedAt)} · Marks:{' '}
                                {app.academicPercentageSnapshot}% · Income:{' '}
                                {formatCurrency(app.familyIncomeSnapshot)}
                                {app.studentProfile?.state
                                  ? ` · ${app.studentProfile.state}`
                                  : ''}
                                {app.studentProfile?.course
                                  ? ` · ${app.studentProfile.course}`
                                  : ''}
                              </p>
                            </div>
                            <ApplicationStatusText status={app.status} />
                          </div>

                          <p className="text-sm text-[#52645C] leading-relaxed">
                            {app.statementOfPurpose}
                          </p>

                          {app.documents && app.documents.length > 0 && (
                            <div className="pt-3 border-t border-[#ECE6D8]">
                              <p className="text-xs font-semibold text-[#24332D] mb-2">
                                Uploaded Documents ({app.documents.length})
                              </p>
                              <div className="flex flex-wrap gap-2">
                                {app.documents.map((doc) => (
                                  <button
                                    key={doc.id}
                                    type="button"
                                    onClick={() => handleDownload(doc.id, doc.originalName)}
                                    className="inline-flex items-center gap-2 rounded-lg border border-[#DDD5C4] bg-[#FAF8F3] px-3 py-1.5 text-xs font-medium text-[#24332D] hover:bg-[#ECE6D8]"
                                  >
                                    <Download className="w-3.5 h-3.5 text-[#145C45]" />
                                    <span>
                                      {doc.label} ({doc.originalName})
                                    </span>
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}

                          <div className="pt-4 border-t border-[#ECE6D8] grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                            <div className="md:col-span-3">
                              <label className="block text-xs font-medium text-[#52645C] mb-1">
                                Status
                              </label>
                              <select
                                value={statusDrafts[app.id] || app.status}
                                onChange={(e) =>
                                  setStatusDrafts((d) => ({
                                    ...d,
                                    [app.id]: e.target.value as ApplicationStatus,
                                  }))
                                }
                                className="w-full rounded-lg border border-[#DDD5C4] bg-white px-3 py-2 text-sm focus:border-[#145C45] focus:outline-none"
                              >
                                <option value="Submitted">Submitted</option>
                                <option value="Under Review">Under Review</option>
                                <option value="Approved">Approved</option>
                                <option value="Rejected">Rejected</option>
                              </select>
                            </div>
                            <div className="md:col-span-6">
                              <label className="block text-xs font-medium text-[#52645C] mb-1">
                                Reviewer notes (shared with student)
                              </label>
                              <input
                                type="text"
                                value={noteDrafts[app.id] ?? ''}
                                onChange={(e) =>
                                  setNoteDrafts((d) => ({ ...d, [app.id]: e.target.value }))
                                }
                                placeholder="e.g. Income certificate verified."
                                className="w-full rounded-lg border border-[#DDD5C4] bg-white px-3 py-2 text-sm focus:border-[#145C45] focus:outline-none"
                              />
                            </div>
                            <div className="md:col-span-3">
                              <button
                                type="button"
                                disabled={updatingAppId === app.id}
                                onClick={() => handleUpdateApplication(app.id)}
                                className="w-full rounded-lg bg-[#145C45] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0E4332] disabled:opacity-50"
                              >
                                {updatingAppId === app.id ? 'Updating…' : 'Save decision'}
                              </button>
                            </div>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* STUDENTS */}
              {section === 'students' && (
                <div className="space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                    <div>
                      <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#24332D]">
                        Registered Students
                      </h1>
                      <p className="mt-1 text-sm text-[#52645C]">
                        View student accounts, profile completeness, and application counts.
                      </p>
                    </div>
                    <input
                      type="search"
                      value={studentQuery}
                      onChange={(e) => setStudentQuery(e.target.value)}
                      placeholder="Filter by name, college, state…"
                      className="rounded-xl border border-[#DDD5C4] bg-white px-3.5 py-2 text-sm focus:border-[#145C45] focus:outline-none sm:w-64"
                    />
                  </div>

                  {filteredStudents.length === 0 ? (
                    <div className="card-surface rounded-2xl p-10 text-center text-sm text-[#52645C]">
                      No registered students found.
                    </div>
                  ) : (
                    <div className="card-surface rounded-2xl overflow-x-auto">
                      <table className="w-full text-left text-sm min-w-[740px]">
                        <thead className="border-b border-[#E3DCCD] bg-[#FAF8F3] text-xs font-semibold text-[#52645C]">
                          <tr>
                            <th className="py-3 px-5">Student</th>
                            <th className="py-3 px-4">Course & College</th>
                            <th className="py-3 px-4">State</th>
                            <th className="py-3 px-4 text-right">Marks</th>
                            <th className="py-3 px-4 text-right">Profile</th>
                            <th className="py-3 px-4 text-right">Apps</th>
                            <th className="py-3 px-5 text-right">Vault Docs</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#ECE6D8]">
                          {filteredStudents.map((st) => {
                            const comp = calculateProfileCompletion(st.profile);
                            return (
                              <tr key={st.id} className="hover:bg-[#FAF8F3]/60">
                                <td className="py-3.5 px-5">
                                  <p className="font-semibold text-[#24332D]">{st.fullName}</p>
                                  <p className="text-xs text-[#52645C]">{st.email}</p>
                                </td>
                                <td className="py-3.5 px-4 text-xs text-[#52645C]">
                                  <p className="text-[#24332D] font-medium">
                                    {st.profile?.course || '—'}
                                  </p>
                                  <p>{st.profile?.collegeName || '—'}</p>
                                </td>
                                <td className="py-3.5 px-4 text-xs text-[#52645C]">
                                  {st.profile?.state || '—'}
                                </td>
                                <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums">
                                  {st.profile?.academicPercentage !== null &&
                                  st.profile?.academicPercentage !== undefined
                                    ? `${st.profile.academicPercentage}%`
                                    : '—'}
                                </td>
                                <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums text-[#145C45]">
                                  {comp.percent}%
                                </td>
                                <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums">
                                  {st.applicationCount}
                                </td>
                                <td className="py-3.5 px-5 text-right">
                                  <Button
                                    type="button"
                                    variant="emeraldOutline"
                                    size="sm"
                                    onClick={async () => {
                                      setReviewStudent(st);
                                      setReviewError('');
                                      setReviewDocs([]);
                                      setAdminPreviewUrl((prev) => {
                                        if (prev) URL.revokeObjectURL(prev);
                                        return null;
                                      });
                                      setReviewLoading(true);
                                      try {
                                        const res = await api.adminStudentDocuments(st.id);
                                        setReviewDocs(res.documents);
                                      } catch (err) {
                                        setReviewError(
                                          err instanceof Error
                                            ? err.message
                                            : 'Unable to load student documents.'
                                        );
                                      } finally {
                                        setReviewLoading(false);
                                      }
                                    }}
                                  >
                                    <ShieldCheck className="w-3.5 h-3.5" />
                                    <span className="tabular-nums">
                                      Review ({st.vaultDocumentCount ?? 0})
                                    </span>
                                  </Button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Authorized Admin Student Document Verification Dialog */}
                  <Dialog
                    open={Boolean(reviewStudent)}
                    onOpenChange={(open) => {
                      if (!open) {
                        if (adminPreviewUrl) URL.revokeObjectURL(adminPreviewUrl);
                        setAdminPreviewUrl(null);
                        setReviewStudent(null);
                      }
                    }}
                  >
                    <DialogContent className="max-w-3xl p-0 max-h-[90vh]">
                      <DialogHeader className="pr-12">
                        <DialogTitle>
                          Document Review — {reviewStudent?.fullName}
                        </DialogTitle>
                        <DialogDescription>
                          Upload status and document verification are managed separately. Changes
                          notify the student automatically.
                        </DialogDescription>
                      </DialogHeader>
                      <div className="p-6 space-y-5">
                        {reviewError && (
                          <div className="rounded-xl bg-[#FDF2F2] border border-[#F1C5C5] px-4 py-3 text-sm text-[#8C2B2B]">
                            {reviewError}
                          </div>
                        )}

                        {adminPreviewUrl && (
                          <div className="rounded-xl border border-[#DDD5C4] bg-[#FAF8F3] p-4 space-y-3">
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-xs font-semibold text-[#24332D] truncate">
                                Previewing: {adminPreviewName}
                              </p>
                              <button
                                type="button"
                                onClick={() => {
                                  URL.revokeObjectURL(adminPreviewUrl);
                                  setAdminPreviewUrl(null);
                                }}
                                className="text-xs font-semibold text-[#145C45] hover:underline"
                              >
                                Close preview
                              </button>
                            </div>
                            {adminPreviewMime === 'application/pdf' ? (
                              <iframe
                                src={adminPreviewUrl}
                                title={adminPreviewName}
                                className="w-full h-80 rounded-lg border border-[#DDD5C4] bg-white"
                              />
                            ) : (
                              <img
                                src={adminPreviewUrl}
                                alt={adminPreviewName}
                                className="max-h-80 mx-auto rounded-lg border border-[#DDD5C4] bg-white object-contain"
                              />
                            )}
                          </div>
                        )}

                        {reviewLoading ? (
                          <div className="space-y-3">
                            <Skeleton className="h-20 w-full rounded-xl" />
                            <Skeleton className="h-20 w-full rounded-xl" />
                          </div>
                        ) : reviewDocs.length === 0 ? (
                          <p className="text-sm text-[#52645C] text-center py-6">
                            This student has not uploaded any vault documents yet.
                          </p>
                        ) : (
                          <div className="space-y-3">
                            {reviewDocs.map((doc) => (
                              <div
                                key={doc.id}
                                className="rounded-xl border border-[#E3DCCD] bg-white p-4 space-y-3"
                              >
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                  <div className="min-w-0">
                                    <p className="font-display text-sm font-semibold text-[#24332D]">
                                      {doc.documentType}
                                    </p>
                                    <p className="text-xs text-[#52645C] truncate max-w-sm">
                                      {doc.originalName} · Uploaded {formatDate(doc.updatedAt)}
                                    </p>
                                  </div>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="sm"
                                      onClick={async () => {
                                        try {
                                          if (adminPreviewUrl) URL.revokeObjectURL(adminPreviewUrl);
                                          const res = await api.fetchVaultPreviewBlobUrl(doc.id);
                                          setAdminPreviewUrl(res.url);
                                          setAdminPreviewMime(res.mimeType || doc.mimeType);
                                          setAdminPreviewName(doc.originalName);
                                        } catch (err) {
                                          setReviewError(
                                            err instanceof Error
                                              ? err.message
                                              : 'Preview failed.'
                                          );
                                        }
                                      }}
                                    >
                                      <Eye className="w-3.5 h-3.5" />
                                      <span>Preview</span>
                                    </Button>
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="sm"
                                      onClick={async () => {
                                        try {
                                          await api.downloadVaultDocument(doc.id, doc.originalName);
                                        } catch (err) {
                                          setReviewError(
                                            err instanceof Error
                                              ? err.message
                                              : 'Download failed.'
                                          );
                                        }
                                      }}
                                    >
                                      <Download className="w-3.5 h-3.5" />
                                      <span>Download</span>
                                    </Button>
                                  </div>
                                </div>
                                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#ECE6D8]">
                                  <span className="text-xs text-[#52645C]">
                                    Verification:{' '}
                                    <strong
                                      className={
                                        doc.verificationStatus === 'Verified'
                                          ? 'text-[#145C45]'
                                          : doc.verificationStatus === 'Rejected'
                                            ? 'text-[#8C3B32]'
                                            : 'text-[#8A691E]'
                                      }
                                    >
                                      {doc.verificationStatus}
                                    </strong>
                                  </span>
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {(
                                      [
                                        'Pending Verification',
                                        'Verified',
                                        'Rejected',
                                      ] as DocumentVerificationStatus[]
                                    ).map((status) => (
                                      <Button
                                        key={status}
                                        type="button"
                                        size="sm"
                                        variant={
                                          doc.verificationStatus === status
                                            ? status === 'Rejected'
                                              ? 'destructive'
                                              : 'default'
                                            : 'outline'
                                        }
                                        disabled={verifyingDocId === doc.id}
                                        onClick={async () => {
                                          setVerifyingDocId(doc.id);
                                          setReviewError('');
                                          try {
                                            const res = await api.adminVerifyStudentDocument(
                                              doc.id,
                                              { verificationStatus: status, reviewerNotes: '' }
                                            );
                                            setReviewDocs((prev) =>
                                              prev.map((d) =>
                                                d.id === doc.id ? res.document : d
                                              )
                                            );
                                          } catch (err) {
                                            setReviewError(
                                              err instanceof Error
                                                ? err.message
                                                : 'Unable to update verification.'
                                            );
                                          } finally {
                                            setVerifyingDocId(null);
                                          }
                                        }}
                                        className="h-7 px-2.5 text-[11px]"
                                      >
                                        {status === 'Pending Verification' ? 'Pending' : status}
                                      </Button>
                                    ))}
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </DialogContent>
                  </Dialog>
                </div>
              )}

              {/* NOTIFICATIONS */}
              {section === 'notifications' && (
                <div className="space-y-5 max-w-3xl">
                  <div className="flex items-center justify-between gap-3">
                    <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#24332D]">
                      Admin Notifications
                    </h1>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={onMarkAllRead}
                        className="rounded-xl border border-[#DDD5C4] bg-white px-4 py-2 text-xs font-semibold text-[#145C45] hover:bg-[#ECE6D8]"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  {notifications.length === 0 ? (
                    <div className="card-surface rounded-2xl p-10 text-center text-sm text-[#52645C]">
                      No notifications yet.
                    </div>
                  ) : (
                    <div className="card-surface rounded-2xl divide-y divide-[#ECE6D8]">
                      {notifications.map((note) => (
                        <div
                          key={note.id}
                          className={`p-5 flex items-start justify-between gap-4 ${
                            note.isRead ? 'bg-white' : 'bg-[#F4FAF7]'
                          }`}
                        >
                          <div>
                            <p className="text-xs text-[#52645C] tabular-nums">
                              {formatDate(note.createdAt)}
                            </p>
                            <h3 className="mt-0.5 font-display text-sm font-semibold text-[#24332D]">
                              {note.title}
                            </h3>
                            <p className="mt-1 text-sm text-[#52645C]">{note.message}</p>
                          </div>
                          {!note.isRead && (
                            <button
                              type="button"
                              onClick={() => onMarkRead(note.id)}
                              className="text-xs font-semibold text-[#145C45] hover:underline shrink-0"
                            >
                              Mark read
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                  <EmailDeliveryHistory
                    title="Automated Email Delivery Log"
                    subtitle="Delivery history for Approved and Rejected status emails across all student accounts."
                    records={emailNotifications}
                    loading={loading}
                    providerStatus={emailProviderStatus}
                    showRecipient={true}
                    onRetry={async (id) => {
                      await api.adminRetryEmailNotification(id);
                      await loadAll();
                    }}
                  />
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* Add / Edit Scholarship Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#24332D]/45 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-2xl rounded-2xl bg-white border border-[#DDD5C4] shadow-xl max-h-[92vh] overflow-y-auto">
            <div className="sticky top-0 z-10 flex items-center justify-between bg-white border-b border-[#E3DCCD] px-6 py-4">
              <h2 className="font-display text-lg font-semibold text-[#24332D]">
                {editingId ? 'Edit Scholarship' : 'Add New Scholarship'}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="p-2 rounded-lg text-[#52645C] hover:bg-[#F4F0E6]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveScholarship} className="p-6 space-y-4">
              {formError && (
                <div className="rounded-xl bg-[#FDF2F2] border border-[#F1C5C5] px-4 py-3 text-sm text-[#8C2B2B]">
                  {formError}
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#24332D] mb-1">Title</label>
                  <input
                    type="text"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    className="w-full rounded-xl border border-[#DDD5C4] px-3.5 py-2 text-sm focus:border-[#145C45] focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#24332D] mb-1">
                    Provider Name
                  </label>
                  <input
                    type="text"
                    value={form.provider}
                    onChange={(e) => setForm({ ...form, provider: e.target.value })}
                    className="w-full rounded-xl border border-[#DDD5C4] px-3.5 py-2 text-sm focus:border-[#145C45] focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#24332D] mb-1">
                    Provider Type
                  </label>
                  <select
                    value={form.providerType}
                    onChange={(e) =>
                      setForm({ ...form, providerType: e.target.value as ProviderType })
                    }
                    className="w-full rounded-xl border border-[#DDD5C4] bg-white px-3.5 py-2 text-sm focus:border-[#145C45] focus:outline-none"
                  >
                    <option value="Government">Government</option>
                    <option value="Private">Private</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#24332D] mb-1">Scope</label>
                  <select
                    value={form.scope}
                    onChange={(e) =>
                      setForm({ ...form, scope: e.target.value as ScholarshipScope })
                    }
                    className="w-full rounded-xl border border-[#DDD5C4] bg-white px-3.5 py-2 text-sm focus:border-[#145C45] focus:outline-none"
                  >
                    <option value="National">National</option>
                    <option value="State">State</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#24332D] mb-1">
                    Target State (if State scope)
                  </label>
                  <select
                    value={form.targetState}
                    disabled={form.scope !== 'State'}
                    onChange={(e) => setForm({ ...form, targetState: e.target.value })}
                    className="w-full rounded-xl border border-[#DDD5C4] bg-white px-3.5 py-2 text-sm disabled:bg-[#F4F0E6] focus:border-[#145C45] focus:outline-none"
                  >
                    <option value="">Select state</option>
                    {INDIAN_STATES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#24332D] mb-1">
                    Education Level
                  </label>
                  <select
                    value={form.educationLevel}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        educationLevel: e.target.value as EducationLevel | 'Any',
                      })
                    }
                    className="w-full rounded-xl border border-[#DDD5C4] bg-white px-3.5 py-2 text-sm focus:border-[#145C45] focus:outline-none"
                  >
                    <option value="Any">Any Level</option>
                    {EDUCATION_LEVELS.map((l) => (
                      <option key={l} value={l}>
                        {l}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#24332D] mb-1">
                    Award Amount (INR)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: e.target.value })}
                    className="w-full rounded-xl border border-[#DDD5C4] px-3.5 py-2 text-sm font-mono tabular-nums focus:border-[#145C45] focus:outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#24332D] mb-1">
                    Min. Academic Percentage (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.5"
                    value={form.minPercentage}
                    onChange={(e) => setForm({ ...form, minPercentage: e.target.value })}
                    className="w-full rounded-xl border border-[#DDD5C4] px-3.5 py-2 text-sm font-mono tabular-nums focus:border-[#145C45] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#24332D] mb-1">
                    Max Annual Income (leave blank for no cap)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.maxAnnualIncome}
                    onChange={(e) => setForm({ ...form, maxAnnualIncome: e.target.value })}
                    className="w-full rounded-xl border border-[#DDD5C4] px-3.5 py-2 text-sm font-mono tabular-nums focus:border-[#145C45] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#24332D] mb-1">
                    Deadline Date (leave blank if Not announced)
                  </label>
                  <input
                    type="date"
                    value={form.deadline}
                    onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                    className="w-full rounded-xl border border-[#DDD5C4] px-3.5 py-2 text-sm font-mono tabular-nums focus:border-[#145C45] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#24332D] mb-1">
                    Application Status
                  </label>
                  <select
                    value={form.applicationStatus}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        applicationStatus: e.target.value as ScholarshipPortalStatus,
                      })
                    }
                    className="w-full rounded-xl border border-[#DDD5C4] bg-white px-3.5 py-2 text-sm focus:border-[#145C45] focus:outline-none"
                  >
                    <option value="Open">Open</option>
                    <option value="Upcoming">Upcoming</option>
                    <option value="Closed">Closed</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#24332D] mb-1">
                    Official Portal URL
                  </label>
                  <input
                    type="url"
                    value={form.officialUrl}
                    onChange={(e) => setForm({ ...form, officialUrl: e.target.value })}
                    placeholder="https://scholarships.gov.in/"
                    className="w-full rounded-xl border border-[#DDD5C4] px-3.5 py-2 text-sm focus:border-[#145C45] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#24332D] mb-1">
                    Official Source Name
                  </label>
                  <input
                    type="text"
                    value={form.sourceName}
                    onChange={(e) => setForm({ ...form, sourceName: e.target.value })}
                    placeholder="e.g. National Scholarship Portal"
                    className="w-full rounded-xl border border-[#DDD5C4] px-3.5 py-2 text-sm focus:border-[#145C45] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <p className="text-xs font-medium text-[#24332D] mb-1.5">
                    Scholarship Types
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {SCHOLARSHIP_TYPES.map((st) => {
                      const active = form.scholarshipTypes.includes(st);
                      return (
                        <button
                          key={st}
                          type="button"
                          onClick={() =>
                            setForm((f) => {
                              const next = f.scholarshipTypes.includes(st)
                                ? f.scholarshipTypes.filter((x) => x !== st)
                                : [...f.scholarshipTypes, st];
                              return {
                                ...f,
                                scholarshipTypes: next.length ? next : ['Private Provider'],
                              };
                            })
                          }
                          className={`rounded-lg px-2.5 py-1 text-xs font-medium border transition-colors ${
                            active
                              ? 'bg-[#145C45] text-white border-[#145C45]'
                              : 'bg-white text-[#52645C] border-[#DDD5C4]'
                          }`}
                        >
                          {st}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#24332D] mb-1">
                    Eligible Courses (comma-separated, e.g. “All Courses” or pick below)
                  </label>
                  <input
                    type="text"
                    value={form.eligibleCourses}
                    onChange={(e) => setForm({ ...form, eligibleCourses: e.target.value })}
                    className="w-full rounded-xl border border-[#DDD5C4] px-3.5 py-2 text-sm focus:border-[#145C45] focus:outline-none"
                  />
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {COURSES.slice(0, 5).map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() =>
                          setForm((f) => ({
                            ...f,
                            eligibleCourses:
                              f.eligibleCourses === 'All Courses'
                                ? c
                                : f.eligibleCourses.includes(c)
                                  ? f.eligibleCourses
                                  : `${f.eligibleCourses}, ${c}`,
                          }))
                        }
                        className="text-[11px] text-[#145C45] hover:underline"
                      >
                        + {c.split(' ')[0]}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <p className="text-xs font-medium text-[#24332D] mb-1.5">
                    Eligible Categories
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {(['All', ...CATEGORIES] as const).map((cat) => {
                      const active = form.eligibleCategories.includes(cat);
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => toggleCategory(cat)}
                          className={`rounded-lg px-3 py-1.5 text-xs font-medium border transition-colors ${
                            active
                              ? 'bg-[#145C45] text-white border-[#145C45]'
                              : 'bg-white text-[#52645C] border-[#DDD5C4]'
                          }`}
                        >
                          {cat}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <p className="text-xs font-medium text-[#24332D] mb-1.5">
                    Eligible Institution Types
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {INSTITUTION_TYPES.map((inst) => {
                      const active = form.institutionTypes.includes(inst);
                      return (
                        <button
                          key={inst}
                          type="button"
                          onClick={() => toggleInstitution(inst)}
                          className={`rounded-lg px-3 py-1.5 text-xs font-medium border transition-colors ${
                            active
                              ? 'bg-[#145C45] text-white border-[#145C45]'
                              : 'bg-white text-[#52645C] border-[#DDD5C4]'
                          }`}
                        >
                          {inst}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#24332D] mb-1">
                    Description
                  </label>
                  <textarea
                    rows={3}
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="w-full rounded-xl border border-[#DDD5C4] px-3.5 py-2 text-sm focus:border-[#145C45] focus:outline-none"
                    required
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#24332D] mb-1">
                    Required Documents (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={form.requiredDocuments}
                    onChange={(e) => setForm({ ...form, requiredDocuments: e.target.value })}
                    className="w-full rounded-xl border border-[#DDD5C4] px-3.5 py-2 text-sm focus:border-[#145C45] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2 flex flex-wrap gap-6 pt-1">
                  <label className="inline-flex items-center gap-2 text-sm text-[#24332D]">
                    <input
                      type="checkbox"
                      checked={form.isFeatured}
                      onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })}
                      className="rounded border-[#DDD5C4] accent-[#145C45]"
                    />
                    <span>Feature on landing page</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-sm text-[#24332D]">
                    <input
                      type="checkbox"
                      checked={form.isSample}
                      onChange={(e) => setForm({ ...form, isSample: e.target.checked })}
                      className="rounded border-[#DDD5C4] accent-[#145C45]"
                    />
                    <span>Mark as sample data</span>
                  </label>
                </div>
              </div>

              <div className="pt-4 border-t border-[#E3DCCD] flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="rounded-xl border border-[#DDD5C4] px-4 py-2 text-sm font-medium text-[#24332D] hover:bg-[#F4F0E6]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={formSaving}
                  className="rounded-xl bg-[#145C45] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0E4332] disabled:opacity-60"
                >
                  {formSaving ? 'Saving…' : editingId ? 'Save changes' : 'Create scholarship'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
