import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  BookmarkCheck,
  CheckCircle2,
  Clock,
  ExternalLink,
  GitCompare,
  Info,
  Plus,
  ShieldCheck,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { api } from '../lib/api.ts';
import type { Scholarship, StudentMatchEntry } from '../lib/types.ts';
import {
  formatCurrency,
  formatDate,
  getDisplayDeadline,
  isValidHttpUrl,
} from '../lib/types.ts';
import { EligibilityStatusText, ScholarshipStatusText } from './StatusText.tsx';
import { Button } from './ui/button.tsx';
import { Card } from './ui/card.tsx';
import { Progress } from './ui/progress.tsx';
import { Skeleton } from './ui/skeleton.tsx';

interface ScholarshipCompareProps {
  matches: StudentMatchEntry[];
  compareIds: string[];
  onToggleCompare: (scholarship: Scholarship) => void;
  onReplaceCompareIds: (ids: string[]) => Promise<void> | void;
  onClearCompare: () => void;
  onViewDetails: (entry: StudentMatchEntry) => void;
  onGoToProfile: () => void;
  onGoToMatches: () => void;
  onGoToDocuments: () => void;
}

export function ScholarshipCompare({
  matches,
  compareIds,
  onToggleCompare,
  onReplaceCompareIds,
  onClearCompare,
  onViewDetails,
  onGoToProfile,
  onGoToMatches,
  onGoToDocuments,
}: ScholarshipCompareProps) {
  const [eligibleFromApi, setEligibleFromApi] = useState<StudentMatchEntry[] | null>(null);
  const [loadingEligible, setLoadingEligible] = useState(true);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [highlightDifferences, setHighlightDifferences] = useState(true);
  const [includeNonEligible, setIncludeNonEligible] = useState(false);

  const loadEligible = useCallback(async () => {
    setLoadingEligible(true);
    try {
      const res = await api.getEligibleCompare();
      setEligibleFromApi(res.eligibleScholarships);
      setSavedAt(res.savedAt);
    } catch {
      // Fallback safely to already-loaded backend matches
      setEligibleFromApi(matches.filter((m) => m.eligibility.status === 'Eligible'));
    } finally {
      setLoadingEligible(false);
    }
  }, [matches]);

  useEffect(() => {
    void loadEligible();
  }, [loadEligible]);

  // Default strictly to backend-verified Eligible scholarships
  const eligibleMatches = useMemo(() => {
    const source = eligibleFromApi ?? matches.filter((m) => m.eligibility.status === 'Eligible');
    return source.filter((m) => m.eligibility.status === 'Eligible');
  }, [eligibleFromApi, matches]);

  const poolMatches = useMemo(() => {
    return includeNonEligible ? matches : eligibleMatches;
  }, [includeNonEligible, matches, eligibleMatches]);

  const selectedEntries = useMemo(() => {
    const map = new Map(poolMatches.map((m) => [m.scholarship.id, m]));
    return compareIds
      .map((id) => map.get(id))
      .filter((e): e is StudentMatchEntry => Boolean(e));
  }, [poolMatches, compareIds]);

  const availableToAdd = useMemo(() => {
    const selectedSet = new Set(compareIds);
    return poolMatches.filter((m) => !selectedSet.has(m.scholarship.id));
  }, [poolMatches, compareIds]);

  const maxSlots = 4;

  // Detect differing rows for subtle highlighting
  const rowDiffs = useMemo(() => {
    if (selectedEntries.length < 2) {
      return {
        provider: false,
        benefits: false,
        income: false,
        marks: false,
        level: false,
        deadline: false,
        docs: false,
      };
    }
    const distinct = (vals: string[]) => new Set(vals).size > 1;
    return {
      provider: distinct(selectedEntries.map((e) => e.scholarship.provider)),
      benefits: distinct(
        selectedEntries.map(
          (e) => `${e.scholarship.amount}|${e.scholarship.benefitSummary || ''}`
        )
      ),
      income: distinct(
        selectedEntries.map((e) => String(e.scholarship.maxAnnualIncome ?? 'none'))
      ),
      marks: distinct(selectedEntries.map((e) => String(e.scholarship.minPercentage))),
      level: distinct(selectedEntries.map((e) => e.scholarship.educationLevel)),
      deadline: distinct(selectedEntries.map((e) => getDisplayDeadline(e.scholarship))),
      docs: distinct(
        selectedEntries.map((e) => e.scholarship.requiredDocuments.join('|'))
      ),
    };
  }, [selectedEntries]);

  const diffCount = Object.values(rowDiffs).filter(Boolean).length;

  const handleSaveComparison = async () => {
    setSaveMessage(null);
    if (selectedEntries.length < 2) {
      setSaveMessage({
        type: 'err',
        text: 'Select at least 2 eligible scholarships before saving your comparison.',
      });
      return;
    }
    setSaving(true);
    try {
      const idsToSave = selectedEntries.map((e) => e.scholarship.id).slice(0, maxSlots);
      const res = await api.updateCompareList(idsToSave);
      setSavedAt(res.savedAt);
      setSaveMessage({
        type: 'ok',
        text: `Comparison of ${res.scholarshipIds.length} scholarships saved to your account.`,
      });
    } catch (err) {
      setSaveMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to save comparison.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleCompareTopTwo = async () => {
    const topTwo = eligibleMatches.slice(0, 2).map((m) => m.scholarship.id);
    if (topTwo.length < 2) return;
    setSaveMessage(null);
    await onReplaceCompareIds(topTwo);
  };

  const rowClass = (isDiff: boolean, baseStripe = false) => {
    if (highlightDifferences && isDiff) {
      return 'bg-[#FBF6E9]';
    }
    return baseStripe ? 'bg-[#FAF8F3]/60' : 'bg-white';
  };

  const stickyCellClass = (isDiff: boolean, baseStripe = false) => {
    if (highlightDifferences && isDiff) {
      return 'bg-[#FBF6E9] border-l-4 border-l-[#D6B66A]';
    }
    return baseStripe ? 'bg-[#FAF8F3]' : 'bg-white';
  };

  if (loadingEligible && matches.length === 0) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-28 w-full rounded-2xl" />
        <Skeleton className="h-80 w-full rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#24332D]">
            Compare Eligible Scholarships
          </h1>
          <p className="mt-1 text-sm text-[#52645C]">
            Automatically filtered to scholarships marked <strong>Eligible</strong> from your
            backend eligibility assessment. Select 2 to {maxSlots} scholarships to compare side by
            side.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {selectedEntries.length >= 2 && (
            <Button type="button" onClick={handleSaveComparison} disabled={saving}>
              <BookmarkCheck className="w-4 h-4" />
              <span>{saving ? 'Saving…' : 'Save Comparison'}</span>
            </Button>
          )}
          {compareIds.length > 0 && (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() => {
                setSaveMessage(null);
                onClearCompare();
              }}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear</span>
            </Button>
          )}
        </div>
      </div>

      {saveMessage && (
        <div
          role={saveMessage.type === 'err' ? 'alert' : 'status'}
          className={`rounded-xl px-4 py-3 text-sm flex items-center gap-2 border ${
            saveMessage.type === 'ok'
              ? 'bg-[#EDF5F1] border-[#C3DEC9] text-[#145C45]'
              : 'bg-[#FDF2F2] border-[#F1C5C5] text-[#8C2B2B]'
          }`}
        >
          {saveMessage.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{saveMessage.text}</span>
        </div>
      )}

      {/* Informative notice when fewer than 2 eligible scholarships exist */}
      {eligibleMatches.length < 2 && (
        <Card className="p-6 border-[#E5D6AD] bg-[#FBF7EC] space-y-4">
          <div className="flex items-start gap-3">
            <Info className="w-5 h-5 text-[#8A691E] shrink-0 mt-0.5" />
            <div className="space-y-1.5">
              <h2 className="font-display text-base font-semibold text-[#24332D]">
                {eligibleMatches.length === 0
                  ? 'No eligible scholarships available to compare yet'
                  : 'Only 1 eligible scholarship is currently available'}
              </h2>
              <p className="text-sm text-[#52645C] leading-relaxed">
                Side-by-side comparison works best with at least two{' '}
                <strong>Eligible</strong> scholarships. Complete any missing profile fields so
                the eligibility engine can confirm more matches, or temporarily include{' '}
                <strong>Needs Verification</strong> schemes below.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 pl-8">
            <Button type="button" size="sm" onClick={onGoToProfile}>
              Complete My Profile
            </Button>
            <Button type="button" variant="emeraldOutline" size="sm" onClick={onGoToMatches}>
              Review Eligibility Results
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIncludeNonEligible((v) => !v)}
            >
              {includeNonEligible ? 'Show Eligible Only' : 'Include Other Schemes'}
            </Button>
          </div>
        </Card>
      )}

      {/* Selector Bar */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-[#24332D] tabular-nums">
              Selected: {selectedEntries.length} / {maxSlots} · Eligible available:{' '}
              {eligibleMatches.length}
            </p>
            {savedAt && (
              <p className="text-[11px] text-[#52645C]">
                Last saved {formatDate(savedAt)}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#24332D] cursor-pointer">
              <input
                type="checkbox"
                checked={highlightDifferences}
                onChange={(e) => setHighlightDifferences(e.target.checked)}
                className="rounded border-[#DDD5C4] text-[#145C45] focus:ring-[#145C45]"
              />
              <span>
                Highlight differences
                {selectedEntries.length >= 2 ? ` (${diffCount})` : ''}
              </span>
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#52645C] cursor-pointer">
              <input
                type="checkbox"
                checked={includeNonEligible}
                onChange={(e) => setIncludeNonEligible(e.target.checked)}
                className="rounded border-[#DDD5C4] text-[#145C45] focus:ring-[#145C45]"
              />
              <span>Show all statuses</span>
            </label>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <select
            aria-label="Add eligible scholarship to compare"
            disabled={selectedEntries.length >= maxSlots || availableToAdd.length === 0}
            defaultValue=""
            onChange={(e) => {
              const target = availableToAdd.find((m) => m.scholarship.id === e.target.value);
              if (target) {
                setSaveMessage(null);
                onToggleCompare(target.scholarship);
              }
              e.target.value = '';
            }}
            className="flex-1 rounded-xl border border-[#DDD5C4] bg-white px-3.5 py-2.5 text-sm text-[#24332D] disabled:bg-[#F4F0E6] disabled:text-[#7D8C85] focus:border-[#145C45] focus:outline-none"
          >
            <option value="">
              {selectedEntries.length >= maxSlots
                ? 'Comparison table is full (4/4)'
                : availableToAdd.length === 0
                  ? includeNonEligible
                    ? 'All scholarships already selected'
                    : 'No more eligible scholarships to add'
                  : includeNonEligible
                    ? '+ Add a scholarship to compare…'
                    : '+ Add an eligible scholarship to compare…'}
            </option>
            {availableToAdd.map((entry) => (
              <option key={entry.scholarship.id} value={entry.scholarship.id}>
                {entry.scholarship.title} ({entry.eligibility.status})
              </option>
            ))}
          </select>

          {eligibleMatches.length >= 2 && selectedEntries.length < 2 && (
            <Button type="button" variant="emeraldOutline" onClick={handleCompareTopTwo}>
              <Plus className="w-4 h-4" />
              <span>Compare top 2 eligible</span>
            </Button>
          )}
        </div>

        {selectedEntries.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {selectedEntries.map(({ scholarship }) => (
              <span
                key={scholarship.id}
                className="inline-flex items-center gap-2 rounded-lg border border-[#C3DEC9] bg-[#EDF5F1] px-3 py-1.5 text-xs font-medium text-[#145C45]"
              >
                <span className="max-w-[210px] truncate">{scholarship.title}</span>
                <button
                  type="button"
                  onClick={() => onToggleCompare(scholarship)}
                  aria-label={`Remove ${scholarship.title}`}
                  className="hover:text-[#8C3B32] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </span>
            ))}
          </div>
        )}
      </Card>

      {/* Need at least 2 prompt or Side-by-Side Table */}
      {selectedEntries.length === 0 ? (
        <Card className="p-10 text-center space-y-4">
          <GitCompare className="w-10 h-10 text-[#38A581] mx-auto" />
          <div className="space-y-1">
            <h2 className="font-display text-lg font-semibold text-[#24332D]">
              Select eligible scholarships to compare
            </h2>
            <p className="text-sm text-[#52645C] max-w-md mx-auto">
              Choose at least 2 eligible scholarships from the selector above to view benefits,
              income limits, marks cutoffs, deadlines, and uploaded document readiness side by
              side.
            </p>
          </div>
          {eligibleMatches.length >= 2 && (
            <Button type="button" onClick={handleCompareTopTwo}>
              <Plus className="w-4 h-4" />
              <span>Compare my top 2 eligible</span>
            </Button>
          )}
        </Card>
      ) : (
        <div className="space-y-3">
          {selectedEntries.length === 1 && (
            <div className="rounded-xl border border-[#E5D6AD] bg-[#FBF7EC] px-4 py-2.5 text-xs text-[#6E5317] flex items-center gap-2">
              <Info className="w-4 h-4 shrink-0" />
              <span>
                Add at least 1 more scholarship above to highlight differences and save your
                comparison.
              </span>
            </div>
          )}

          {highlightDifferences && selectedEntries.length >= 2 && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#52645C]">
              <span className="inline-flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="inline-block w-3 h-3 rounded-sm bg-[#FBF6E9] border-l-4 border-[#D6B66A]"
                />
                Rows shaded in warm gold highlight differences between selected scholarships.
              </span>
              <button
                type="button"
                onClick={onGoToDocuments}
                className="font-semibold text-[#145C45] hover:underline"
              >
                Upload missing documents →
              </button>
            </div>
          )}

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="card-surface rounded-2xl overflow-hidden"
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#E3DCCD] bg-[#FAF8F3]">
                    <th className="py-4 px-4 font-semibold text-[#52645C] w-48 sticky left-0 bg-[#FAF8F3] z-10">
                      Comparison Field
                    </th>
                    {selectedEntries.map((entry) => (
                      <th key={entry.scholarship.id} className="py-4 px-4 align-top min-w-[230px]">
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => onViewDetails(entry)}
                            className="font-display text-sm font-semibold text-[#24332D] hover:text-[#145C45] text-left leading-snug"
                          >
                            {entry.scholarship.title}
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleCompare(entry.scholarship)}
                            aria-label={`Remove ${entry.scholarship.title}`}
                            className="p-1 text-[#7D8C85] hover:text-[#8C3B32] shrink-0 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="mt-1.5">
                          <EligibilityStatusText status={entry.eligibility.status} />
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#ECE6D8]">
                  {/* 1. Provider */}
                  <tr className={rowClass(rowDiffs.provider, false)}>
                    <td
                      className={`py-3.5 px-4 font-semibold text-[#24332D] sticky left-0 z-10 ${stickyCellClass(rowDiffs.provider, false)}`}
                    >
                      Provider
                    </td>
                    {selectedEntries.map(({ scholarship }) => (
                      <td key={scholarship.id} className="py-3.5 px-4 align-top text-[#24332D]">
                        <p className="font-medium">{scholarship.provider}</p>
                        <p className="text-[#52645C] mt-0.5">
                          {scholarship.providerType} ·{' '}
                          {scholarship.scope === 'State' && scholarship.targetState
                            ? scholarship.targetState
                            : 'National'}
                        </p>
                      </td>
                    ))}
                  </tr>

                  {/* 2. Financial Benefits */}
                  <tr className={rowClass(rowDiffs.benefits, true)}>
                    <td
                      className={`py-3.5 px-4 font-semibold text-[#24332D] sticky left-0 z-10 ${stickyCellClass(rowDiffs.benefits, true)}`}
                    >
                      Financial Benefits
                    </td>
                    {selectedEntries.map(({ scholarship }) => (
                      <td key={scholarship.id} className="py-3.5 px-4 align-top space-y-1">
                        <p className="font-mono text-sm font-semibold text-[#145C45] tabular-nums">
                          {scholarship.amount > 0
                            ? formatCurrency(scholarship.amount, scholarship.currency)
                            : 'Fee Reimbursement'}
                        </p>
                        {scholarship.benefitSummary && (
                          <p className="text-[#52645C] leading-relaxed">
                            {scholarship.benefitSummary}
                          </p>
                        )}
                      </td>
                    ))}
                  </tr>

                  {/* 3. Annual Family Income Limit */}
                  <tr className={rowClass(rowDiffs.income, false)}>
                    <td
                      className={`py-3.5 px-4 font-semibold text-[#24332D] sticky left-0 z-10 ${stickyCellClass(rowDiffs.income, false)}`}
                    >
                      Annual Family Income Limit
                    </td>
                    {selectedEntries.map(({ scholarship }) => (
                      <td key={scholarship.id} className="py-3.5 px-4 align-top text-[#24332D]">
                        <p className="font-mono font-semibold tabular-nums">
                          {scholarship.maxAnnualIncome
                            ? `≤ ${formatCurrency(scholarship.maxAnnualIncome, scholarship.currency)}`
                            : 'No fixed limit'}
                        </p>
                        {scholarship.incomeRequirementNote && (
                          <p className="mt-1 text-[#52645C]">{scholarship.incomeRequirementNote}</p>
                        )}
                      </td>
                    ))}
                  </tr>

                  {/* 4. Minimum Academic Marks */}
                  <tr className={rowClass(rowDiffs.marks, true)}>
                    <td
                      className={`py-3.5 px-4 font-semibold text-[#24332D] sticky left-0 z-10 ${stickyCellClass(rowDiffs.marks, true)}`}
                    >
                      Minimum Academic Marks
                    </td>
                    {selectedEntries.map(({ scholarship }) => (
                      <td key={scholarship.id} className="py-3.5 px-4 align-top text-[#24332D]">
                        <p className="font-mono font-semibold tabular-nums">
                          {scholarship.minPercentage > 0
                            ? `${scholarship.minPercentage}%`
                            : 'See official criteria'}
                        </p>
                      </td>
                    ))}
                  </tr>

                  {/* 5. Education Level */}
                  <tr className={rowClass(rowDiffs.level, false)}>
                    <td
                      className={`py-3.5 px-4 font-semibold text-[#24332D] sticky left-0 z-10 ${stickyCellClass(rowDiffs.level, false)}`}
                    >
                      Education Level
                    </td>
                    {selectedEntries.map(({ scholarship }) => (
                      <td key={scholarship.id} className="py-3.5 px-4 align-top text-[#24332D]">
                        <p className="font-medium">{scholarship.educationLevel}</p>
                        {scholarship.educationQualification && (
                          <p className="mt-1 text-[#52645C] leading-relaxed">
                            {scholarship.educationQualification}
                          </p>
                        )}
                      </td>
                    ))}
                  </tr>

                  {/* 6. Required Documents + Live Readiness */}
                  <tr className={rowClass(rowDiffs.docs, true)}>
                    <td
                      className={`py-3.5 px-4 font-semibold text-[#24332D] sticky left-0 z-10 ${stickyCellClass(rowDiffs.docs, true)}`}
                    >
                      Required Documents & Readiness
                    </td>
                    {selectedEntries.map(({ scholarship, documentReadiness }) => (
                      <td key={scholarship.id} className="py-3.5 px-4 align-top space-y-2.5">
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-semibold text-[#145C45] tabular-nums">
                              {documentReadiness.percent}% ready
                            </span>
                            <span className="text-[11px] text-[#52645C] tabular-nums">
                              {documentReadiness.uploadedCount} uploaded ·{' '}
                              {documentReadiness.verifiedCount} verified
                            </span>
                          </div>
                          <Progress
                            value={documentReadiness.percent}
                            className="h-1.5"
                            indicatorClassName={
                              documentReadiness.percent === 100
                                ? 'bg-[#145C45]'
                                : 'bg-[#38A581]'
                            }
                          />
                        </div>
                        <ul className="space-y-1.5">
                          {documentReadiness.items.map((doc) => {
                            const isVerified = doc.verificationStatus === 'Verified';
                            const isRejected = doc.verificationStatus === 'Rejected';
                            const isUploaded = doc.source === 'uploaded';
                            return (
                              <li key={doc.requiredName} className="flex items-start gap-1.5">
                                {isVerified ? (
                                  <ShieldCheck className="w-3.5 h-3.5 text-[#145C45] shrink-0 mt-0.5" />
                                ) : isRejected ? (
                                  <XCircle className="w-3.5 h-3.5 text-[#8C3B32] shrink-0 mt-0.5" />
                                ) : doc.available ? (
                                  <Clock className="w-3.5 h-3.5 text-[#8A691E] shrink-0 mt-0.5" />
                                ) : (
                                  <AlertCircle className="w-3.5 h-3.5 text-[#8C3B32] shrink-0 mt-0.5" />
                                )}
                                <div>
                                  <span
                                    className={
                                      doc.available ? 'text-[#24332D]' : 'text-[#52645C]'
                                    }
                                  >
                                    {doc.requiredName}
                                  </span>
                                  <span className="block text-[10px] text-[#52645C]">
                                    {isUploaded
                                      ? isVerified
                                        ? 'Uploaded · Verified'
                                        : isRejected
                                          ? 'Uploaded · Rejected'
                                          : 'Uploaded · Pending verification'
                                      : doc.available
                                        ? 'Marked ready'
                                        : 'Missing'}
                                  </span>
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      </td>
                    ))}
                  </tr>

                  {/* 7. Application Deadline */}
                  <tr className={rowClass(rowDiffs.deadline, false)}>
                    <td
                      className={`py-3.5 px-4 font-semibold text-[#24332D] sticky left-0 z-10 ${stickyCellClass(rowDiffs.deadline, false)}`}
                    >
                      Application Deadline
                    </td>
                    {selectedEntries.map(({ scholarship }) => (
                      <td key={scholarship.id} className="py-3.5 px-4 align-top space-y-1">
                        <ScholarshipStatusText status={scholarship.applicationStatus} />
                        <p className="text-[#24332D] font-medium tabular-nums">
                          {getDisplayDeadline(scholarship)}
                        </p>
                        <p className="text-[#52645C]">
                          Opening: {formatDate(scholarship.openingDate)}
                        </p>
                      </td>
                    ))}
                  </tr>

                  {/* 8. Official Application Link */}
                  <tr className="bg-[#FAF8F3]/60">
                    <td className="py-4 px-4 font-semibold text-[#24332D] sticky left-0 bg-[#FAF8F3] z-10">
                      Official Application Link
                    </td>
                    {selectedEntries.map((entry) => {
                      const { scholarship } = entry;
                      const valid = Boolean(
                        scholarship.officialUrl && isValidHttpUrl(scholarship.officialUrl)
                      );
                      return (
                        <td key={scholarship.id} className="py-4 px-4 align-top space-y-2.5">
                          <p className="text-[11px] text-[#52645C] tabular-nums">
                            Verified {formatDate(scholarship.lastVerifiedDate)}
                          </p>
                          <div className="flex flex-wrap gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => onViewDetails(entry)}
                            >
                              Details
                            </Button>
                            {valid && (
                              <a
                                href={scholarship.officialUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 h-8.5 rounded-xl bg-[#145C45] px-3 text-xs font-semibold text-white hover:bg-[#0E4332] transition-colors"
                              >
                                <span>Apply Now</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                </tbody>
              </table>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
