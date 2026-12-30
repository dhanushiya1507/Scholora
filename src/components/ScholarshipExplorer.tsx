import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Bookmark,
  BookmarkCheck,
  ExternalLink,
  FileCheck2,
  GitCompare,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { api } from '../lib/api.ts';
import type {
  EligibilityResult,
  Scholarship,
  ScholarshipDocumentReadiness,
} from '../lib/types.ts';
import {
  CATEGORIES,
  COURSES,
  EDUCATION_LEVELS,
  INDIAN_STATES,
  SCHOLARSHIP_TYPES,
  TAMIL_NADU_DISTRICTS,
  formatCurrency,
  formatDate,
  getDisplayDeadline,
  isValidHttpUrl,
} from '../lib/types.ts';
import { EligibilityStatusText, ScholarshipStatusText } from './StatusText.tsx';
import { ScholarshipCardSkeleton } from './ui/skeleton.tsx';

interface ScholarshipExplorerProps {
  initialQuery?: string;
  compactHeader?: boolean;
  savedIds: Set<string>;
  appliedIds: Set<string>;
  compareIds?: string[];
  eligibilityMap?: Map<string, EligibilityResult>;
  readinessMap?: Map<string, ScholarshipDocumentReadiness>;
  onViewDetails: (scholarship: Scholarship) => void;
  onToggleSave: (scholarship: Scholarship) => void;
  onToggleCompare?: (scholarship: Scholarship) => void;
  onApply: (scholarship: Scholarship) => void;
}

