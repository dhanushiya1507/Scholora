import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileCheck2,
  GitCompare,
  HelpCircle,
  Info,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type {
  CriterionStatus,
  EligibilityStatus,
  Scholarship,
  StudentMatchEntry,
} from '../lib/types.ts';
import {
  formatCurrency,
  formatDate,
  getDisplayDeadline,
  isValidHttpUrl,
} from '../lib/types.ts';
import { EligibilityStatusText, ScholarshipStatusText } from './StatusText.tsx';
import { ScholarshipCardSkeleton } from './ui/skeleton.tsx';

interface EligibilityResultViewProps {
  matches: StudentMatchEntry[];
  loading: boolean;
  error: string;
  profilePercent: number;
  savedIds: Set<string>;
  appliedIds: Set<string>;
  compareIds: string[];
  initialFilter?: EligibilityStatus | 'All';
  onViewDetails: (entry: StudentMatchEntry) => void;
  onToggleSave: (scholarship: Scholarship) => void;
  onToggleCompare: (scholarship: Scholarship) => void;
  onApply: (scholarship: Scholarship) => void;
  onGoToProfile: () => void;
  onGoToDocuments: () => void;
}

function CriterionBadge({ status }: { status: CriterionStatus }) {
  switch (status) {
    case 'satisfied':
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#145C45] whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          Satisfied
        </span>
      );
    case 'failed':
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#8C3B32] whitespace-nowrap">
          <XCircle className="w-3.5 h-3.5 shrink-0" />
          Not Satisfied
        </span>
      );
    case 'missing':
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#8A691E] whitespace-nowrap">
          <Info className="w-3.5 h-3.5 shrink-0" />
          Missing Info
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#5B4B1A] whitespace-nowrap">
          <HelpCircle className="w-3.5 h-3.5 shrink-0" />
          Verify on Portal
        </span>
      );
  }
}

