import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  Bell,
  Bookmark,
  CalendarClock,
  CheckCircle2,
  Clock,
  ExternalLink,
  XCircle,
} from 'lucide-react';
import type { DeadlineBuckets, Scholarship } from '../lib/types.ts';
import { formatDate, getDisplayDeadline, isValidHttpUrl } from '../lib/types.ts';
import { ScholarshipStatusText } from './StatusText.tsx';
import { Skeleton } from './ui/skeleton.tsx';

type DeadlineTab = 'reminders' | 'upcoming' | 'unannounced' | 'expired';

interface DeadlineTrackerProps {
  deadlines: DeadlineBuckets | null;
  loading: boolean;
  error: string;
  onViewScholarship: (scholarship: Scholarship) => void;
  onToggleSave: (scholarship: Scholarship) => void;
}

export function DeadlineTracker({
  deadlines,
  loading,
  error,
  onViewScholarship,
  onToggleSave,
}: DeadlineTrackerProps) {
  const [tab, setTab] = useState<DeadlineTab>('reminders');

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <div className="grid sm:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }

  if (error || !deadlines) {
    return (
      <div className="rounded-xl bg-[#FDF2F2] border border-[#F1C5C5] px-5 py-4 text-sm text-[#8C2B2B]">
        {error || 'Unable to load deadline tracker right now.'}
      </div>
    );
  }

  const tabs: Array<{ id: DeadlineTab; label: string; count: number }> = [
    { id: 'reminders', label: 'Saved Reminders', count: deadlines.savedReminders.length },
    { id: 'upcoming', label: 'Upcoming Announced', count: deadlines.upcoming.length },
    { id: 'unannounced', label: 'Cycle Not Announced', count: deadlines.unannounced.length },
    { id: 'expired', label: 'Expired / Closed', count: deadlines.expired.length },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#24332D]">
          Deadline Tracker
        </h1>
        <p className="mt-1 text-sm text-[#52645C]">
          Monitor officially announced upcoming deadlines, saved scholarship reminders,
          unannounced cycle alerts, and expired schemes. No fabricated deadlines are ever shown.
        </p>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {tabs.map((item, idx) => {
          const active = tab === item.id;
          return (
            <motion.button
              key={item.id}
              type="button"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24, delay: idx * 0.04 }}
              onClick={() => setTab(item.id)}
              className={`card-surface rounded-2xl p-5 text-left transition-all ${
                active ? 'border-[#145C45] ring-2 ring-[#145C45]/15' : 'hover:border-[#145C45]'
              }`}
            >
              <p className="text-xs text-[#52645C]">{item.label}</p>
              <p className="mt-2 font-mono text-3xl font-semibold text-[#24332D] tabular-nums">
                {item.count}
              </p>
            </motion.button>
          );
        })}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#ECE6D8] w-fit">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap tabular-nums ${
              tab === item.id
                ? 'bg-white text-[#145C45] shadow-xs'
                : 'text-[#52645C] hover:text-[#24332D]'
            }`}
          >
            {item.label} ({item.count})
          </button>
        ))}
      </div>

      {/* Saved Reminders */}
      {tab === 'reminders' && (
        <section className="card-surface rounded-2xl divide-y divide-[#ECE6D8]">
          {deadlines.savedReminders.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <Bell className="w-8 h-8 text-[#38A581] mx-auto" />
              <h2 className="font-display text-base font-semibold text-[#24332D]">
                No saved scholarship reminders yet
              </h2>
              <p className="text-sm text-[#52645C] max-w-md mx-auto">
                Bookmark scholarships in Explore or Eligibility Results to track reminders and
                official cycle alerts here.
              </p>
            </div>
          ) : (
            deadlines.savedReminders.map((rem) => {
              const valid = Boolean(
                rem.scholarship.officialUrl && isValidHttpUrl(rem.scholarship.officialUrl)
              );
              return (
                <div
                  key={rem.scholarship.id}
                  className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      {rem.urgency === 'urgent' && (
                        <span className="inline-flex items-center gap-1 font-semibold text-[#8C3B32]">
                          <AlertCircle className="w-3.5 h-3.5" />
                          Urgent
                        </span>
                      )}
                      {rem.urgency === 'upcoming' && (
                        <span className="inline-flex items-center gap-1 font-semibold text-[#145C45]">
                          <Clock className="w-3.5 h-3.5" />
                          Upcoming
                        </span>
                      )}
                      {rem.urgency === 'check_portal' && (
                        <span className="inline-flex items-center gap-1 font-semibold text-[#8A691E]">
                          <CalendarClock className="w-3.5 h-3.5" />
                          Check Official Portal
                        </span>
                      )}
                      {rem.urgency === 'closed' && (
                        <span className="inline-flex items-center gap-1 font-semibold text-[#52645C]">
                          <XCircle className="w-3.5 h-3.5" />
                          Closed
                        </span>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="text-[#52645C] tabular-nums">
                        Last Date: {getDisplayDeadline(rem.scholarship)}
                      </span>
                      {rem.hasApplied && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 font-semibold text-[#145C45]">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Tracked
                          </span>
                        </>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onViewScholarship(rem.scholarship)}
                      className="font-display text-base font-semibold text-[#24332D] hover:text-[#145C45] text-left block"
                    >
                      {rem.scholarship.title}
                    </button>
                    <p className="text-xs text-[#52645C]">{rem.message}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onToggleSave(rem.scholarship)}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#DDD5C4] px-3 py-2 text-xs font-medium text-[#52645C] hover:text-[#8C3B32]"
                    >
                      <Bookmark className="w-3.5 h-3.5" />
                      Remove
                    </button>
                    {valid && (
                      <a
                        href={rem.scholarship.officialUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#145C45] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0E4332]"
                      >
                        <span>Apply Now</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </section>
      )}

      {/* Upcoming Announced */}
      {tab === 'upcoming' && (
        <section className="card-surface rounded-2xl divide-y divide-[#ECE6D8]">
          {deadlines.upcoming.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <CalendarClock className="w-8 h-8 text-[#D6B66A] mx-auto" />
              <h2 className="font-display text-base font-semibold text-[#24332D]">
                No officially announced future deadlines right now
              </h2>
              <p className="text-sm text-[#52645C] max-w-md mx-auto">
                Scholora never invents unverified closing dates. View the “Cycle Not Announced”
                tab to open official portals directly and check new notifications.
              </p>
              <button
                type="button"
                onClick={() => setTab('unannounced')}
                className="mt-2 rounded-xl bg-[#145C45] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0E4332]"
              >
                View unannounced schemes
              </button>
            </div>
          ) : (
            deadlines.upcoming.map((item) => {
              const valid = Boolean(
                item.scholarship.officialUrl && isValidHttpUrl(item.scholarship.officialUrl)
              );
              return (
                <div
                  key={item.scholarship.id}
                  className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={`font-semibold tabular-nums ${
                          item.daysLeft <= 14 ? 'text-[#8C3B32]' : 'text-[#145C45]'
                        }`}
                      >
                        {item.daysLeft === 0 ? 'Closes Today' : `${item.daysLeft} days left`}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#52645C] tabular-nums">
                        {formatDate(item.scholarship.deadline)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onViewScholarship(item.scholarship)}
                      className="font-display text-base font-semibold text-[#24332D] hover:text-[#145C45] text-left block"
                    >
                      {item.scholarship.title}
                    </button>
                    <p className="text-xs text-[#52645C]">{item.scholarship.provider}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {valid && (
                      <a
                        href={item.scholarship.officialUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#145C45] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0E4332]"
                      >
                        <span>Apply Now</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </section>
      )}

      {/* Unannounced */}
      {tab === 'unannounced' && (
        <section className="card-surface rounded-2xl divide-y divide-[#ECE6D8]">
          {deadlines.unannounced.map((item) => {
            const valid = Boolean(
              item.scholarship.officialUrl && isValidHttpUrl(item.scholarship.officialUrl)
            );
            return (
              <div
                key={item.scholarship.id}
                className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <ScholarshipStatusText status={item.scholarship.applicationStatus} />
                    <span aria-hidden="true">·</span>
                    <span className="text-[#52645C]">
                      Last Date: <strong className="text-[#24332D]">Not announced</strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#52645C] tabular-nums">
                      Verified {formatDate(item.scholarship.lastVerifiedDate)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onViewScholarship(item.scholarship)}
                    className="font-display text-base font-semibold text-[#24332D] hover:text-[#145C45] text-left block"
                  >
                    {item.scholarship.title}
                  </button>
                  <p className="text-xs text-[#52645C]">{item.scholarship.provider}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleSave(item.scholarship)}
                    className="rounded-xl border border-[#DDD5C4] px-3 py-2 text-xs font-medium text-[#24332D] hover:bg-[#F4F0E6]"
                  >
                    {item.isSaved ? 'Saved' : 'Save'}
                  </button>
                  {valid && (
                    <a
                      href={item.scholarship.officialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#145C45] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0E4332]"
                    >
                      <span>Check Portal</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* Expired / Closed */}
      {tab === 'expired' && (
        <section className="card-surface rounded-2xl divide-y divide-[#ECE6D8]">
          {deadlines.expired.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-[#38A581] mx-auto" />
              <h2 className="font-display text-base font-semibold text-[#24332D]">
                No expired scholarships in the verified directory
              </h2>
              <p className="text-sm text-[#52645C]">
                Any scheme marked Closed or past its announced deadline will appear here for
                reference.
              </p>
            </div>
          ) : (
            deadlines.expired.map((item) => (
              <div
                key={item.scholarship.id}
                className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 opacity-85"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#8C3B32]">
                    <span className="font-semibold">Closed / Expired</span>
                    {item.daysAgo !== null && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{item.daysAgo} days ago</span>
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onViewScholarship(item.scholarship)}
                    className="font-display text-base font-semibold text-[#24332D] hover:text-[#145C45] text-left block"
                  >
                    {item.scholarship.title}
                  </button>
                  <p className="text-xs text-[#52645C]">{item.scholarship.provider}</p>
                </div>
                <ScholarshipStatusText status={item.scholarship.applicationStatus} />
              </div>
            ))
          )}
        </section>
      )}
    </div>
  );
}
