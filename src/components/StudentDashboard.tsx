import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BadgeCheck,
  Bell,
  Bookmark,
  CalendarClock,
  Compass,
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  FolderOpen,
  GitCompare,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  User,
  X,
} from 'lucide-react';
import { api } from '../lib/api.ts';
import type {
  AppNotification,
  ApplicationRecord,
  ApplicationStatus,
  DeadlineBuckets,
  EligibilityResult,
  EligibilityStatus,
  EmailNotificationRecord,
  EmailPreferences,
  InstitutionType,
  SafeUser,
  Scholarship,
  ScholarshipDocumentReadiness,
  StudentMatchEntry,
  StudentProfile,
  StudentVaultDocument,
} from '../lib/types.ts';
import {
  CATEGORIES,
  COURSES,
  EDUCATION_LEVELS,
  INDIAN_STATES,
  INSTITUTION_TYPES,
  calculateProfileCompletion,
  daysUntilDeadline,
  formatCurrency,
  formatDate,
  getDisplayDeadline,
  isValidHttpUrl,
} from '../lib/types.ts';
import { BrandMark } from './BrandMark.tsx';
import { DashboardCharts } from './DashboardCharts.tsx';
import { DeadlineTracker } from './DeadlineTracker.tsx';
import { DocumentReadiness } from './DocumentReadiness.tsx';
import { EligibilityResultView } from './EligibilityResultView.tsx';
import { EmailDeliveryHistory, EmailPreferencesCard } from './EmailNotificationsPanel.tsx';
import { MyDocuments } from './MyDocuments.tsx';
import { ScholarshipCompare } from './ScholarshipCompare.tsx';
import { ScholarshipDetailPage } from './ScholarshipDetailPage.tsx';
import { ScholarshipExplorer } from './ScholarshipExplorer.tsx';
import { ApplicationStatusText, EligibilityStatusText } from './StatusText.tsx';
import { Button } from './ui/button.tsx';
import { Card } from './ui/card.tsx';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from './ui/dialog.tsx';
import { Progress } from './ui/progress.tsx';
import { Skeleton } from './ui/skeleton.tsx';

type StudentSection =
  | 'overview'
  | 'matches'
  | 'explorer'
  | 'compare'
  | 'vault'
  | 'documents'
  | 'deadlines'
  | 'saved'
  | 'applications'
  | 'profile'
  | 'notifications'
  | 'detail';

interface StudentDashboardProps {
  user: SafeUser;
  profile: StudentProfile | null;
  initialSection?: 'overview' | 'explorer';
  savedIds: Set<string>;
  savedScholarships: Scholarship[];
  applications: ApplicationRecord[];
  notifications: AppNotification[];
  refreshKey: number;
  onProfileUpdated: (user: SafeUser, profile: StudentProfile) => void;
  onViewDetails: (scholarship: Scholarship, eligibility?: EligibilityResult) => void;
  onToggleSave: (scholarship: Scholarship) => void;
  onApply: (scholarship: Scholarship) => void;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onApplicationsChanged?: () => Promise<void>;
  onGoHome: () => void;
  onLogout: () => void;
}