export function EligibilityResultView({
  matches,
  loading,
  error,
  profilePercent,
  savedIds,
  appliedIds,
  compareIds,
  initialFilter = 'All',
  onViewDetails,
  onToggleSave,
  onToggleCompare,
  onApply,
  onGoToProfile,
  onGoToDocuments,
}: EligibilityResultViewProps) {
  const [filter, setFilter] = useState<EligibilityStatus | 'All'>(initialFilter);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());

  const counts = useMemo(() => {
    let eligible = 0;
    let needsVerification = 0;
    let notEligible = 0;
    for (const m of matches) {
      if (m.eligibility.status === 'Eligible') eligible += 1;
      else if (m.eligibility.status === 'Needs Verification') needsVerification += 1;
      else notEligible += 1;
    }
    return { eligible, needsVerification, notEligible };
  }, [matches]);

  const filtered = useMemo(() => {
    if (filter === 'All') return matches;
    return matches.filter((m) => m.eligibility.status === filter);
  }, [matches, filter]);

  const compareSet = useMemo(() => new Set(compareIds), [compareIds]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#24332D]">
            Eligibility Result Centre
          </h1>
          <p className="mt-1 text-sm text-[#52645C] max-w-3xl">
            Rule-based evaluation comparing your profile against verified scholarship criteria.
            Missing profile details are strictly separated from failed conditions. Results are
            guidance only and{' '}
            <strong className="font-semibold text-[#24332D]">
              never claim official approval
            </strong>
            .
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToProfile}
          className="self-start sm:self-auto rounded-xl border border-[#145C45] bg-white px-4 py-2 text-xs font-semibold text-[#145C45] hover:bg-[#EDF5F1] transition-colors whitespace-nowrap"
        >
          Update Student Profile ({profilePercent}%)
        </button>
      </div>

      {/* 3-State Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {(
          [
            {
              key: 'Eligible' as const,
              title: 'Eligible',
              count: counts.eligible,
              subtitle: 'All verifiable profile criteria satisfied',
              accent: '#145C45',
              bg: 'bg-[#EDF5F1]',
              border: 'border-[#C3DEC9]',
            },
            {
              key: 'Needs Verification' as const,
              title: 'Needs Verification',
              count: counts.needsVerification,
              subtitle: 'Missing profile fields or portal-specific rules',
              accent: '#8A691E',
              bg: 'bg-[#FAF4E4]',
              border: 'border-[#E5D3A3]',
            },
            {
              key: 'Not Eligible' as const,
              title: 'Not Eligible',
              count: counts.notEligible,
              subtitle: 'One or more criteria not met — alternatives included',
              accent: '#8C3B32',
              bg: 'bg-[#FDF2F2]',
              border: 'border-[#F1C5C5]',
            },
          ] as const
        ).map((item, idx) => {
          const share = matches.length > 0 ? Math.round((item.count / matches.length) * 100) : 0;
          const active = filter === item.key;
          return (
            <motion.button
              key={item.key}
              type="button"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, delay: idx * 0.05 }}
              onClick={() => setFilter(active ? 'All' : item.key)}
              className={`rounded-2xl p-5 text-left border transition-all ${item.bg} ${
                active ? 'border-[#145C45] ring-2 ring-[#145C45]/20' : item.border
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold" style={{ color: item.accent }}>
                  {item.title}
                </span>
                <span className="font-mono text-xs text-[#52645C] tabular-nums">{share}%</span>
              </div>
              <p
                className="mt-2 font-mono text-3xl font-semibold tabular-nums"
                style={{ color: item.accent }}
              >
                {item.count}
              </p>
              <p className="mt-1 text-xs text-[#52645C]">{item.subtitle}</p>
              <div className="mt-3 h-1.5 w-full rounded-full bg-white/80 overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${share}%` }}
                  transition={{ duration: 0.5, ease: 'easeOut' }}
                  className="h-full rounded-full"
                  style={{ backgroundColor: item.accent }}
                />
              </div>
            </motion.button>
          );
        })}
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#ECE6D8] w-fit">
        {(
          [
            ['All', matches.length],
            ['Eligible', counts.eligible],
            ['Needs Verification', counts.needsVerification],
            ['Not Eligible', counts.notEligible],
          ] as const
        ).map(([label, count]) => (
          <button
            key={label}
            type="button"
            onClick={() => setFilter(label)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap tabular-nums ${
              filter === label
                ? 'bg-white text-[#145C45] shadow-xs'
                : 'text-[#52645C] hover:text-[#24332D]'
            }`}
          >
            {label} ({count})
          </button>
        ))}
      </div>

      {profilePercent < 100 && (
        <div className="rounded-2xl bg-[#FAF4E4] border border-[#E5D3A3] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm text-[#5C4512]">
            Your student profile is <strong className="tabular-nums">{profilePercent}%</strong>{' '}
            complete. Missing information triggers <strong>Needs Verification</strong> instead of
            marking you ineligible.
          </p>
          <button
            type="button"
            onClick={onGoToProfile}
            className="rounded-xl bg-[#145C45] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0E4332] whitespace-nowrap shrink-0"
          >
            Complete Profile
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-xl bg-[#FDF2F2] border border-[#F1C5C5] px-4 py-3 text-sm text-[#8C2B2B]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <ScholarshipCardSkeleton key={i} />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="card-surface rounded-2xl p-10 text-center space-y-2">
          <CheckCircle2 className="w-8 h-8 text-[#38A581] mx-auto" />
          <h2 className="font-display text-lg font-semibold text-[#24332D]">
            No scholarships in “{filter}”
          </h2>
          <p className="text-sm text-[#52645C] max-w-md mx-auto">
            Try switching filter tabs or updating your academic marks, state, category, and family
            income in My Profile.
          </p>
          <button
            type="button"
            onClick={() => setFilter('All')}
            className="mt-3 rounded-xl border border-[#DDD5C4] bg-white px-4 py-2 text-xs font-semibold text-[#24332D] hover:bg-[#F4F0E6]"
          >
            Show all results
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {filtered.map((entry, idx) => {
            const { scholarship, eligibility, documentReadiness, alternatives } = entry;
            const isExpanded =
              expandedIds.has(scholarship.id) || eligibility.status === 'Not Eligible';
            const isSaved = savedIds.has(scholarship.id);
            const isApplied = appliedIds.has(scholarship.id);
            const isCompared = compareSet.has(scholarship.id);
            const officialValid = Boolean(
              scholarship.officialUrl && isValidHttpUrl(scholarship.officialUrl)
            );
            const borderTone =
              eligibility.status === 'Eligible'
                ? 'border-l-[#145C45]'
                : eligibility.status === 'Needs Verification'
                  ? 'border-l-[#D6B66A]'
                  : 'border-l-[#A84A3E]';

            return (
              <motion.article
                key={scholarship.id}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: Math.min(idx * 0.04, 0.24) }}
                className={`card-surface rounded-2xl p-6 space-y-4 border-l-4 ${borderTone}`}
              >
                {/* Header */}
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#52645C]">
                      <span className="inline-flex items-center gap-1 font-semibold text-[#145C45]">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Verified Source
                      </span>
                      <span aria-hidden="true">·</span>
                      <ScholarshipStatusText status={scholarship.applicationStatus} />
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
                          : 'Fee Waiver'}
                      </span>
                    </div>
                    <h3 className="font-display text-xl font-semibold text-[#24332D] leading-snug">
                      {scholarship.title}
                    </h3>
                    <p className="text-xs text-[#52645C]">
                      {scholarship.provider} · Last Date:{' '}
                      <strong className="text-[#24332D] tabular-nums">
                        {getDisplayDeadline(scholarship)}
                      </strong>{' '}
                      · Verified {formatDate(scholarship.lastVerifiedDate)}
                    </p>
                  </div>

                  <div className="flex md:flex-col items-center md:items-end justify-between gap-2 shrink-0">
                    <EligibilityStatusText status={eligibility.status} />
                    <div className="text-right">
                      <span className="font-mono text-sm font-semibold text-[#24332D] tabular-nums">
                        {eligibility.matchScore}% match
                      </span>
                      <div className="mt-1 w-28 h-1.5 rounded-full bg-[#ECE6D8] overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${eligibility.matchScore}%` }}
                          transition={{ duration: 0.45, ease: 'easeOut' }}
                          className="h-full rounded-full"
                          style={{
                            backgroundColor:
                              eligibility.status === 'Eligible'
                                ? '#145C45'
                                : eligibility.status === 'Needs Verification'
                                  ? '#D6B66A'
                                  : '#A84A3E',
                          }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Quick Summary Strip: Satisfied / Failed / Missing / Doc Readiness */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-[#ECE6D8] text-xs">
                  <div>
                    <p className="text-[#52645C]">Satisfied Rules</p>
                    <p className="mt-0.5 font-mono text-sm font-semibold text-[#145C45] tabular-nums">
                      {eligibility.matchedReasons.length}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#52645C]">Not Satisfied</p>
                    <p className="mt-0.5 font-mono text-sm font-semibold text-[#8C3B32] tabular-nums">
                      {eligibility.unmetReasons.length}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#52645C]">Missing / Verify</p>
                    <p className="mt-0.5 font-mono text-sm font-semibold text-[#8A691E] tabular-nums">
                      {eligibility.missingProfileFields.length +
                        eligibility.verificationNotes.length}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onGoToDocuments}
                    className="text-left hover:opacity-80 transition-opacity"
                  >
                    <p className="text-[#52645C] inline-flex items-center gap-1">
                      <FileCheck2 className="w-3.5 h-3.5 text-[#145C45]" />
                      Document Readiness
                    </p>
                    <p className="mt-0.5 font-mono text-sm font-semibold text-[#24332D] tabular-nums">
                      {documentReadiness.availableCount}/{documentReadiness.totalCount} (
                      {documentReadiness.percent}%)
                    </p>
                  </button>
                </div>

                {/* Primary Reasons Summary */}
                <div className="grid md:grid-cols-2 gap-4 text-xs">
                  {eligibility.matchedReasons.length > 0 && (
                    <div className="space-y-1">
                      <p className="font-semibold text-[#145C45]">Why conditions matched</p>
                      <ul className="space-y-1">
                        {eligibility.matchedReasons.slice(0, 3).map((r) => (
                          <li key={r} className="flex items-start gap-1.5 text-[#24332D]">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#145C45] shrink-0 mt-0.5" />
                            <span>{r}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {(eligibility.unmetReasons.length > 0 ||
                    eligibility.missingProfileFields.length > 0 ||
                    eligibility.verificationNotes.length > 0) && (
                    <div className="space-y-2">
                      {eligibility.unmetReasons.length > 0 && (
                        <div className="space-y-1">
                          <p className="font-semibold text-[#8C3B32]">Failed conditions</p>
                          <ul className="space-y-1">
                            {eligibility.unmetReasons.map((r) => (
                              <li key={r} className="flex items-start gap-1.5 text-[#8C3B32]">
                                <XCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                                <span>{r}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {eligibility.missingProfileFields.length > 0 && (
                        <div className="space-y-1">
                          <p className="font-semibold text-[#8A691E]">
                            Missing profile info (not a failed condition)
                          </p>
                          <p className="text-[#52645C]">
                            {eligibility.missingProfileFields.join(', ')}
                          </p>
                        </div>
                      )}
                      {eligibility.verificationNotes.length > 0 && (
                        <div className="space-y-1">
                          <p className="font-semibold text-[#5B4B1A]">
                            Verify on official portal
                          </p>
                          {eligibility.verificationNotes.map((n) => (
                            <p key={n} className="text-[#52645C]">
                              {n}
                            </p>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Expandable Criterion-by-Criterion Breakdown */}
                <div>
                  <button
                    type="button"
                    onClick={() => toggleExpand(scholarship.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#145C45] hover:underline"
                  >
                    {isExpanded ? (
                      <>
                        <ChevronUp className="w-3.5 h-3.5" />
                        Hide full rule-by-rule breakdown
                      </>
                    ) : (
                      <>
                        <ChevronDown className="w-3.5 h-3.5" />
                        Show full rule-by-rule breakdown ({eligibility.criteriaChecks.length}{' '}
                        checks)
                      </>
                    )}
                  </button>

                  <AnimatePresence initial={false}>
                    {isExpanded && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.22 }}
                        className="overflow-hidden"
                      >
                        <div className="mt-3 overflow-x-auto rounded-xl border border-[#E3DCCD]">
                          <table className="w-full text-left text-xs border-collapse">
                            <thead className="bg-[#FAF8F3] text-[#52645C]">
                              <tr>
                                <th className="py-2.5 px-3 font-semibold">Criterion</th>
                                <th className="py-2.5 px-3 font-semibold">Official Rule</th>
                                <th className="py-2.5 px-3 font-semibold">Your Profile</th>
                                <th className="py-2.5 px-3 font-semibold">Result</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#ECE6D8] bg-white">
                              {eligibility.criteriaChecks.map((check) => (
                                <tr key={check.key}>
                                  <td className="py-2.5 px-3 font-medium text-[#24332D] whitespace-nowrap">
                                    {check.label}
                                  </td>
                                  <td className="py-2.5 px-3 text-[#52645C]">
                                    {check.requirement}
                                  </td>
                                  <td className="py-2.5 px-3 text-[#24332D]">
                                    {check.studentValue}
                                  </td>
                                  <td className="py-2.5 px-3">
                                    <CriterionBadge status={check.status} />
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Alternative Scholarship Recommendations when Not Eligible */}
                {eligibility.status === 'Not Eligible' && alternatives.length > 0 && (
                  <div className="rounded-xl bg-[#EDF5F1]/80 border border-[#C3DEC9] p-4 space-y-3">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#145C45]">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>
                        Recommended Alternative Scholarships Based on Your Profile (
                        {alternatives.length})
                      </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      {alternatives.map((alt) => (
                        <div
                          key={alt.scholarship.id}
                          className="rounded-xl bg-white border border-[#D4E6D8] p-3.5 flex flex-col justify-between gap-2"
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <EligibilityStatusText status={alt.eligibility.status} />
                              <span className="font-mono text-[11px] font-semibold text-[#145C45] tabular-nums">
                                {alt.scholarship.amount > 0
                                  ? formatCurrency(alt.scholarship.amount, alt.scholarship.currency)
                                  : 'Fee Waiver'}
                              </span>
                            </div>
                            <p className="mt-1.5 text-xs font-semibold text-[#24332D] line-clamp-2">
                              {alt.scholarship.title}
                            </p>
                            <p className="mt-1 text-[11px] text-[#52645C] leading-snug">
                              {alt.reason}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const found = matches.find(
                                (m) => m.scholarship.id === alt.scholarship.id
                              );
                              if (found) onViewDetails(found);
                            }}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#145C45] hover:underline self-start"
                          >
                            <span>View alternative</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Action Bar */}
                <div className="pt-3 border-t border-[#ECE6D8] flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onViewDetails(entry)}
                    className="rounded-xl border border-[#DDD5C4] bg-white px-3.5 py-2 text-xs font-semibold text-[#24332D] hover:bg-[#F4F0E6] transition-colors whitespace-nowrap"
                  >
                    Full Details
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleCompare(scholarship)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                      isCompared
                        ? 'border-[#145C45] bg-[#EDF5F1] text-[#145C45]'
                        : 'border-[#DDD5C4] bg-white text-[#24332D] hover:bg-[#F4F0E6]'
                    }`}
                  >
                    <GitCompare className="w-3.5 h-3.5" />
                    <span>{isCompared ? 'In Compare' : 'Compare'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleSave(scholarship)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD5C4] bg-white px-3.5 py-2 text-xs font-semibold text-[#24332D] hover:bg-[#F4F0E6] transition-colors whitespace-nowrap"
                  >
                    {isSaved ? (
                      <>
                        <BookmarkCheck className="w-3.5 h-3.5 text-[#145C45]" />
                        <span>Saved</span>
                      </>
                    ) : (
                      <>
                        <Bookmark className="w-3.5 h-3.5" />
                        <span>Save</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={isApplied}
                    onClick={() => onApply(scholarship)}
                    className="rounded-xl border border-[#145C45] bg-white px-3.5 py-2 text-xs font-semibold text-[#145C45] hover:bg-[#EDF5F1] disabled:opacity-50 transition-colors whitespace-nowrap"
                  >
                    {isApplied ? 'Tracked' : 'Track Application'}
                  </button>
                  {officialValid && (
                    <a
                      href={scholarship.officialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="sm:ml-auto inline-flex items-center gap-1.5 rounded-xl bg-[#145C45] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0E4332] transition-colors whitespace-nowrap"
                    >
                      <span>Apply Now</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>

                <p className="text-[11px] text-[#52645C]">{eligibility.disclaimer}</p>
              </motion.article>
            );
          })}
        </div>
      )}
    </div>
  );
}
