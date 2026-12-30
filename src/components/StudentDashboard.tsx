import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BadgeCheck,
  Bell,
  Bookmark,
  CheckCircle2,
  Compass,
  Download,
  ExternalLink,
  FileText,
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
  EligibilityResult,
  EligibilityStatus,
  InstitutionType,
  SafeUser,
  Scholarship,
  StudentProfile,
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
import { ScholarshipExplorer } from './ScholarshipExplorer.tsx';
import { ApplicationStatusText, EligibilityStatusText } from './StatusText.tsx';

type StudentSection =
  | 'overview'
  | 'matches'
  | 'explorer'
  | 'saved'
  | 'applications'
  | 'profile'
  | 'notifications';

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
  onViewDetails,
  onToggleSave,
  onApply,
  onMarkRead,
  onMarkAllRead,
  onGoHome,
  onLogout,
}: StudentDashboardProps) {
  const [section, setSection] = useState<StudentSection>(initialSection);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  const [matches, setMatches] = useState<
    Array<{ scholarship: Scholarship; eligibility: EligibilityResult }>
  >([]);
  const [matchesLoading, setMatchesLoading] = useState(true);
  const [matchesError, setMatchesError] = useState('');
  const [matchFilter, setMatchFilter] = useState<EligibilityStatus | 'All'>('Eligible');
  const [downloadError, setDownloadError] = useState('');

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

  useEffect(() => {
    let active = true;
    setMatchesLoading(true);
    setMatchesError('');
    api
      .getMatches()
      .then((res) => {
        if (active) setMatches(res.matches);
      })
      .catch((err) => {
        if (active) {
          setMatchesError(
            err instanceof Error ? err.message : 'Unable to compute eligibility matches.'
          );
        }
      })
      .finally(() => {
        if (active) setMatchesLoading(false);
      });
    return () => {
      active = false;
    };
  }, [profile, refreshKey]);

  const appliedIds = useMemo(
    () => new Set(applications.map((a) => a.scholarshipId)),
    [applications]
  );

  const eligibilityMap = useMemo(() => {
    const map = new Map<string, EligibilityResult>();
    for (const m of matches) {
      map.set(m.scholarship.id, m.eligibility);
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
  const potentialCount = useMemo(
    () => matches.filter((m) => m.eligibility.status === 'Potentially Eligible').length,
    [matches]
  );
  const notEligibleCount = useMemo(
    () => matches.filter((m) => m.eligibility.status === 'Not Eligible').length,
    [matches]
  );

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

  const filteredMatches = useMemo(() => {
    if (matchFilter === 'All') return matches;
    return matches.filter((m) => m.eligibility.status === matchFilter);
  }, [matches, matchFilter]);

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
        text: 'Profile saved. Your eligibility matches have been refreshed.',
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
    { id: 'matches', label: 'Eligibility Match', icon: BadgeCheck, count: eligibleCount },
    { id: 'explorer', label: 'Explore Scholarships', icon: Compass },
    { id: 'saved', label: 'Saved', icon: Bookmark, count: savedScholarships.length },
    { id: 'applications', label: 'Applications', icon: FileText, count: applications.length },
    { id: 'profile', label: 'My Profile', icon: User },
    { id: 'notifications', label: 'Notifications', icon: Bell, count: unreadCount },
  ];

  const selectSection = (next: StudentSection) => {
    setSection(next);
    setSidebarOpen(false);
  };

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
            const active = section === item.id;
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
                {navItems.find((i) => i.id === section)?.label}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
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

        <main className="flex-1 p-5 sm:p-8 max-w-6xl w-full mx-auto space-y-8">
          {/* OVERVIEW */}
          {section === 'overview' && (
            <>
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#24332D]">
                    Welcome back, {user.fullName.split(' ')[0]}
                  </h1>
                  <p className="mt-1 text-sm text-[#52645C]">
                    Track your profile completion, eligible scholarships, upcoming deadlines, and
                    application updates.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => selectSection('explorer')}
                  className="self-start sm:self-auto rounded-xl bg-[#145C45] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0E4332] transition-colors whitespace-nowrap"
                >
                  Explore scholarships
                </button>
              </div>

              {/* Profile Completion Card */}
              <div className="card-surface rounded-2xl p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
                  <div>
                    <h2 className="font-display text-base font-semibold text-[#24332D]">
                      Profile Completion
                    </h2>
                    <p className="text-xs text-[#52645C]">
                      {completion.percent === 100
                        ? 'Your profile is complete for full rule-based eligibility checks.'
                        : `${completion.missingFields.length} field(s) remaining for accurate matching: ${completion.missingFields.slice(0, 4).join(', ')}${completion.missingFields.length > 4 ? '…' : ''}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="font-mono text-2xl font-semibold text-[#145C45] tabular-nums">
                      {completion.percent}%
                    </span>
                    <button
                      type="button"
                      onClick={() => selectSection('profile')}
                      className="rounded-xl border border-[#145C45] px-3.5 py-2 text-xs font-semibold text-[#145C45] hover:bg-[#145C45] hover:text-white transition-colors whitespace-nowrap"
                    >
                      {completion.percent === 100 ? 'Edit profile' : 'Complete profile'}
                    </button>
                  </div>
                </div>
                <div className="h-2.5 w-full rounded-full bg-[#ECE6D8] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#145C45] transition-all duration-300"
                    style={{ width: `${completion.percent}%` }}
                  />
                </div>
              </div>

              {/* Summary KPI Grid */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="card-surface rounded-2xl p-5">
                  <p className="text-xs text-[#52645C]">Total Available</p>
                  <p className="mt-2 font-mono text-3xl font-semibold text-[#24332D] tabular-nums">
                    {matches.length}
                  </p>
                  <p className="mt-1 text-xs text-[#52645C]">Sample scholarships open</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMatchFilter('Eligible');
                    selectSection('matches');
                  }}
                  className="card-surface rounded-2xl p-5 text-left hover:border-[#145C45] transition-colors"
                >
                  <p className="text-xs text-[#52645C]">Matching Profile</p>
                  <p className="mt-2 font-mono text-3xl font-semibold text-[#145C45] tabular-nums">
                    {eligibleCount}
                  </p>
                  <p className="mt-1 text-xs text-[#145C45]">
                    +{potentialCount} potentially eligible
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => selectSection('saved')}
                  className="card-surface rounded-2xl p-5 text-left hover:border-[#145C45] transition-colors"
                >
                  <p className="text-xs text-[#52645C]">Saved Scholarships</p>
                  <p className="mt-2 font-mono text-3xl font-semibold text-[#24332D] tabular-nums">
                    {savedScholarships.length}
                  </p>
                  <p className="mt-1 text-xs text-[#52645C]">Bookmarked to review</p>
                </button>
                <button
                  type="button"
                  onClick={() => selectSection('applications')}
                  className="card-surface rounded-2xl p-5 text-left hover:border-[#145C45] transition-colors"
                >
                  <p className="text-xs text-[#52645C]">Applied</p>
                  <p className="mt-2 font-mono text-3xl font-semibold text-[#24332D] tabular-nums">
                    {applications.length}
                  </p>
                  <p className="mt-1 text-xs text-[#52645C]">Submitted applications</p>
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Upcoming Deadlines */}
                <div className="card-surface rounded-2xl p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="font-display text-base font-semibold text-[#24332D]">
                      Upcoming Deadlines
                    </h2>
                    <button
                      type="button"
                      onClick={() => selectSection('explorer')}
                      className="text-xs font-semibold text-[#145C45] hover:underline"
                    >
                      View all
                    </button>
                  </div>
                  <ul className="divide-y divide-[#ECE6D8]">
                    {upcomingDeadlines.map((sch) => {
                      const hasDate = Boolean(sch.deadline && /^\d{4}-\d{2}-\d{2}$/.test(sch.deadline));
                      const days = hasDate ? daysUntilDeadline(sch.deadline) : 9999;
                      return (
                        <li
                          key={sch.id}
                          className="py-3.5 flex items-start justify-between gap-4"
                        >
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() =>
                                onViewDetails(sch, eligibilityMap.get(sch.id))
                              }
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
                              hasDate && days <= 14 ? 'text-[#8A691E]' : 'text-[#52645C]'
                            }`}
                          >
                            {hasDate ? (days === 0 ? 'Today' : `${days}d left`) : sch.applicationStatus}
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
            </>
          )}

          {/* SMART ELIGIBILITY MATCHING */}
          {section === 'matches' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#24332D]">
                  Smart Eligibility Matching
                </h1>
                <p className="mt-1 text-sm text-[#52645C]">
                  Deterministic rule-based comparison between your profile and each sample
                  scholarship’s criteria. Eligibility matching is guidance only and{' '}
                  <strong className="font-semibold text-[#24332D]">
                    never guarantees scholarship approval
                  </strong>
                  .
                </p>
              </div>

              {completion.percent < 100 && (
                <div className="rounded-2xl bg-[#FAF4E4] border border-[#E5D3A3] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-sm text-[#5C4512]">
                    Your profile is <strong className="tabular-nums">{completion.percent}%</strong>{' '}
                    complete. Fill out missing fields to move Potentially Eligible awards into
                    clear results.
                  </div>
                  <button
                    type="button"
                    onClick={() => selectSection('profile')}
                    className="rounded-xl bg-[#145C45] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0E4332] whitespace-nowrap shrink-0"
                  >
                    Update profile
                  </button>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#ECE6D8] w-fit">
                {(
                  [
                    ['Eligible', eligibleCount],
                    ['Potentially Eligible', potentialCount],
                    ['Not Eligible', notEligibleCount],
                    ['All', matches.length],
                  ] as const
                ).map(([label, count]) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setMatchFilter(label)}
                    className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap tabular-nums ${
                      matchFilter === label
                        ? 'bg-white text-[#145C45] shadow-xs'
                        : 'text-[#52645C] hover:text-[#24332D]'
                    }`}
                  >
                    {label} ({count})
                  </button>
                ))}
              </div>

              {matchesError && (
                <div className="rounded-xl bg-[#FDF2F2] border border-[#F1C5C5] px-4 py-3 text-sm text-[#8C2B2B]">
                  {matchesError}
                </div>
              )}

              {matchesLoading ? (
                <div className="space-y-4">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="card-surface rounded-2xl h-36 animate-pulse" />
                  ))}
                </div>
              ) : filteredMatches.length === 0 ? (
                <div className="card-surface rounded-2xl p-10 text-center">
                  <p className="font-display text-base font-semibold text-[#24332D]">
                    No scholarships in “{matchFilter}”
                  </p>
                  <p className="mt-1 text-sm text-[#52645C]">
                    Switch tabs above or update your academic and income details in My Profile.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredMatches.map(({ scholarship, eligibility }) => {
                    const isApplied = appliedIds.has(scholarship.id);
                    const isSaved = savedIds.has(scholarship.id);
                    return (
                      <article
                        key={scholarship.id}
                        className="card-surface rounded-2xl p-6 space-y-4"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-2 text-xs text-[#52645C]">
                              <span>{scholarship.providerType}</span>
                              <span aria-hidden="true">·</span>
                              <span>
                                {scholarship.scope === 'State' && scholarship.targetState
                                  ? scholarship.targetState
                                  : 'National'}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono text-[#145C45] font-semibold tabular-nums">
                                {scholarship.amount > 0
                                  ? formatCurrency(scholarship.amount, scholarship.currency)
                                  : 'Fee waiver'}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">
                                Deadline: {getDisplayDeadline(scholarship)}
                              </span>
                            </div>
                            <h3 className="mt-1.5 font-display text-lg font-semibold text-[#24332D]">
                              {scholarship.title}
                            </h3>
                            <p className="text-xs text-[#52645C]">{scholarship.provider}</p>
                          </div>
                          <EligibilityStatusText status={eligibility.status} />
                        </div>

                        <div className="grid md:grid-cols-2 gap-4 pt-3 border-t border-[#ECE6D8] text-xs">
                          <div>
                            <p className="font-semibold text-[#24332D] mb-1.5">
                              Matched Criteria ({eligibility.matchedReasons.length})
                            </p>
                            {eligibility.matchedReasons.length === 0 ? (
                              <p className="text-[#52645C]">No criteria verified yet.</p>
                            ) : (
                              <ul className="space-y-1">
                                {eligibility.matchedReasons.map((r) => (
                                  <li
                                    key={r}
                                    className="flex items-start gap-1.5 text-[#145C45]"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                                    <span>{r}</span>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>

                          <div>
                            {eligibility.unmetReasons.length > 0 && (
                              <div className="mb-3">
                                <p className="font-semibold text-[#8C3B32] mb-1.5">
                                  Not Matching ({eligibility.unmetReasons.length})
                                </p>
                                <ul className="space-y-1">
                                  {eligibility.unmetReasons.map((r) => (
                                    <li
                                      key={r}
                                      className="flex items-start gap-1.5 text-[#8C3B32]"
                                    >
                                      <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                                      <span>{r}</span>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}
                            {eligibility.missingProfileFields.length > 0 && (
                              <div>
                                <p className="font-semibold text-[#8A691E] mb-1">
                                  Missing Profile Info
                                </p>
                                <p className="text-[#52645C]">
                                  {eligibility.missingProfileFields.join(', ')}
                                </p>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="pt-3 border-t border-[#ECE6D8] flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onViewDetails(scholarship, eligibility)}
                            className="rounded-xl border border-[#DDD5C4] bg-white px-3.5 py-2 text-xs font-semibold text-[#24332D] hover:bg-[#F4F0E6]"
                          >
                            Details
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleSave(scholarship)}
                            className="rounded-xl border border-[#DDD5C4] bg-white px-3.5 py-2 text-xs font-semibold text-[#24332D] hover:bg-[#F4F0E6]"
                          >
                            {isSaved ? 'Saved' : 'Save'}
                          </button>
                          <button
                            type="button"
                            disabled={isApplied}
                            onClick={() => onApply(scholarship)}
                            className="rounded-xl border border-[#145C45] bg-white px-3.5 py-2 text-xs font-semibold text-[#145C45] hover:bg-[#EDF5F1] disabled:opacity-50"
                          >
                            {isApplied ? 'Tracked' : 'Track App'}
                          </button>
                          {scholarship.officialUrl && isValidHttpUrl(scholarship.officialUrl) && (
                            <a
                              href={scholarship.officialUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="ml-auto inline-flex items-center gap-1.5 rounded-xl bg-[#145C45] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0E4332]"
                            >
                              <span>Official Portal</span>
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

          {/* EXPLORER */}
          {section === 'explorer' && (
            <ScholarshipExplorer
              savedIds={savedIds}
              appliedIds={appliedIds}
              eligibilityMap={eligibilityMap}
              onViewDetails={(sch) => onViewDetails(sch, eligibilityMap.get(sch.id))}
              onToggleSave={onToggleSave}
              onApply={onApply}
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
                  Bookmarks trigger automated reminders when officially announced deadlines come
                  within 14 days.
                </p>
              </div>
              {savedScholarships.length === 0 ? (
                <div className="card-surface rounded-2xl p-10 text-center">
                  <h2 className="font-display text-lg font-semibold text-[#24332D]">
                    No saved scholarships yet
                  </h2>
                  <p className="mt-1 text-sm text-[#52645C]">
                    Browse the Scholarship Explorer and bookmark opportunities you want to
                    track.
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
                  {savedScholarships.map((sch) => (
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
                          onClick={() => onViewDetails(sch, eligibilityMap.get(sch.id))}
                          className="rounded-xl border border-[#DDD5C4] px-3.5 py-2 text-xs font-semibold text-[#24332D] hover:bg-[#F4F0E6]"
                        >
                          Details
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleSave(sch)}
                          className="rounded-xl border border-[#DDD5C4] px-3.5 py-2 text-xs font-semibold text-[#8C3B32] hover:bg-[#FDF2F2]"
                        >
                          Remove
                        </button>
                        <button
                          type="button"
                          disabled={appliedIds.has(sch.id)}
                          onClick={() => onApply(sch)}
                          className="rounded-xl border border-[#145C45] bg-white px-3.5 py-2 text-xs font-semibold text-[#145C45] hover:bg-[#EDF5F1] disabled:opacity-50"
                        >
                          {appliedIds.has(sch.id) ? 'Tracked' : 'Track App'}
                        </button>
                        {sch.officialUrl && isValidHttpUrl(sch.officialUrl) && (
                          <a
                            href={sch.officialUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ml-auto inline-flex items-center gap-1.5 rounded-xl bg-[#145C45] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0E4332]"
                          >
                            <span>Official Portal</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    </article>
                  ))}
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

              {applications.length === 0 ? (
                <div className="card-surface rounded-2xl p-10 text-center">
                  <h2 className="font-display text-lg font-semibold text-[#24332D]">
                    No applications submitted yet
                  </h2>
                  <p className="mt-1 text-sm text-[#52645C]">
                    Apply to a scholarship to start tracking your review progress here.
                  </p>
                  <button
                    type="button"
                    onClick={() => selectSection('matches')}
                    className="mt-5 rounded-xl bg-[#145C45] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0E4332]"
                  >
                    View eligible matches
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
                        <ApplicationStatusText status={app.status} />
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
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