export function StudentDashboard({
  user,
  profile,
  initialSection = 'overview',
  savedIds,
  savedScholarships,
  applications,
  notifications,
  refreshKey,
  onProfileUpdated,
  onToggleSave,
  onApply,
  onMarkRead,
  onMarkAllRead,
  onApplicationsChanged,
  onGoHome,
  onLogout,
}: StudentDashboardProps) {
  const [section, setSection] = useState<StudentSection>(initialSection);
  const [previousSection, setPreviousSection] = useState<StudentSection>('overview');
  const [detailScholarshipId, setDetailScholarshipId] = useState<string | null>(null);
  const [matchInitialFilter, setMatchInitialFilter] = useState<EligibilityStatus | 'All'>('All');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  const [matches, setMatches] = useState<StudentMatchEntry[]>([]);
  const [matchesLoading, setMatchesLoading] = useState(true);
  const [matchesError, setMatchesError] = useState('');

  // My Documents Vault state
  const [vaultDocs, setVaultDocs] = useState<StudentVaultDocument[]>([]);
  const [vaultLoading, setVaultLoading] = useState(true);
  const [vaultError, setVaultError] = useState('');

  // Document Readiness Checklist state
  const [readyDocKeys, setReadyDocKeys] = useState<string[]>([]);
  const [uploadedDocLabels, setUploadedDocLabels] = useState<string[]>([]);
  const [checklistSaving, setChecklistSaving] = useState(false);

  // Comparison state (max 4)
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareNotice, setCompareNotice] = useState('');

  // Deadline Tracker state
  const [deadlines, setDeadlines] = useState<DeadlineBuckets | null>(null);
  const [deadlinesLoading, setDeadlinesLoading] = useState(true);
  const [deadlinesError, setDeadlinesError] = useState('');

  const [downloadError, setDownloadError] = useState('');

  // Automated Email Notifications & Preferences state
  const [emailHistory, setEmailHistory] = useState<EmailNotificationRecord[]>([]);
  const [emailProviderStatus, setEmailProviderStatus] = useState<{
    configured: boolean;
    provider: 'resend' | 'sendgrid' | 'unconfigured';
  } | null>(null);
  const [emailHistoryLoading, setEmailHistoryLoading] = useState(true);
  const [emailPrefs, setEmailPrefs] = useState<EmailPreferences | null>(null);
  const [emailPrefsSaving, setEmailPrefsSaving] = useState(false);

  // Official Portal status update modal state
  const [statusModalApp, setStatusModalApp] = useState<ApplicationRecord | null>(null);
  const [officialStatusChoice, setOfficialStatusChoice] = useState<ApplicationStatus>('Submitted');
  const [officialPortalConfirmed, setOfficialPortalConfirmed] = useState(false);
  const [officialStatusSaving, setOfficialStatusSaving] = useState(false);
  const [officialStatusError, setOfficialStatusError] = useState('');
  const [applicationFeedback, setApplicationFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  // Editable profile state
  const [formFullName, setFormFullName] = useState(user.fullName);
  const [formPhone, setFormPhone] = useState(profile?.phone || '');
  const [formState, setFormState] = useState(profile?.state || '');
  const [formDistrict, setFormDistrict] = useState(profile?.district || '');
  const [formCollege, setFormCollege] = useState(profile?.collegeName || '');
  const [formCourse, setFormCourse] = useState(profile?.course || '');
  const [formLevel, setFormLevel] = useState<StudentProfile['educationLevel']>(
    profile?.educationLevel || ''
  );
  const [formYear, setFormYear] = useState(profile?.currentYear || '');
  const [formPercentage, setFormPercentage] = useState(
    profile?.academicPercentage !== null && profile?.academicPercentage !== undefined
      ? String(profile.academicPercentage)
      : ''
  );
  const [formIncome, setFormIncome] = useState(
    profile?.familyAnnualIncome !== null && profile?.familyAnnualIncome !== undefined
      ? String(profile.familyAnnualIncome)
      : ''
  );
  const [formCategory, setFormCategory] = useState(profile?.category || '');
  const [formInstType, setFormInstType] = useState<InstitutionType | ''>(
    profile?.institutionType || ''
  );
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  useEffect(() => {
    setFormFullName(user.fullName);
    setFormPhone(profile?.phone || '');
    setFormState(profile?.state || '');
    setFormDistrict(profile?.district || '');
    setFormCollege(profile?.collegeName || '');
    setFormCourse(profile?.course || '');
    setFormLevel(profile?.educationLevel || '');
    setFormYear(profile?.currentYear || '');
    setFormPercentage(
      profile?.academicPercentage !== null && profile?.academicPercentage !== undefined
        ? String(profile.academicPercentage)
        : ''
    );
    setFormIncome(
      profile?.familyAnnualIncome !== null && profile?.familyAnnualIncome !== undefined
        ? String(profile.familyAnnualIncome)
        : ''
    );
    setFormCategory(profile?.category || '');
    setFormInstType(profile?.institutionType || '');
  }, [user, profile]);

  const loadMatches = useCallback(async () => {
    setMatchesLoading(true);
    setMatchesError('');
    try {
      const res = await api.getMatches();
      setMatches(res.matches);
    } catch (err) {
      setMatchesError(
        err instanceof Error ? err.message : 'Unable to compute eligibility matches.'
      );
    } finally {
      setMatchesLoading(false);
    }
  }, []);

  const loadDeadlines = useCallback(async () => {
    setDeadlinesLoading(true);
    setDeadlinesError('');
    try {
      const res = await api.getDeadlines();
      setDeadlines(res);
    } catch (err) {
      setDeadlinesError(
        err instanceof Error ? err.message : 'Unable to load deadline tracker.'
      );
    } finally {
      setDeadlinesLoading(false);
    }
  }, []);

  const loadVaultDocuments = useCallback(async () => {
    setVaultLoading(true);
    setVaultError('');
    try {
      const res = await api.getVaultDocuments();
      setVaultDocs(res.documents);
    } catch (err) {
      setVaultError(
        err instanceof Error ? err.message : 'Unable to load your uploaded documents.'
      );
    } finally {
      setVaultLoading(false);
    }
  }, []);

  const loadChecklist = useCallback(async () => {
    try {
      const res = await api.getDocumentsChecklist();
      setReadyDocKeys(res.readyKeys);
      setUploadedDocLabels(res.uploadedLabels);
    } catch {
      // Non-blocking
    }
  }, []);

  const loadEmailHistory = useCallback(async () => {
    setEmailHistoryLoading(true);
    try {
      const [historyRes, prefsRes] = await Promise.all([
        api.getStudentEmailNotifications(),
        api.getEmailPreferences(),
      ]);
      setEmailHistory(historyRes.emailNotifications);
      setEmailProviderStatus(historyRes.providerStatus);
      setEmailPrefs(prefsRes.preferences);
    } catch {
      // Non-blocking; surfaced inside Notifications view if needed
    } finally {
      setEmailHistoryLoading(false);
    }
  }, []);

  const handleVaultDocumentsChanged = useCallback(async () => {
    await Promise.all([loadVaultDocuments(), loadChecklist(), loadMatches()]);
  }, [loadVaultDocuments, loadChecklist, loadMatches]);

  useEffect(() => {
    void loadEmailHistory();
  }, [refreshKey, loadEmailHistory]);

  const formatEmailOutcome = (outcome: string, status: ApplicationStatus) => {
    if (status !== 'Approved' && status !== 'Rejected') {
      return `Application status updated to "${status}".`;
    }
    switch (outcome) {
      case 'sent':
        return `Status updated to "${status}" and confirmation email sent to ${user.email}.`;
      case 'failed':
        return `Status updated to "${status}", but email delivery failed. Open Notifications to view the error and retry.`;
      case 'skipped_duplicate':
        return `Status updated to "${status}". Duplicate email prevented because a "${status}" email was already sent.`;
      case 'skipped_preference':
        return `Status updated to "${status}". Email skipped because decision email alerts are turned off in your preferences.`;
      case 'skipped_unchanged':
        return `Application is already marked "${status}". No duplicate email was sent.`;
      default:
        return `Application status updated to "${status}".`;
    }
  };

  const openOfficialStatusModal = (app: ApplicationRecord) => {
    setStatusModalApp(app);
    setOfficialStatusChoice(app.status);
    setOfficialPortalConfirmed(false);
    setOfficialStatusError('');
  };

  const handleSaveOfficialStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!statusModalApp) return;
    if (!officialPortalConfirmed) {
      setOfficialStatusError(
        'Please confirm that this status matches what you saw on the official scholarship portal.'
      );
      return;
    }
    setOfficialStatusSaving(true);
    setOfficialStatusError('');
    setApplicationFeedback(null);
    try {
      const res = await api.updateApplicationOfficialStatus(statusModalApp.id, {
        status: officialStatusChoice,
        confirmedFromOfficialPortal: true,
      });
      const text = formatEmailOutcome(res.emailOutcome, res.application.status);
      setApplicationFeedback({
        type: res.emailOutcome === 'failed' ? 'err' : 'ok',
        text,
      });
      setStatusModalApp(null);
      await Promise.all([
        onApplicationsChanged ? onApplicationsChanged() : Promise.resolve(),
        loadEmailHistory(),
      ]);
    } catch (err) {
      setOfficialStatusError(
        err instanceof Error ? err.message : 'Unable to update application status.'
      );
    } finally {
      setOfficialStatusSaving(false);
    }
  };

  const handleSaveEmailPrefs = async (next: {
    statusDecisionEmails: boolean;
    deadlineReminders: boolean;
    newScholarshipAlerts: boolean;
  }) => {
    setEmailPrefsSaving(true);
    try {
      const res = await api.updateEmailPreferences(next);
      setEmailPrefs(res.preferences);
    } finally {
      setEmailPrefsSaving(false);
    }
  };

  useEffect(() => {
    void loadMatches();
  }, [profile, refreshKey, loadMatches]);

  useEffect(() => {
    void loadDeadlines();
  }, [savedIds.size, applications.length, refreshKey, loadDeadlines]);

  useEffect(() => {
    let active = true;
    void loadVaultDocuments();
    void loadChecklist();
    api
      .getCompareList()
      .then((res) => {
        if (!active) return;
        setCompareIds(res.scholarshipIds);
      })
      .catch(() => {
        // Non-blocking
      });
    return () => {
      active = false;
    };
  }, [refreshKey, loadVaultDocuments, loadChecklist]);

  useEffect(() => {
    if (!compareNotice) return;
    const t = setTimeout(() => setCompareNotice(''), 3200);
    return () => clearTimeout(t);
  }, [compareNotice]);

  const appliedIds = useMemo(
    () => new Set(applications.map((a) => a.scholarshipId)),
    [applications]
  );

  const matchById = useMemo(() => {
    const map = new Map<string, StudentMatchEntry>();
    for (const m of matches) {
      map.set(m.scholarship.id, m);
    }
    return map;
  }, [matches]);

  const eligibilityMap = useMemo(() => {
    const map = new Map<string, EligibilityResult>();
    for (const m of matches) {
      map.set(m.scholarship.id, m.eligibility);
    }
    return map;
  }, [matches]);

  const readinessMap = useMemo(() => {
    const map = new Map<string, ScholarshipDocumentReadiness>();
    for (const m of matches) {
      map.set(m.scholarship.id, m.documentReadiness);
    }
    return map;
  }, [matches]);

  const completion = useMemo(() => calculateProfileCompletion(profile), [profile]);
  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );
  const eligibleCount = useMemo(
    () => matches.filter((m) => m.eligibility.status === 'Eligible').length,
    [matches]
  );
  const verifyCount = useMemo(
    () => matches.filter((m) => m.eligibility.status === 'Needs Verification').length,
    [matches]
  );

  const avgDocReadiness = useMemo(() => {
    const active = matches.filter((m) => m.eligibility.status !== 'Not Eligible');
    if (active.length === 0) return 0;
    const sum = active.reduce((acc, m) => acc + m.documentReadiness.percent, 0);
    return Math.round(sum / active.length);
  }, [matches]);

  const upcomingDeadlines = useMemo(() => {
    return matches
      .map((m) => m.scholarship)
      .filter((s) => s.applicationStatus !== 'Closed')
      .sort((a, b) => {
        if (a.deadline && b.deadline) return a.deadline.localeCompare(b.deadline);
        if (a.deadline) return -1;
        if (b.deadline) return 1;
        return a.title.localeCompare(b.title);
      })
      .slice(0, 4);
  }, [matches]);

  const recommendedMatches = useMemo(() => {
    const rank = (status: EligibilityStatus) =>
      status === 'Eligible' ? 0 : status === 'Needs Verification' ? 1 : 2;
    return [...matches]
      .filter((m) => m.eligibility.status !== 'Not Eligible')
      .sort((a, b) => {
        const diff = rank(a.eligibility.status) - rank(b.eligibility.status);
        if (diff !== 0) return diff;
        return b.eligibility.matchScore - a.eligibility.matchScore;
      })
      .slice(0, 3);
  }, [matches]);

  const applicationPipeline = useMemo(() => {
    const total = applications.length;
    const stages = [
      { key: 'Submitted', label: 'Submitted', barClass: 'bg-[#52645C]' },
      { key: 'Under Review', label: 'Under Review', barClass: 'bg-[#D6B66A]' },
      { key: 'Approved', label: 'Approved', barClass: 'bg-[#145C45]' },
      { key: 'Rejected', label: 'Rejected', barClass: 'bg-[#8C3B32]' },
    ] as const;
    return stages.map((stage) => {
      const count = applications.filter((a) => a.status === stage.key).length;
      return {
        ...stage,
        count,
        percent: total > 0 ? Math.round((count / total) * 100) : 0,
      };
    });
  }, [applications]);

  const handleToggleChecklistKey = async (key: string) => {
    const prev = readyDocKeys;
    const next = prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key];
    setReadyDocKeys(next);
    setChecklistSaving(true);
    try {
      await api.updateDocumentsChecklist(next);
      await loadMatches();
    } catch {
      setReadyDocKeys(prev);
    } finally {
      setChecklistSaving(false);
    }
  };

  const handleToggleCompare = async (scholarship: Scholarship) => {
    const exists = compareIds.includes(scholarship.id);
    if (!exists && compareIds.length >= 4) {
      setCompareNotice('You can compare up to 4 scholarships at a time. Remove one first.');
      return;
    }
    const prev = compareIds;
    const next = exists
      ? prev.filter((id) => id !== scholarship.id)
      : [...prev, scholarship.id];
    setCompareIds(next);
    setCompareNotice(
      exists
        ? `Removed "${scholarship.title.slice(0, 38)}…" from comparison.`
        : `Added to comparison (${next.length}/4).`
    );
    try {
      await api.updateCompareList(next);
    } catch {
      setCompareIds(prev);
      setCompareNotice('Unable to update comparison list.');
    }
  };

  const handleClearCompare = async () => {
    const prev = compareIds;
    setCompareIds([]);
    try {
      await api.updateCompareList([]);
    } catch {
      setCompareIds(prev);
    }
  };

  const handleReplaceCompareIds = async (ids: string[]) => {
    const unique = Array.from(new Set(ids)).slice(0, 4);
    const prev = compareIds;
    setCompareIds(unique);
    try {
      await api.updateCompareList(unique);
      setCompareNotice(`Loaded ${unique.length} eligible scholarships for comparison.`);
    } catch {
      setCompareIds(prev);
      setCompareNotice('Unable to update comparison list.');
    }
  };

  const openDetailPage = (scholarshipId: string) => {
    if (section !== 'detail') {
      setPreviousSection(section);
    }
    setDetailScholarshipId(scholarshipId);
    setSection('detail');
    setSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileFeedback(null);

    if (formFullName.trim().length < 2) {
      setProfileFeedback({ type: 'err', text: 'Full name must be at least 2 characters.' });
      return;
    }
    const pct = formPercentage.trim() === '' ? null : Number(formPercentage);
    if (pct !== null && (Number.isNaN(pct) || pct < 0 || pct > 100)) {
      setProfileFeedback({
        type: 'err',
        text: 'Academic percentage must be between 0 and 100.',
      });
      return;
    }
    const inc = formIncome.trim() === '' ? null : Number(formIncome);
    if (inc !== null && (Number.isNaN(inc) || inc < 0)) {
      setProfileFeedback({ type: 'err', text: 'Family annual income must be 0 or higher.' });
      return;
    }

    setProfileSaving(true);
    try {
      const res = await api.updateProfile({
        fullName: formFullName.trim(),
        phone: formPhone.trim(),
        state: formState,
        district: formDistrict.trim(),
        collegeName: formCollege.trim(),
        course: formCourse,
        educationLevel: formLevel,
        currentYear: formYear.trim(),
        academicPercentage: pct,
        familyAnnualIncome: inc,
        category: formCategory,
        institutionType: formInstType,
      });
      onProfileUpdated(res.user, res.profile);
      setProfileFeedback({
        type: 'ok',
        text: 'Profile saved. Your eligibility results and alternative recommendations have been updated.',
      });
    } catch (err) {
      setProfileFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to save profile.',
      });
    } finally {
      setProfileSaving(false);
    }
  };

  const handleDownload = async (docId: string, name: string) => {
    setDownloadError('');
    try {
      await api.downloadDocument(docId, name);
    } catch (err) {
      setDownloadError(err instanceof Error ? err.message : 'Could not download file.');
    }
  };

  const navItems: Array<{
    id: StudentSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'matches', label: 'Eligibility Results', icon: BadgeCheck, count: eligibleCount },
    { id: 'explorer', label: 'Explore Scholarships', icon: Compass },
    { id: 'compare', label: 'Compare Scholarships', icon: GitCompare, count: compareIds.length },
    { id: 'vault', label: 'My Documents', icon: FolderOpen, count: vaultDocs.length },
    { id: 'documents', label: 'Document Readiness', icon: FileCheck2 },
    { id: 'deadlines', label: 'Deadline Tracker', icon: CalendarClock },
    { id: 'saved', label: 'Saved', icon: Bookmark, count: savedScholarships.length },
    { id: 'applications', label: 'Applications', icon: FileText, count: applications.length },
    { id: 'profile', label: 'My Profile', icon: User },
    { id: 'notifications', label: 'Notifications', icon: Bell, count: unreadCount },
  ];

  const selectSection = (next: StudentSection) => {
    setSection(next);
    setSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const activeDetailEntry = detailScholarshipId ? matchById.get(detailScholarshipId) : null;

  return (
    <div className="min-h-screen bg-[#F4F0E6] flex">
      {/* Mobile sidebar backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-[#24332D]/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-[#145C45] text-[#F4F0E6] flex flex-col transition-transform duration-200 lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-white/15">
          <button
            type="button"
            onClick={onGoHome}
            className="inline-flex items-center gap-2.5 text-left"
          >
            <BrandMark className="w-7 h-7" />
            <span className="font-display text-lg font-semibold tracking-tight text-white">
              Scholora
            </span>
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

        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Student menu">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              section === item.id || (section === 'detail' && previousSection === item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectSection(item.id)}
                className={`w-full flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white text-[#145C45]'
                    : 'text-[#DCE5DF] hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="inline-flex items-center gap-2.5 truncate">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.count !== undefined && item.count > 0 && (
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      active ? 'text-[#145C45]' : 'text-[#D6B66A]'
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
            className="w-full flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-sm text-[#DCE5DF] hover:bg-white/10 hover:text-white transition-colors"
          >
            <Home className="w-4 h-4" />
            <span>Back to home</span>
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-sm text-[#DCE5DF] hover:bg-white/10 hover:text-white transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Log out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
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
            <div className="min-w-0">
              <p className="text-xs text-[#52645C] truncate">Student Portal</p>
              <p className="font-display text-sm font-semibold text-[#24332D] truncate">
                {section === 'detail'
                  ? 'Scholarship Details'
                  : navItems.find((i) => i.id === section)?.label}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {compareIds.length > 0 && section !== 'compare' && (
              <button
                type="button"
                onClick={() => selectSection('compare')}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-[#145C45] bg-[#EDF5F1] px-3 py-1.5 text-xs font-semibold text-[#145C45] hover:bg-[#145C45] hover:text-white transition-colors whitespace-nowrap"
              >
                <GitCompare className="w-3.5 h-3.5" />
                <span>Compare ({compareIds.length})</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => selectSection('notifications')}
              aria-label="Notifications"
              className="relative p-2 rounded-xl border border-[#DDD5C4] bg-white text-[#24332D] hover:bg-[#ECE6D8] transition-colors"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#145C45] text-[10px] font-semibold text-white flex items-center justify-center tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => selectSection('profile')}
              className="hidden sm:inline-flex items-center gap-2 rounded-xl border border-[#DDD5C4] bg-white px-3 py-1.5 text-sm font-medium text-[#24332D] hover:bg-[#ECE6D8] transition-colors"
            >
              <User className="w-4 h-4 text-[#145C45]" />
              <span className="truncate max-w-[140px]">{user.fullName}</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-5 sm:p-8 max-w-6xl w-full mx-auto space-y-8 pb-24">
          {compareNotice && (
            <div className="rounded-xl bg-[#EDF5F1] border border-[#C3DEC9] px-4 py-2.5 text-xs font-medium text-[#145C45]">
              {compareNotice}
            </div>
          )}

          {/* OVERVIEW */}
          {section === 'overview' && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className="space-y-7"
            >
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#24332D]">
                    Welcome back, {user.fullName.split(' ')[0]}
                  </h1>
                  <p className="mt-1 text-sm text-[#52645C]">
                    Track verified eligibility results, document readiness, comparisons, and
                    official portal deadlines in one workspace.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="emeraldOutline"
                    onClick={() => {
                      setMatchInitialFilter('All');
                      selectSection('matches');
                    }}
                  >
                    Eligibility results
                  </Button>
                  <Button type="button" onClick={() => selectSection('explorer')}>
                    Explore scholarships
                  </Button>
                </div>
              </div>

              {/* Dual Progress Indicators: Profile & Document Readiness */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <Card className="p-6 space-y-3 hover:border-[#145C45]/50 transition-all duration-200">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display text-base font-semibold text-[#24332D]">
                        Profile Completion
                      </h2>
                      <p className="text-xs text-[#52645C]">
                        {completion.percent === 100
                          ? 'Complete for full rule-based eligibility checks.'
                          : `${completion.missingFields.length} field(s) remaining for accurate matching`}
                      </p>
                    </div>
                    <span className="font-mono text-2xl font-semibold text-[#145C45] tabular-nums">
                      {completion.percent}%
                    </span>
                  </div>
                  <Progress
                    value={completion.percent}
                    aria-label={`Profile completion ${completion.percent}%`}
                    indicatorClassName="bg-[#145C45]"
                  />
                  <button
                    type="button"
                    onClick={() => selectSection('profile')}
                    className="text-xs font-semibold text-[#145C45] hover:underline"
                  >
                    {completion.percent === 100 ? 'Review profile →' : 'Complete profile →'}
                  </button>
                </Card>

                <Card className="p-6 space-y-3 hover:border-[#38A581]/60 transition-all duration-200">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display text-base font-semibold text-[#24332D]">
                        Average Document Readiness
                      </h2>
                      <p className="text-xs text-[#52645C]">
                        Across your eligible and pending official scholarship schemes
                      </p>
                    </div>
                    <span className="font-mono text-2xl font-semibold text-[#38A581] tabular-nums">
                      {avgDocReadiness}%
                    </span>
                  </div>
                  <Progress
                    value={avgDocReadiness}
                    aria-label={`Average document readiness ${avgDocReadiness}%`}
                    indicatorClassName="bg-[#38A581]"
                  />
                  <button
                    type="button"
                    onClick={() => selectSection('documents')}
                    className="text-xs font-semibold text-[#145C45] hover:underline"
                  >
                    Update document checklist →
                  </button>
                </Card>
              </div>

              {/* Summary KPI Grid */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <Card className="p-5 hover:-translate-y-0.5 transition-all duration-200">
                  <p className="text-xs text-[#52645C]">Verified Schemes</p>
                  <p className="mt-2 font-mono text-3xl font-semibold text-[#24332D] tabular-nums">
                    {matches.length}
                  </p>
                  <p className="mt-1 text-xs text-[#52645C]">From official portals</p>
                </Card>
                <button
                  type="button"
                  onClick={() => {
                    setMatchInitialFilter('Eligible');
                    selectSection('matches');
                  }}
                  className="card-surface rounded-2xl p-5 text-left hover:-translate-y-0.5 hover:border-[#145C45] hover:shadow-md transition-all duration-200 cursor-pointer"
                >
                  <p className="text-xs text-[#52645C]">Matching Profile</p>
                  <p className="mt-2 font-mono text-3xl font-semibold text-[#145C45] tabular-nums">
                    {eligibleCount}
                  </p>
                  <p className="mt-1 text-xs text-[#8A691E]">
                    +{verifyCount} needs verification
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => selectSection('saved')}
                  className="card-surface rounded-2xl p-5 text-left hover:-translate-y-0.5 hover:border-[#145C45] hover:shadow-md transition-all duration-200 cursor-pointer"
                >
                  <p className="text-xs text-[#52645C]">Saved Scholarships</p>
                  <p className="mt-2 font-mono text-3xl font-semibold text-[#24332D] tabular-nums">
                    {savedScholarships.length}
                  </p>
                  <p className="mt-1 text-xs text-[#52645C]">Reminders active</p>
                </button>
                <button
                  type="button"
                  onClick={() => selectSection('applications')}
                  className="card-surface rounded-2xl p-5 text-left hover:-translate-y-0.5 hover:border-[#145C45] hover:shadow-md transition-all duration-200 cursor-pointer"
                >
                  <p className="text-xs text-[#52645C]">Tracked Apps</p>
                  <p className="mt-2 font-mono text-3xl font-semibold text-[#24332D] tabular-nums">
                    {applications.length}
                  </p>
                  <p className="mt-1 text-xs text-[#52645C]">Application records</p>
                </button>
              </div>

              {/* Recommended Scholarships For You */}
              <Card className="p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-lg font-semibold text-[#24332D]">
                      Recommended Scholarships For You
                    </h2>
                    <p className="text-xs text-[#52645C] mt-0.5">
                      Top verified matches ranked by your profile eligibility and score.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMatchInitialFilter('All');
                      selectSection('matches');
                    }}
                    className="text-xs font-semibold text-[#145C45] hover:underline self-start sm:self-auto"
                  >
                    View all matches →
                  </button>
                </div>

                {matchesLoading ? (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {[1, 2, 3].map((i) => (
                      <div
                        key={i}
                        className="rounded-xl border border-[#ECE6D8] bg-[#FAF8F3] p-4 space-y-3"
                      >
                        <Skeleton className="h-3.5 w-24" />
                        <Skeleton className="h-5 w-full" />
                        <Skeleton className="h-3.5 w-2/3" />
                        <Skeleton className="h-2 w-full" />
                        <div className="flex gap-2 pt-2">
                          <Skeleton className="h-8 flex-1" />
                          <Skeleton className="h-8 flex-1" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : recommendedMatches.length === 0 ? (
                  <div className="rounded-xl border border-[#ECE6D8] bg-[#FAF8F3] p-6 text-center space-y-2">
                    <p className="text-sm font-medium text-[#24332D]">
                      Complete your student profile to unlock tailored recommendations.
                    </p>
                    <Button
                      type="button"
                      variant="emeraldOutline"
                      size="sm"
                      onClick={() => selectSection('profile')}
                    >
                      Complete profile
                    </Button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {recommendedMatches.map((entry, idx) => {
                      const sch = entry.scholarship;
                      const isSaved = savedIds.has(sch.id);
                      const isCompared = compareIds.includes(sch.id);
                      const validUrl = Boolean(sch.officialUrl && isValidHttpUrl(sch.officialUrl));
                      return (
                        <motion.div
                          key={sch.id}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.25, delay: idx * 0.05 }}
                          className="flex flex-col justify-between rounded-xl border border-[#E3DCCD] bg-[#FAF8F3]/70 p-4 hover:border-[#145C45] hover:bg-white transition-all duration-200"
                        >
                          <div className="space-y-2.5">
                            <div className="flex items-start justify-between gap-2">
                              <EligibilityStatusText status={entry.eligibility.status} />
                              <span className="font-mono text-xs font-semibold text-[#145C45] tabular-nums">
                                {entry.eligibility.matchScore}% match
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => openDetailPage(sch.id)}
                              className="text-left font-display text-sm font-semibold text-[#24332D] hover:text-[#145C45] leading-snug line-clamp-2"
                            >
                              {sch.title}
                            </button>
                            <p className="text-xs text-[#52645C] truncate">{sch.provider}</p>
                            <Progress
                              value={entry.eligibility.matchScore}
                              className="h-1.5"
                              aria-label={`${entry.eligibility.matchScore}% eligibility match`}
                              indicatorClassName={
                                entry.eligibility.status === 'Eligible'
                                  ? 'bg-[#145C45]'
                                  : 'bg-[#D6B66A]'
                              }
                            />
                            <div className="flex items-center justify-between text-xs text-[#52645C] pt-1 tabular-nums">
                              <span className="font-medium text-[#24332D]">
                                {sch.amount > 0
                                  ? formatCurrency(sch.amount, sch.currency)
                                  : 'Fee waiver'}
                              </span>
                              <span>{getDisplayDeadline(sch)}</span>
                            </div>
                          </div>

                          <div className="mt-4 pt-3 border-t border-[#ECE6D8] flex items-center justify-between gap-1.5">
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => onToggleSave(sch)}
                                aria-label={isSaved ? 'Remove bookmark' : 'Save scholarship'}
                                className={`p-1.5 rounded-lg border transition-colors ${
                                  isSaved
                                    ? 'border-[#145C45] bg-[#EDF5F1] text-[#145C45]'
                                    : 'border-[#DDD5C4] bg-white text-[#52645C] hover:text-[#145C45]'
                                }`}
                              >
                                <Bookmark
                                  className="w-3.5 h-3.5"
                                  fill={isSaved ? 'currentColor' : 'none'}
                                />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleCompare(sch)}
                                aria-label={
                                  isCompared ? 'Remove from comparison' : 'Add to comparison'
                                }
                                className={`p-1.5 rounded-lg border transition-colors ${
                                  isCompared
                                    ? 'border-[#145C45] bg-[#EDF5F1] text-[#145C45]'
                                    : 'border-[#DDD5C4] bg-white text-[#52645C] hover:text-[#145C45]'
                                }`}
                              >
                                <GitCompare className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => openDetailPage(sch.id)}
                                className="h-8 px-2.5 text-xs"
                              >
                                Details
                              </Button>
                              {validUrl && (
                                <a
                                  href={sch.officialUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 h-8 px-2.5 rounded-xl bg-[#145C45] text-white text-xs font-semibold hover:bg-[#0E4332] transition-colors whitespace-nowrap"
                                >
                                  Apply Now
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              )}
                            </div>
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>
                )}
              </Card>

              {/* Recharts Dashboard Visualizations */}
              <DashboardCharts
                matches={matches}
                onSelectEligibility={(status) => {
                  setMatchInitialFilter(status);
                  selectSection('matches');
                }}
              />

              {/* Application Progress Pipeline */}
              <Card className="p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base font-semibold text-[#24332D]">
                      Application Progress Pipeline
                    </h2>
                    <p className="text-xs text-[#52645C] mt-0.5">
                      Live status breakdown across your {applications.length} tracked official
                      application{applications.length === 1 ? '' : 's'}.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => selectSection('applications')}
                    className="text-xs font-semibold text-[#145C45] hover:underline self-start sm:self-auto"
                  >
                    Manage applications →
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {applicationPipeline.map((stage) => (
                    <div
                      key={stage.key}
                      className="rounded-xl border border-[#ECE6D8] bg-[#FAF8F3] p-4 space-y-2.5"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-xs font-medium text-[#52645C]">{stage.label}</span>
                        <span className="font-mono text-lg font-semibold text-[#24332D] tabular-nums">
                          {stage.count}
                        </span>
                      </div>
                      <Progress
                        value={stage.percent}
                        className="h-2"
                        aria-label={`${stage.label}: ${stage.count} (${stage.percent}%)`}
                        indicatorClassName={stage.barClass}
                      />
                      <p className="text-[11px] text-[#52645C] tabular-nums">
                        {stage.percent}% of tracked apps
                      </p>
                    </div>
                  ))}
                </div>
              </Card>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Upcoming Deadlines */}
                <div className="card-surface rounded-2xl p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="font-display text-base font-semibold text-[#24332D]">
                      Deadline Tracker Preview
                    </h2>
                    <button
                      type="button"
                      onClick={() => selectSection('deadlines')}
                      className="text-xs font-semibold text-[#145C45] hover:underline"
                    >
                      Open tracker
                    </button>
                  </div>
                  <ul className="divide-y divide-[#ECE6D8]">
                    {upcomingDeadlines.map((sch) => {
                      const hasDate = Boolean(
                        sch.deadline && /^\d{4}-\d{2}-\d{2}$/.test(sch.deadline)
                      );
                      const days = hasDate ? daysUntilDeadline(sch.deadline) : 9999;
                      return (
                        <li
                          key={sch.id}
                          className="py-3.5 flex items-start justify-between gap-4"
                        >
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => openDetailPage(sch.id)}
                              className="text-sm font-semibold text-[#24332D] hover:text-[#145C45] text-left truncate block max-w-full"
                            >
                              {sch.title}
                            </button>
                            <p className="text-xs text-[#52645C] mt-0.5 tabular-nums">
                              {sch.amount > 0
                                ? formatCurrency(sch.amount, sch.currency)
                                : 'Fee waiver'}{' '}
                              · Deadline: {getDisplayDeadline(sch)}
                            </p>
                          </div>
                          <span
                            className={`text-xs font-semibold whitespace-nowrap tabular-nums ${
                              hasDate && days <= 14 ? 'text-[#8C3B32]' : 'text-[#52645C]'
                            }`}
                          >
                            {hasDate
                              ? days === 0
                                ? 'Today'
                                : `${days}d left`
                              : sch.applicationStatus}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                {/* Recent Notifications */}
                <div className="card-surface rounded-2xl p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="font-display text-base font-semibold text-[#24332D]">
                      Recent Notifications
                    </h2>
                    <button
                      type="button"
                      onClick={() => selectSection('notifications')}
                      className="text-xs font-semibold text-[#145C45] hover:underline"
                    >
                      Notification centre
                    </button>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="text-sm text-[#52645C] py-6">
                      No notifications yet. Application updates and deadline alerts will appear
                      here.
                    </p>
                  ) : (
                    <ul className="divide-y divide-[#ECE6D8]">
                      {notifications.slice(0, 4).map((note) => (
                        <li key={note.id} className="py-3.5">
                          <div className="flex items-start justify-between gap-3">
                            <p
                              className={`text-sm ${
                                note.isRead
                                  ? 'text-[#52645C] font-medium'
                                  : 'text-[#24332D] font-semibold'
                              }`}
                            >
                              {note.title}
                            </p>
                            {!note.isRead && (
                              <span className="text-[11px] font-semibold text-[#145C45] shrink-0">
                                New
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-xs text-[#52645C] leading-relaxed">
                            {note.message}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </motion.div>
          )}

          {/* ELIGIBILITY RESULTS */}
          {section === 'matches' && (
            <EligibilityResultView
              matches={matches}
              loading={matchesLoading}
              error={matchesError}
              profilePercent={completion.percent}
              savedIds={savedIds}
              appliedIds={appliedIds}
              compareIds={compareIds}
              initialFilter={matchInitialFilter}
              onViewDetails={(entry) => openDetailPage(entry.scholarship.id)}
              onToggleSave={onToggleSave}
              onToggleCompare={handleToggleCompare}
              onApply={onApply}
              onGoToProfile={() => selectSection('profile')}
              onGoToDocuments={() => selectSection('documents')}
            />
          )}

          {/* EXPLORER */}
          {section === 'explorer' && (
            <ScholarshipExplorer
              savedIds={savedIds}
              appliedIds={appliedIds}
              compareIds={compareIds}
              eligibilityMap={eligibilityMap}
              readinessMap={readinessMap}
              onViewDetails={(sch) => openDetailPage(sch.id)}
              onToggleSave={onToggleSave}
              onToggleCompare={handleToggleCompare}
              onApply={onApply}
            />
          )}

          {/* COMPARE */}
          {section === 'compare' && (
            <ScholarshipCompare
              matches={matches}
              compareIds={compareIds}
              onToggleCompare={handleToggleCompare}
              onReplaceCompareIds={handleReplaceCompareIds}
              onClearCompare={handleClearCompare}
              onViewDetails={(entry) => openDetailPage(entry.scholarship.id)}
              onGoToProfile={() => selectSection('profile')}
              onGoToMatches={() => {
                setMatchInitialFilter('All');
                selectSection('matches');
              }}
              onGoToDocuments={() => selectSection('vault')}
            />
          )}

          {/* MY DOCUMENTS (SECURE UPLOAD VAULT) */}
          {section === 'vault' && (
            <MyDocuments
              documents={vaultDocs}
              loading={vaultLoading}
              error={vaultError}
              matches={matches}
              onDocumentsChanged={handleVaultDocumentsChanged}
              onViewScholarship={(id) => openDetailPage(id)}
            />
          )}

          {/* DOCUMENT READINESS */}
          {section === 'documents' && (
            <DocumentReadiness
              matches={matches}
              readyKeys={readyDocKeys}
              uploadedLabels={uploadedDocLabels}
              saving={checklistSaving}
              onToggleKey={handleToggleChecklistKey}
              onViewDetails={(entry) => openDetailPage(entry.scholarship.id)}
              onOpenMyDocuments={() => selectSection('vault')}
            />
          )}

          {/* DEADLINE TRACKER */}
          {section === 'deadlines' && (
            <DeadlineTracker
              deadlines={deadlines}
              loading={deadlinesLoading}
              error={deadlinesError}
              onViewScholarship={(sch) => openDetailPage(sch.id)}
              onToggleSave={onToggleSave}
            />
          )}

          {/* FULL SCHOLARSHIP DETAIL PAGE */}
          {section === 'detail' && activeDetailEntry && (
            <ScholarshipDetailPage
              scholarship={activeDetailEntry.scholarship}
              eligibility={activeDetailEntry.eligibility}
              documentReadiness={activeDetailEntry.documentReadiness}
              alternatives={activeDetailEntry.alternatives}
              isSaved={savedIds.has(activeDetailEntry.scholarship.id)}
              hasApplied={appliedIds.has(activeDetailEntry.scholarship.id)}
              isCompared={compareIds.includes(activeDetailEntry.scholarship.id)}
              onBack={() => selectSection(previousSection)}
              onToggleSave={onToggleSave}
              onToggleCompare={handleToggleCompare}
              onApply={onApply}
              onToggleChecklistDoc={handleToggleChecklistKey}
              onSelectAlternative={(id) => openDetailPage(id)}
            />
          )}

          {/* SAVED */}
          {section === 'saved' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#24332D]">
                  Saved Scholarships
                </h1>
                <p className="mt-1 text-sm text-[#52645C]">
                  Bookmarks trigger reminders when officially announced deadlines come within 14
                  days.
                </p>
              </div>
              {savedScholarships.length === 0 ? (
                <div className="card-surface rounded-2xl p-10 text-center">
                  <h2 className="font-display text-lg font-semibold text-[#24332D]">
                    No saved scholarships yet
                  </h2>
                  <p className="mt-1 text-sm text-[#52645C]">
                    Browse Explore Scholarships and bookmark opportunities you want to track.
                  </p>
                  <button
                    type="button"
                    onClick={() => selectSection('explorer')}
                    className="mt-5 rounded-xl bg-[#145C45] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0E4332]"
                  >
                    Browse scholarships
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {savedScholarships.map((sch) => {
                    const isCompared = compareIds.includes(sch.id);
                    return (
                      <article
                        key={sch.id}
                        className="card-surface rounded-2xl p-6 flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-3">
                            <p className="text-xs text-[#52645C]">
                              {sch.providerType} · {sch.scope}
                            </p>
                            {eligibilityMap.has(sch.id) && (
                              <EligibilityStatusText
                                status={eligibilityMap.get(sch.id)!.status}
                              />
                            )}
                          </div>
                          <h3 className="mt-2 font-display text-lg font-semibold text-[#24332D]">
                            {sch.title}
                          </h3>
                          <p className="text-sm text-[#52645C]">{sch.provider}</p>
                          <p className="mt-3 font-mono text-sm font-semibold text-[#145C45] tabular-nums">
                            {sch.amount > 0
                              ? formatCurrency(sch.amount, sch.currency)
                              : 'Fee waiver'}{' '}
                            · Due {getDisplayDeadline(sch)}
                          </p>
                        </div>
                        <div className="mt-5 pt-4 border-t border-[#ECE6D8] flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openDetailPage(sch.id)}
                            className="rounded-xl border border-[#DDD5C4] px-3.5 py-2 text-xs font-semibold text-[#24332D] hover:bg-[#F4F0E6]"
                          >
                            Details
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleCompare(sch)}
                            className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                              isCompared
                                ? 'border-[#145C45] bg-[#EDF5F1] text-[#145C45]'
                                : 'border-[#DDD5C4] text-[#24332D] hover:bg-[#F4F0E6]'
                            }`}
                          >
                            {isCompared ? 'In Compare' : 'Compare'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleSave(sch)}
                            className="rounded-xl border border-[#DDD5C4] px-3.5 py-2 text-xs font-semibold text-[#8C3B32] hover:bg-[#FDF2F2]"
                          >
                            Remove
                          </button>
                          {sch.officialUrl && isValidHttpUrl(sch.officialUrl) && (
                            <a
                              href={sch.officialUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="ml-auto inline-flex items-center gap-1.5 rounded-xl bg-[#145C45] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0E4332]"
                            >
                              <span>Apply Now</span>
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* APPLICATIONS */}
          {section === 'applications' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#24332D]">
                  My Applications
                </h1>
                <p className="mt-1 text-sm text-[#52645C]">
                  Track submission history, reviewer notes, and securely download uploaded
                  documents.
                </p>
              </div>

              {downloadError && (
                <div className="rounded-xl bg-[#FDF2F2] border border-[#F1C5C5] px-4 py-3 text-sm text-[#8C2B2B]">
                  {downloadError}
                </div>
              )}

              {applicationFeedback && (
                <div
                  role={applicationFeedback.type === 'err' ? 'alert' : 'status'}
                  className={`rounded-xl border px-4 py-3 text-sm ${
                    applicationFeedback.type === 'ok'
                      ? 'bg-[#EDF5F1] border-[#C3DEC9] text-[#145C45]'
                      : 'bg-[#FDF2F2] border-[#F1C5C5] text-[#8C2B2B]'
                  }`}
                >
                  {applicationFeedback.text}
                </div>
              )}

              {applications.length === 0 ? (
                <div className="card-surface rounded-2xl p-10 text-center">
                  <h2 className="font-display text-lg font-semibold text-[#24332D]">
                    No applications tracked yet
                  </h2>
                  <p className="mt-1 text-sm text-[#52645C]">
                    Apply on an official scholarship portal and record your progress here.
                  </p>
                  <button
                    type="button"
                    onClick={() => selectSection('matches')}
                    className="mt-5 rounded-xl bg-[#145C45] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0E4332]"
                  >
                    View eligibility results
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {applications.map((app) => (
                    <article key={app.id} className="card-surface rounded-2xl p-6 space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div>
                          <p className="text-xs text-[#52645C] tabular-nums">
                            Submitted {formatDate(app.submittedAt)} · Last updated{' '}
                            {formatDate(app.updatedAt)}
                          </p>
                          <h3 className="mt-1 font-display text-lg font-semibold text-[#24332D]">
                            {app.scholarship?.title || 'Scholarship Application'}
                          </h3>
                          <p className="text-sm text-[#52645C]">
                            {app.scholarship?.provider}
                          </p>
                        </div>
                        <div className="flex flex-col sm:items-end gap-2 shrink-0">
                          <ApplicationStatusText status={app.status} />
                          <Button
                            type="button"
                            variant="emeraldOutline"
                            size="sm"
                            onClick={() => openOfficialStatusModal(app)}
                          >
                            Update from Official Portal
                          </Button>
                        </div>
                      </div>

                      <p className="text-sm leading-relaxed text-[#52645C]">
                        {app.statementOfPurpose}
                      </p>

                      <div className="grid sm:grid-cols-2 gap-4 text-xs pt-3 border-t border-[#ECE6D8]">
                        <div>
                          <span className="text-[#52645C]">Submitted marks: </span>
                          <span className="font-mono font-semibold text-[#24332D] tabular-nums">
                            {app.academicPercentageSnapshot}%
                          </span>
                        </div>
                        <div>
                          <span className="text-[#52645C]">Declared annual income: </span>
                          <span className="font-mono font-semibold text-[#24332D] tabular-nums">
                            {formatCurrency(app.familyIncomeSnapshot)}
                          </span>
                        </div>
                      </div>

                      {app.reviewerNotes && (
                        <div className="rounded-xl bg-[#F4F0E6] border border-[#E3DCCD] px-4 py-3 text-sm text-[#24332D]">
                          <p className="text-xs font-semibold text-[#145C45] mb-1">
                            Reviewer Note
                          </p>
                          <p>{app.reviewerNotes}</p>
                        </div>
                      )}

                      {app.documents && app.documents.length > 0 && (
                        <div className="pt-3 border-t border-[#ECE6D8]">
                          <p className="text-xs font-semibold text-[#24332D] mb-2">
                            Attached Documents ({app.documents.length})
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {app.documents.map((doc) => (
                              <button
                                key={doc.id}
                                type="button"
                                onClick={() => handleDownload(doc.id, doc.originalName)}
                                className="inline-flex items-center gap-2 rounded-lg border border-[#DDD5C4] bg-[#FAF8F3] px-3 py-1.5 text-xs font-medium text-[#24332D] hover:bg-[#ECE6D8] transition-colors"
                              >
                                <Download className="w-3.5 h-3.5 text-[#145C45]" />
                                <span>{doc.label}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* PROFILE */}
          {section === 'profile' && (
            <div className="space-y-6 max-w-3xl">
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#24332D]">
                  Student Profile
                </h1>
                <p className="mt-1 text-sm text-[#52645C]">
                  Keep your academic and family income details accurate for reliable rule-based
                  eligibility checks.
                </p>
              </div>

              <form
                onSubmit={handleProfileSubmit}
                className="card-surface rounded-2xl p-6 sm:p-8 space-y-5"
              >
                {profileFeedback && (
                  <div
                    className={`rounded-xl px-4 py-3 text-sm border ${
                      profileFeedback.type === 'ok'
                        ? 'bg-[#EDF5F1] border-[#C3DEC9] text-[#145C45]'
                        : 'bg-[#FDF2F2] border-[#F1C5C5] text-[#8C2B2B]'
                    }`}
                  >
                    {profileFeedback.text}
                  </div>
                )}

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-[#24332D] mb-1.5">
                      Full name
                    </label>
                    <input
                      type="text"
                      value={formFullName}
                      onChange={(e) => setFormFullName(e.target.value)}
                      className="w-full rounded-xl border border-[#DDD5C4] px-3.5 py-2.5 text-sm focus:border-[#145C45] focus:outline-none"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[#24332D] mb-1.5">
                      Email address
                    </label>
                    <input
                      type="email"
                      value={user.email}
                      disabled
                      className="w-full rounded-xl border border-[#E3DCCD] bg-[#F4F0E6] px-3.5 py-2.5 text-sm text-[#52645C]"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-[#24332D] mb-1.5">
                      Phone number
                    </label>
                    <input
                      type="tel"
                      value={formPhone}
                      onChange={(e) => setFormPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="w-full rounded-xl border border-[#DDD5C4] px-3.5 py-2.5 text-sm focus:border-[#145C45] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[#24332D] mb-1.5">
                      Category (for eligibility)
                    </label>
                    <select
                      value={formCategory}
                      onChange={(e) => setFormCategory(e.target.value)}
                      className="w-full rounded-xl border border-[#DDD5C4] bg-white px-3.5 py-2.5 text-sm focus:border-[#145C45] focus:outline-none"
                    >
                      <option value="">Select category</option>
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-[#24332D] mb-1.5">
                      State
                    </label>
                    <select
                      value={formState}
                      onChange={(e) => setFormState(e.target.value)}
                      className="w-full rounded-xl border border-[#DDD5C4] bg-white px-3.5 py-2.5 text-sm focus:border-[#145C45] focus:outline-none"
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
                    <label className="block text-sm font-medium text-[#24332D] mb-1.5">
                      District
                    </label>
                    <input
                      type="text"
                      value={formDistrict}
                      onChange={(e) => setFormDistrict(e.target.value)}
                      placeholder="e.g. Chennai"
                      className="w-full rounded-xl border border-[#DDD5C4] px-3.5 py-2.5 text-sm focus:border-[#145C45] focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-sm font-medium text-[#24332D] mb-1.5">
                      College / Institution name
                    </label>
                    <input
                      type="text"
                      value={formCollege}
                      onChange={(e) => setFormCollege(e.target.value)}
                      placeholder="e.g. Government College of Engineering"
                      className="w-full rounded-xl border border-[#DDD5C4] px-3.5 py-2.5 text-sm focus:border-[#145C45] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-[#24332D] mb-1.5">
                      Institution type
                    </label>
                    <select
                      value={formInstType}
                      onChange={(e) => setFormInstType(e.target.value as InstitutionType | '')}
                      className="w-full rounded-xl border border-[#DDD5C4] bg-white px-3.5 py-2.5 text-sm focus:border-[#145C45] focus:outline-none"
                    >
                      <option value="">Select institution type</option>
                      {INSTITUTION_TYPES.map((it) => (
                        <option key={it} value={it}>
                          {it}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-[#24332D] mb-1.5">
                      Education level
                    </label>
                    <select
                      value={formLevel}
                      onChange={(e) =>
                        setFormLevel(e.target.value as StudentProfile['educationLevel'])
                      }
                      className="w-full rounded-xl border border-[#DDD5C4] bg-white px-3.5 py-2.5 text-sm focus:border-[#145C45] focus:outline-none"
                    >
                      <option value="">Select level</option>
                      {EDUCATION_LEVELS.map((lvl) => (
                        <option key={lvl} value={lvl}>
                          {lvl}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-[#24332D] mb-1.5">
                      Course / Stream
                    </label>
                    <select
                      value={formCourse}
                      onChange={(e) => setFormCourse(e.target.value)}
                      className="w-full rounded-xl border border-[#DDD5C4] bg-white px-3.5 py-2.5 text-sm focus:border-[#145C45] focus:outline-none"
                    >
                      <option value="">Select course</option>
                      {COURSES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-[#24332D] mb-1.5">
                      Current year
                    </label>
                    <input
                      type="text"
                      value={formYear}
                      onChange={(e) => setFormYear(e.target.value)}
                      placeholder="e.g. 2nd Year"
                      className="w-full rounded-xl border border-[#DDD5C4] px-3.5 py-2.5 text-sm focus:border-[#145C45] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-[#24332D] mb-1.5">
                      Academic marks / percentage (%)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min={0}
                      max={100}
                      value={formPercentage}
                      onChange={(e) => setFormPercentage(e.target.value)}
                      placeholder="e.g. 82.5"
                      className="w-full rounded-xl border border-[#DDD5C4] px-3.5 py-2.5 text-sm font-mono tabular-nums focus:border-[#145C45] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-[#24332D] mb-1.5">
                      Family annual income (INR)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={formIncome}
                      onChange={(e) => setFormIncome(e.target.value)}
                      placeholder="e.g. 300000"
                      className="w-full rounded-xl border border-[#DDD5C4] px-3.5 py-2.5 text-sm font-mono tabular-nums focus:border-[#145C45] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-[#E3DCCD] flex items-center justify-end gap-3">
                  <button
                    type="submit"
                    disabled={profileSaving}
                    className="rounded-xl bg-[#145C45] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#0E4332] disabled:opacity-60 transition-colors"
                  >
                    {profileSaving ? 'Saving…' : 'Save profile'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* NOTIFICATIONS */}
          {section === 'notifications' && (
            <div className="space-y-6 max-w-3xl">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                  <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#24332D]">
                    Notifications
                  </h1>
                  <p className="mt-1 text-sm text-[#52645C]">
                    Application updates, deadline reminders, and newly added scholarships.
                  </p>
                </div>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={onMarkAllRead}
                    className="rounded-xl border border-[#DDD5C4] bg-white px-4 py-2 text-xs font-semibold text-[#145C45] hover:bg-[#ECE6D8] whitespace-nowrap self-start sm:self-auto"
                  >
                    Mark all read
                  </button>
                )}
              </div>

              {notifications.length === 0 ? (
                <div className="card-surface rounded-2xl p-10 text-center text-sm text-[#52645C]">
                  You have no notifications yet.
                </div>
              ) : (
                <div className="card-surface rounded-2xl divide-y divide-[#ECE6D8]">
                  {notifications.map((note) => (
                    <div
                      key={note.id}
                      className={`p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-3 ${
                        note.isRead ? 'bg-white' : 'bg-[#F4FAF7]'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-xs text-[#52645C]">
                          <span className="capitalize">
                            {note.type.replace(/_/g, ' ')}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{formatDate(note.createdAt)}</span>
                        </div>
                        <h3 className="font-display text-sm font-semibold text-[#24332D]">
                          {note.title}
                        </h3>
                        <p className="text-sm text-[#52645C] leading-relaxed">
                          {note.message}
                        </p>
                      </div>
                      {!note.isRead && (
                        <button
                          type="button"
                          onClick={() => onMarkRead(note.id)}
                          className="text-xs font-semibold text-[#145C45] hover:underline whitespace-nowrap self-start shrink-0"
                        >
                          Mark read
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
              <EmailPreferencesCard
                preferences={emailPrefs}
                saving={emailPrefsSaving}
                onSave={handleSaveEmailPrefs}
              />

              <EmailDeliveryHistory
                records={emailHistory}
                loading={emailHistoryLoading}
                providerStatus={emailProviderStatus}
                showRecipient={true}
                onRetry={async (id) => {
                  await api.retryStudentEmailNotification(id);
                  await loadEmailHistory();
                }}
              />
            </div>
          )}
        </main>
      </div>

      {/* Update Official Portal Status Dialog */}
      <Dialog
        open={Boolean(statusModalApp)}
        onOpenChange={(open) => {
          if (!open) setStatusModalApp(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-lg font-semibold text-[#24332D]">
              Update Status from Official Portal
            </DialogTitle>
            <DialogDescription className="text-xs text-[#52645C] leading-relaxed">
              Only record statuses confirmed on the official scholarship portal. Scholora never
              sends approval or rejection emails based on eligibility predictions.
            </DialogDescription>
          </DialogHeader>

          {statusModalApp && (
            <form onSubmit={handleSaveOfficialStatus} className="space-y-4 pt-2">
              <div className="rounded-xl bg-[#FAF8F3] border border-[#ECE6D8] px-4 py-3 text-xs">
                <p className="font-display font-semibold text-[#24332D]">
                  {statusModalApp.scholarship?.title || 'Scholarship Application'}
                </p>
                <p className="text-[#52645C] mt-0.5">{statusModalApp.scholarship?.provider}</p>
              </div>

              <div>
                <label
                  htmlFor="official-status-select"
                  className="block text-xs font-semibold text-[#24332D] mb-1.5"
                >
                  Confirmed Official Status
                </label>
                <select
                  id="official-status-select"
                  value={officialStatusChoice}
                  onChange={(e) => setOfficialStatusChoice(e.target.value as ApplicationStatus)}
                  className="w-full rounded-xl border border-[#DDD5C4] bg-white px-3.5 py-2.5 text-sm text-[#24332D] focus:border-[#145C45] focus:outline-none"
                >
                  <option value="Submitted">Submitted</option>
                  <option value="Under Review">Under Review</option>
                  <option value="Approved">Approved</option>
                  <option value="Rejected">Rejected</option>
                </select>
                {(officialStatusChoice === 'Approved' || officialStatusChoice === 'Rejected') && (
                  <p className="mt-1.5 text-xs text-[#52645C]">
                    Saving a new <strong>{officialStatusChoice}</strong> status triggers an
                    automated email to <strong>{user.email}</strong> (unless disabled in your email
                    preferences or already sent).
                  </p>
                )}
              </div>

              <label className="flex items-start gap-2.5 rounded-xl border border-[#E3DCCD] bg-[#FAF8F3] p-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={officialPortalConfirmed}
                  onChange={(e) => setOfficialPortalConfirmed(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-[#DDD5C4] text-[#145C45] focus:ring-[#145C45]"
                />
                <span className="text-xs text-[#24332D] leading-relaxed">
                  I confirm this status matches the official scholarship portal.
                </span>
              </label>

              {officialStatusError && (
                <div
                  role="alert"
                  className="rounded-xl bg-[#FDF2F2] border border-[#F1C5C5] px-3.5 py-2.5 text-xs text-[#8C2B2B]"
                >
                  {officialStatusError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setStatusModalApp(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={officialStatusSaving}>
                  {officialStatusSaving ? 'Saving…' : 'Save Official Status'}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Floating Comparison Bar */}
      <AnimatePresence>
        {compareIds.length > 0 && section !== 'compare' && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="fixed bottom-5 left-1/2 -translate-x-1/2 lg:left-[calc(50%+8rem)] z-30 flex items-center gap-3 rounded-2xl bg-[#145C45] text-white px-5 py-3 shadow-xl border border-[#0E4332]"
          >
            <GitCompare className="w-4 h-4 text-[#D6B66A] shrink-0" />
            <span className="text-xs sm:text-sm font-medium whitespace-nowrap tabular-nums">
              {compareIds.length} scholarship{compareIds.length === 1 ? '' : 's'} selected to
              compare
            </span>
            <button
              type="button"
              onClick={() => selectSection('compare')}
              className="rounded-xl bg-white px-3.5 py-1.5 text-xs font-semibold text-[#145C45] hover:bg-[#F4F0E6] whitespace-nowrap"
            >
              Compare now
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
