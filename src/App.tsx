import { useCallback, useEffect, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { AuthModal } from './components/AuthModal.tsx';
import { AdminDashboard } from './components/AdminDashboard.tsx';
import { LandingPage, type PublicPage } from './components/LandingPage.tsx';
import { ApplicationModal, ScholarshipDetailsModal } from './components/ScholarshipModals.tsx';
import { StudentDashboard } from './components/StudentDashboard.tsx';
import { api, setAuthToken, type AuthResponse } from './lib/api.ts';
import type {
  AppNotification,
  ApplicationRecord,
  EligibilityResult,
  SafeUser,
  Scholarship,
  StudentProfile,
} from './lib/types.ts';

export default function App() {
  const [view, setView] = useState<'public' | 'dashboard'>('public');
  const [publicPage, setPublicPage] = useState<PublicPage>('home');
  const [dashboardSection, setDashboardSection] = useState<'overview' | 'explorer'>('overview');
  const [user, setUser] = useState<SafeUser | null>(null);
  const [profile, setProfile] = useState<StudentProfile | null>(null);

  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [savedScholarships, setSavedScholarships] = useState<Scholarship[]>([]);
  const [applications, setApplications] = useState<ApplicationRecord[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [refreshKey, setRefreshKey] = useState(0);

  // Modals & toast
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authInitialMode, setAuthInitialMode] = useState<'login' | 'register'>('login');
  const [redirectToExplorerAfterAuth, setRedirectToExplorerAfterAuth] = useState(false);

  const [detailModal, setDetailModal] = useState<{
    scholarship: Scholarship;
    eligibility?: EligibilityResult;
  } | null>(null);
  const [applyModalSch, setApplyModalSch] = useState<Scholarship | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);

  const showToast = useCallback((text: string, tone: 'ok' | 'err' = 'ok') => {
    setToast({ text, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3800);
    return () => clearTimeout(t);
  }, [toast]);

  const loadUserCollections = useCallback(async (activeUser: SafeUser) => {
    try {
      const notes = await api.getNotifications();
      setNotifications(notes.notifications);
      if (activeUser.role === 'student') {
        const [saved, apps] = await Promise.all([api.getSaved(), api.getApplications()]);
        setSavedIds(new Set(saved.savedIds));
        setSavedScholarships(saved.scholarships);
        setApplications(apps.applications);
      }
    } catch {
      // Errors surfaced in respective sections
    }
  }, []);

  const handleAuthSuccess = async (auth: AuthResponse) => {
    setAuthToken(auth.token);
    setUser(auth.user);
    setProfile(auth.profile);
    await loadUserCollections(auth.user);

    if (auth.user.role === 'student' && redirectToExplorerAfterAuth) {
      setDashboardSection('explorer');
    } else {
      setDashboardSection('overview');
    }
    setRedirectToExplorerAfterAuth(false);
    setView('dashboard');
    showToast(`Signed in as ${auth.user.fullName}.`);
  };

  const handleLogout = () => {
    setAuthToken(null);
    setUser(null);
    setProfile(null);
    setSavedIds(new Set());
    setSavedScholarships([]);
    setApplications([]);
    setNotifications([]);
    setPublicPage('home');
    setDashboardSection('overview');
    setView('public');
    showToast('You have been logged out.');
  };

  const handleToggleSave = async (scholarship: Scholarship) => {
    if (!user) {
      setRedirectToExplorerAfterAuth(true);
      setAuthInitialMode('login');
      setAuthModalOpen(true);
      return;
    }
    if (user.role !== 'student') {
      showToast('Saving scholarships is available for student accounts.', 'err');
      return;
    }
    try {
      if (savedIds.has(scholarship.id)) {
        await api.unsaveScholarship(scholarship.id);
        setSavedIds((prev) => {
          const next = new Set(prev);
          next.delete(scholarship.id);
          return next;
        });
        setSavedScholarships((prev) => prev.filter((s) => s.id !== scholarship.id));
        showToast('Removed from saved scholarships.');
      } else {
        await api.saveScholarship(scholarship.id);
        setSavedIds((prev) => new Set(prev).add(scholarship.id));
        setSavedScholarships((prev) => [scholarship, ...prev]);
        const notes = await api.getNotifications();
        setNotifications(notes.notifications);
        showToast(`Saved "${scholarship.title}".`);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update saved list.', 'err');
    }
  };

  const handleApply = (scholarship: Scholarship) => {
    if (!user) {
      setRedirectToExplorerAfterAuth(true);
      setAuthInitialMode('login');
      setAuthModalOpen(true);
      return;
    }
    if (user.role !== 'student') {
      showToast('Switch to a student account to track applications.', 'err');
      return;
    }
    setDetailModal(null);
    setApplyModalSch(scholarship);
  };

  const handleMarkRead = async (id: string) => {
    try {
      await api.markNotificationRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
    } catch {
      showToast('Unable to update notification.', 'err');
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {
      showToast('Unable to mark notifications read.', 'err');
    }
  };

  const appliedIds = new Set(applications.map((a) => a.scholarshipId));

  return (
    <MotionConfig reducedMotion="user">
      {view === 'dashboard' && user?.role === 'student' ? (
        <StudentDashboard
          user={user}
          profile={profile}
          initialSection={dashboardSection}
          savedIds={savedIds}
          savedScholarships={savedScholarships}
          applications={applications}
          notifications={notifications}
          refreshKey={refreshKey}
          onProfileUpdated={(updatedUser, updatedProfile) => {
            setUser(updatedUser);
            setProfile(updatedProfile);
            setRefreshKey((k) => k + 1);
          }}
          onViewDetails={(scholarship, eligibility) =>
            setDetailModal({ scholarship, eligibility })
          }
          onToggleSave={handleToggleSave}
          onApply={handleApply}
          onMarkRead={handleMarkRead}
          onMarkAllRead={handleMarkAllRead}
          onApplicationsChanged={async () => {
            if (user) await loadUserCollections(user);
            setRefreshKey((k) => k + 1);
          }}
          onGoHome={() => {
            setPublicPage('home');
            setView('public');
          }}
          onLogout={handleLogout}
        />
      ) : view === 'dashboard' && user?.role === 'admin' ? (
        <AdminDashboard
          user={user}
          notifications={notifications}
          onMarkRead={handleMarkRead}
          onMarkAllRead={handleMarkAllRead}
          onGoHome={() => {
            setPublicPage('home');
            setView('public');
          }}
          onLogout={handleLogout}
        />
      ) : (
        <LandingPage
          page={publicPage}
          user={user}
          onNavigatePage={setPublicPage}
          onOpenAuth={(mode, toExplorer = false) => {
            setAuthInitialMode(mode);
            setRedirectToExplorerAfterAuth(toExplorer);
            setAuthModalOpen(true);
          }}
          onGoToDashboard={(section = 'overview') => {
            setDashboardSection(section);
            setView('dashboard');
          }}
          onLogout={handleLogout}
        />
      )}

      <AuthModal
        open={authModalOpen}
        initialMode={authInitialMode}
        onClose={() => {
          setAuthModalOpen(false);
          setRedirectToExplorerAfterAuth(false);
        }}
        onSuccess={handleAuthSuccess}
      />

      <ScholarshipDetailsModal
        scholarship={detailModal?.scholarship || null}
        eligibility={detailModal?.eligibility || null}
        isSaved={detailModal ? savedIds.has(detailModal.scholarship.id) : false}
        hasApplied={detailModal ? appliedIds.has(detailModal.scholarship.id) : false}
        onClose={() => setDetailModal(null)}
        onToggleSave={handleToggleSave}
        onApply={handleApply}
      />

      <ApplicationModal
        scholarship={applyModalSch}
        profile={profile}
        onClose={() => setApplyModalSch(null)}
        onSubmitted={async () => {
          if (user) await loadUserCollections(user);
          setRefreshKey((k) => k + 1);
          showToast('Application saved to your tracker.');
        }}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 rounded-xl px-4 py-3 text-sm font-medium shadow-lg border transition-all ${
            toast.tone === 'ok'
              ? 'bg-[#145C45] text-white border-[#0E4332]'
              : 'bg-[#8C2B2B] text-white border-[#6E2020]'
          }`}
        >
          {toast.text}
        </div>
      )}
    </MotionConfig>
  );
}