export function ScholarshipExplorer({
  initialQuery = '',
  compactHeader = false,
  savedIds,
  appliedIds,
  compareIds = [],
  eligibilityMap,
  readinessMap,
  onViewDetails,
  onToggleSave,
  onToggleCompare,
  onApply,
}: ScholarshipExplorerProps) {
  const [query, setQuery] = useState(initialQuery);
  const [state, setState] = useState('All');
  const [district, setDistrict] = useState('All');
  const [educationLevel, setEducationLevel] = useState('All');
  const [course, setCourse] = useState('All');
  const [category, setCategory] = useState('All');
  const [maxIncome, setMaxIncome] = useState('');
  const [scholarshipType, setScholarshipType] = useState('All');
  const [applicationStatus, setApplicationStatus] = useState('All');
  const [showFilters, setShowFilters] = useState(true);

  const [scholarships, setScholarships] = useState<Scholarship[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const compareSet = useMemo(() => new Set(compareIds), [compareIds]);

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      setError('');
      api
        .getScholarships({
          q: query.trim() || undefined,
          state,
          district: district !== 'All' ? district : undefined,
          educationLevel,
          course,
          category,
          maxIncome: maxIncome.trim() || undefined,
          scholarshipType,
          applicationStatus,
        })
        .then((res) => {
          if (active) setScholarships(res.scholarships);
        })
        .catch((err) => {
          if (active) {
            setError(err instanceof Error ? err.message : 'Could not load scholarships.');
          }
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 180);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [
    query,
    state,
    district,
    educationLevel,
    course,
    category,
    maxIncome,
    scholarshipType,
    applicationStatus,
  ]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (state !== 'All') count++;
    if (district !== 'All') count++;
    if (educationLevel !== 'All') count++;
    if (course !== 'All') count++;
    if (category !== 'All') count++;
    if (maxIncome.trim()) count++;
    if (scholarshipType !== 'All') count++;
    if (applicationStatus !== 'All') count++;
    return count;
  }, [
    state,
    district,
    educationLevel,
    course,
    category,
    maxIncome,
    scholarshipType,
    applicationStatus,
  ]);

  const resetFilters = () => {
    setQuery('');
    setState('All');
    setDistrict('All');
    setEducationLevel('All');
    setCourse('All');
    setCategory('All');
    setMaxIncome('');
    setScholarshipType('All');
    setApplicationStatus('All');
  };

  return (
    <div className="space-y-6">
      {!compactHeader && (
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#24332D]">
              Explore Scholarships
            </h1>
            <p className="mt-1 text-sm text-[#52645C]">
              Verified listings compiled from official government and scholarship-provider
              portals. Unconfirmed cycle dates are shown as “Not announced”.
            </p>
          </div>
          <p className="text-xs text-[#52645C] tabular-nums whitespace-nowrap">
            {loading
              ? 'Loading…'
              : `${scholarships.length} scholarship${scholarships.length === 1 ? '' : 's'}`}
          </p>
        </div>
      )}

      {/* Search & Filter Panel (Logged-in Explore Scholarships only) */}
      <div className="card-surface rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#52645C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by official scholarship name, provider, course, or portal…"
              className="w-full rounded-xl border border-[#DDD5C4] bg-[#FAF8F3] pl-10 pr-4 py-2.5 text-sm text-[#24332D] placeholder:text-[#7D8C85] focus:bg-white focus:border-[#145C45] focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              className="inline-flex items-center gap-2 rounded-xl border border-[#DDD5C4] bg-white px-4 py-2.5 text-sm font-medium text-[#24332D] hover:bg-[#F4F0E6] transition-colors whitespace-nowrap"
            >
              <SlidersHorizontal className="w-4 h-4 text-[#145C45]" />
              <span>Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
            </button>
            {(activeFilterCount > 0 || query) && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2.5 text-sm font-medium text-[#52645C] hover:text-[#145C45] hover:bg-[#F4F0E6] transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        {showFilters && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-4 border-t border-[#E3DCCD]">
            <div>
              <label className="block text-xs font-medium text-[#52645C] mb-1">
                State
              </label>
              <select
                value={state}
                onChange={(e) => {
                  setState(e.target.value);
                  if (e.target.value !== 'Tamil Nadu') setDistrict('All');
                }}
                className="w-full rounded-lg border border-[#DDD5C4] bg-white px-3 py-2 text-sm text-[#24332D] focus:border-[#145C45] focus:outline-none"
              >
                <option value="All">All States</option>
                {INDIAN_STATES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#52645C] mb-1">
                District (where applicable)
              </label>
              <select
                value={district}
                disabled={state !== 'Tamil Nadu'}
                onChange={(e) => setDistrict(e.target.value)}
                className="w-full rounded-lg border border-[#DDD5C4] bg-white px-3 py-2 text-sm text-[#24332D] disabled:bg-[#F4F0E6] disabled:text-[#7D8C85] focus:border-[#145C45] focus:outline-none"
              >
                <option value="All">
                  {state === 'Tamil Nadu' ? 'All TN Districts' : 'Select Tamil Nadu'}
                </option>
                {state === 'Tamil Nadu' &&
                  TAMIL_NADU_DISTRICTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#52645C] mb-1">
                Education Level
              </label>
              <select
                value={educationLevel}
                onChange={(e) => setEducationLevel(e.target.value)}
                className="w-full rounded-lg border border-[#DDD5C4] bg-white px-3 py-2 text-sm text-[#24332D] focus:border-[#145C45] focus:outline-none"
              >
                <option value="All">All Levels</option>
                {EDUCATION_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#52645C] mb-1">
                Course
              </label>
              <select
                value={course}
                onChange={(e) => setCourse(e.target.value)}
                className="w-full rounded-lg border border-[#DDD5C4] bg-white px-3 py-2 text-sm text-[#24332D] focus:border-[#145C45] focus:outline-none"
              >
                <option value="All">All Courses</option>
                {COURSES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#52645C] mb-1">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-[#DDD5C4] bg-white px-3 py-2 text-sm text-[#24332D] focus:border-[#145C45] focus:outline-none"
              >
                <option value="All">All Categories</option>
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#52645C] mb-1">
                Family Annual Income (INR)
              </label>
              <input
                type="number"
                min={0}
                value={maxIncome}
                onChange={(e) => setMaxIncome(e.target.value)}
                placeholder="e.g. 250000"
                className="w-full rounded-lg border border-[#DDD5C4] bg-white px-3 py-2 text-sm font-mono tabular-nums focus:border-[#145C45] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#52645C] mb-1">
                Scholarship Type
              </label>
              <select
                value={scholarshipType}
                onChange={(e) => setScholarshipType(e.target.value)}
                className="w-full rounded-lg border border-[#DDD5C4] bg-white px-3 py-2 text-sm text-[#24332D] focus:border-[#145C45] focus:outline-none"
              >
                <option value="All">All Types</option>
                {SCHOLARSHIP_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#52645C] mb-1">
                Application Status
              </label>
              <select
                value={applicationStatus}
                onChange={(e) => setApplicationStatus(e.target.value)}
                className="w-full rounded-lg border border-[#DDD5C4] bg-white px-3 py-2 text-sm text-[#24332D] focus:border-[#145C45] focus:outline-none"
              >
                <option value="All">All Statuses</option>
                <option value="Open">Open</option>
                <option value="Upcoming">Upcoming</option>
                <option value="Closed">Closed</option>
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Results */}
      {error && (
        <div className="rounded-xl bg-[#FDF2F2] border border-[#F1C5C5] px-5 py-4 text-sm text-[#8C2B2B]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-5">
          {[1, 2, 3].map((n) => (
            <ScholarshipCardSkeleton key={n} />
          ))}
        </div>
      ) : scholarships.length === 0 ? (
        <div className="card-surface rounded-2xl p-10 text-center">
          <h3 className="font-display text-lg font-semibold text-[#24332D]">
            No scholarships match these filters
          </h3>
          <p className="mt-1.5 text-sm text-[#52645C] max-w-md mx-auto">
            Try clearing one or more filters to browse all verified official scholarships.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#145C45] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0E4332] transition-colors"
          >
            Clear all filters
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {scholarships.map((sch, idx) => {
            const isSaved = savedIds.has(sch.id);
            const isApplied = appliedIds.has(sch.id);
            const isCompared = compareSet.has(sch.id);
            const eligibility = eligibilityMap?.get(sch.id);
            const readiness = readinessMap?.get(sch.id);
            const officialLinkValid = Boolean(
              sch.officialUrl && isValidHttpUrl(sch.officialUrl)
            );

            return (
              <motion.article
                key={sch.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24, delay: Math.min(idx * 0.03, 0.2) }}
                className="card-surface rounded-2xl p-6 space-y-4 transition-shadow hover:shadow-md"
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#52645C]">
                      {sch.isSample ? (
                        <span className="font-semibold text-[#8A691E]">Sample / Demo</span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-semibold text-[#145C45]">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Verified
                        </span>
                      )}
                      <span aria-hidden="true">·</span>
                      <ScholarshipStatusText status={sch.applicationStatus} />
                      <span aria-hidden="true">·</span>
                      <span>
                        {sch.scope === 'State' && sch.targetState
                          ? sch.targetState
                          : 'National'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{(sch.scholarshipTypes || []).slice(0, 2).join(' / ')}</span>
                    </div>

                    <h3 className="mt-1.5 font-display text-xl font-semibold text-[#24332D] leading-snug">
                      {sch.title}
                    </h3>
                    <p className="mt-0.5 text-sm text-[#52645C]">{sch.provider}</p>
                  </div>

                  {eligibility && (
                    <div className="shrink-0 flex md:flex-col items-center md:items-end gap-1.5">
                      <EligibilityStatusText status={eligibility.status} />
                      <span className="font-mono text-[11px] text-[#52645C] tabular-nums">
                        {eligibility.matchScore}% match
                      </span>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 py-4 border-y border-[#ECE6D8] text-sm">
                  <div>
                    <p className="text-xs text-[#52645C]">Amount / Benefits</p>
                    <p className="mt-1 font-semibold text-[#145C45]">
                      {sch.amount > 0
                        ? formatCurrency(sch.amount, sch.currency)
                        : 'Fee Reimbursement'}
                    </p>
                    {sch.benefitSummary && (
                      <p className="mt-0.5 text-xs text-[#52645C] line-clamp-2">
                        {sch.benefitSummary}
                      </p>
                    )}
                  </div>

                  <div>
                    <p className="text-xs text-[#52645C]">Education & Income</p>
                    <p className="mt-1 text-xs font-medium text-[#24332D]">
                      {sch.educationLevel === 'Any' ? 'Multiple Levels' : sch.educationLevel}
                    </p>
                    <p className="mt-0.5 text-xs text-[#52645C]">
                      {sch.maxAnnualIncome
                        ? `Income ≤ ${formatCurrency(sch.maxAnnualIncome, sch.currency)}`
                        : 'No income limit'}
                    </p>
                    <p className="mt-0.5 text-xs text-[#52645C]">
                      Category: {sch.eligibleCategories.join(', ')}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-[#52645C]">Dates (Official Cycle)</p>
                    <p className="mt-1 text-xs text-[#24332D] tabular-nums">
                      <strong>Opening:</strong>{' '}
                      {sch.openingDate ? formatDate(sch.openingDate) : 'Not announced'}
                    </p>
                    <p className="mt-0.5 text-xs text-[#24332D] tabular-nums">
                      <strong>Last Date:</strong> {getDisplayDeadline(sch)}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-[#52645C] inline-flex items-center gap-1">
                      <FileCheck2 className="w-3.5 h-3.5 text-[#145C45]" />
                      <span>Required Documents</span>
                    </p>
                    {readiness && (
                      <p className="mt-1 text-xs font-mono font-semibold text-[#145C45] tabular-nums">
                        {readiness.availableCount}/{readiness.totalCount} ready (
                        {readiness.percent}%)
                      </p>
                    )}
                    <p className="mt-0.5 text-xs text-[#52645C] leading-relaxed">
                      {sch.requiredDocuments.slice(0, 3).join(', ')}
                      {sch.requiredDocuments.length > 3
                        ? ` (+${sch.requiredDocuments.length - 3} more)`
                        : ''}
                    </p>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#52645C]">
                  <p>
                    <strong className="text-[#24332D]">Eligibility:</strong>{' '}
                    {sch.educationQualification || sch.eligibilityCriteriaNote}
                  </p>
                  <p className="whitespace-nowrap shrink-0 tabular-nums">
                    Source: {sch.sourceName || sch.provider} · Verified{' '}
                    {formatDate(sch.lastVerifiedDate)}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#ECE6D8] flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onViewDetails(sch)}
                    className="rounded-xl border border-[#DDD5C4] bg-white px-3.5 py-2 text-xs font-semibold text-[#24332D] hover:bg-[#F4F0E6] transition-colors whitespace-nowrap"
                  >
                    Full Details
                  </button>
                  {onToggleCompare && (
                    <button
                      type="button"
                      onClick={() => onToggleCompare(sch)}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                        isCompared
                          ? 'border-[#145C45] bg-[#EDF5F1] text-[#145C45]'
                          : 'border-[#DDD5C4] bg-white text-[#24332D] hover:bg-[#F4F0E6]'
                      }`}
                    >
                      <GitCompare className="w-3.5 h-3.5" />
                      <span>{isCompared ? 'In Compare' : 'Compare'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onToggleSave(sch)}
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
                    onClick={() => onApply(sch)}
                    className="rounded-xl border border-[#145C45] bg-white px-3.5 py-2 text-xs font-semibold text-[#145C45] hover:bg-[#EDF5F1] disabled:opacity-50 transition-colors whitespace-nowrap"
                  >
                    {isApplied ? 'Tracked' : 'Track Application'}
                  </button>

                  {officialLinkValid && (
                    <a
                      href={sch.officialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="sm:ml-auto inline-flex items-center gap-1.5 rounded-xl bg-[#145C45] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0E4332] transition-colors whitespace-nowrap"
                    >
                      <span>Apply Now</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </motion.article>
            );
          })}
        </div>
      )}
    </div>
  );
}
