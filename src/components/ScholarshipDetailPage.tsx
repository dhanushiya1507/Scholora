import { motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Calendar,
  CheckCircle2,
  CheckSquare,
  ExternalLink,
  FileCheck2,
  GitCompare,
  HelpCircle,
  Info,
  Lock,
  ShieldCheck,
  Square,
  XCircle,
} from 'lucide-react';
import type {
  AlternativeRecommendation,
  EligibilityResult,
  Scholarship,
  ScholarshipDocumentReadiness,
} from '../lib/types.ts';
import {
  daysUntilDeadline,
  formatCurrency,
  formatDate,
  getDisplayDeadline,
  isValidHttpUrl,
} from '../lib/types.ts';
import { EligibilityStatusText, ScholarshipStatusText } from './StatusText.tsx';

interface ScholarshipDetailPageProps {
  scholarship: Scholarship;
  eligibility: EligibilityResult;
  documentReadiness: ScholarshipDocumentReadiness;
  alternatives: AlternativeRecommendation[];
  isSaved: boolean;
  hasApplied: boolean;
  isCompared: boolean;
  onBack: () => void;
  onToggleSave: (scholarship: Scholarship) => void;
  onToggleCompare: (scholarship: Scholarship) => void;
  onApply: (scholarship: Scholarship) => void;
  onToggleChecklistDoc: (canonicalKey: string) => void;
  onSelectAlternative: (scholarshipId: string) => void;
}

export function ScholarshipDetailPage({
  scholarship,
  eligibility,
  documentReadiness,
  alternatives,
  isSaved,
  hasApplied,
  isCompared,
  onBack,
  onToggleSave,
  onToggleCompare,
  onApply,
  onToggleChecklistDoc,
  onSelectAlternative,
}: ScholarshipDetailPageProps) {
  const hasAnnouncedDeadline = Boolean(
    scholarship.deadline && /^\d{4}-\d{2}-\d{2}$/.test(scholarship.deadline)
  );
  const daysLeft = hasAnnouncedDeadline ? daysUntilDeadline(scholarship.deadline) : 9999;
  const expired =
    scholarship.applicationStatus === 'Closed' || (hasAnnouncedDeadline && daysLeft < 0);
  const officialValid = Boolean(
    scholarship.officialUrl && isValidHttpUrl(scholarship.officialUrl)
  );
  const sourceValid = Boolean(scholarship.sourceUrl && isValidHttpUrl(scholarship.sourceUrl));

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-6"
    >
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-semibold text-[#145C45] hover:underline"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to previous view</span>
      </button>

      {/* Hero Detail Card */}
      <section className="card-surface rounded-2xl p-6 sm:p-8 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#52645C]">
              {scholarship.isSample ? (
                <span className="font-semibold text-[#8A691E]">Sample Record</span>
              ) : (
                <span className="inline-flex items-center gap-1 font-semibold text-[#145C45]">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Verified Official Source
                </span>
              )}
              <span aria-hidden="true">·</span>
              <ScholarshipStatusText status={scholarship.applicationStatus} />
              <span aria-hidden="true">·</span>
              <span>{scholarship.providerType}</span>
              <span aria-hidden="true">·</span>
              <span>
                {scholarship.scope === 'State' && scholarship.targetState
                  ? scholarship.targetState
                  : 'National'}
              </span>
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#24332D] leading-tight">
              {scholarship.title}
            </h1>
            <p className="text-sm text-[#52645C]">{scholarship.provider}</p>
            {(scholarship.scholarshipTypes || []).length > 0 && (
              <p className="text-xs text-[#52645C]">
                {scholarship.scholarshipTypes.join(' · ')}
              </p>
            )}
          </div>

          <div className="flex flex-col items-start lg:items-end gap-2 shrink-0">
            <EligibilityStatusText status={eligibility.status} />
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-semibold text-[#24332D] tabular-nums">
                {eligibility.matchScore}% profile match
              </span>
            </div>
            <div className="w-36 h-2 rounded-full bg-[#ECE6D8] overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${eligibility.matchScore}%` }}
                transition={{ duration: 0.5, ease: 'easeOut' }}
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

        {/* Key Metrics Strip */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 py-5 border-y border-[#E3DCCD]">
          <div>
            <p className="text-xs text-[#52645C]">Financial Benefit</p>
            <p className="mt-1 font-mono text-lg font-semibold text-[#145C45] tabular-nums">
              {scholarship.amount > 0
                ? formatCurrency(scholarship.amount, scholarship.currency)
                : 'Fee Waiver'}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#52645C]">Income Limit</p>
            <p className="mt-1 font-mono text-base font-semibold text-[#24332D] tabular-nums">
              {scholarship.maxAnnualIncome
                ? `≤ ${formatCurrency(scholarship.maxAnnualIncome, scholarship.currency)}`
                : 'No Limit'}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#52645C]">Opening Date</p>
            <p className="mt-1 text-sm font-semibold text-[#24332D] tabular-nums">
              {scholarship.openingDate ? formatDate(scholarship.openingDate) : 'Not announced'}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#52645C]">Application Deadline</p>
            <p className="mt-1 text-sm font-semibold text-[#24332D] tabular-nums">
              {getDisplayDeadline(scholarship)}
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          {officialValid && (
            <a
              href={scholarship.officialUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-[#145C45] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0E4332] transition-colors whitespace-nowrap"
            >
              <span>Apply Now on Official Portal</span>
              <ExternalLink className="w-4 h-4" />
            </a>
          )}
          <button
            type="button"
            disabled={hasApplied || expired}
            onClick={() => onApply(scholarship)}
            className="rounded-xl border border-[#145C45] bg-white px-4 py-2.5 text-sm font-semibold text-[#145C45] hover:bg-[#EDF5F1] disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            {hasApplied ? 'Tracked in My Applications' : 'Track Application'}
          </button>
          <button
            type="button"
            onClick={() => onToggleCompare(scholarship)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
              isCompared
                ? 'border-[#145C45] bg-[#EDF5F1] text-[#145C45]'
                : 'border-[#DDD5C4] bg-white text-[#24332D] hover:bg-[#F4F0E6]'
            }`}
          >
            <GitCompare className="w-4 h-4" />
            <span>{isCompared ? 'Added to Compare' : 'Compare'}</span>
          </button>
          <button
            type="button"
            onClick={() => onToggleSave(scholarship)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD5C4] bg-white px-4 py-2.5 text-sm font-medium text-[#24332D] hover:bg-[#F4F0E6] transition-colors whitespace-nowrap"
          >
            {isSaved ? (
              <>
                <BookmarkCheck className="w-4 h-4 text-[#145C45]" />
                <span>Saved</span>
              </>
            ) : (
              <>
                <Bookmark className="w-4 h-4" />
                <span>Save</span>
              </>
            )}
          </button>
        </div>

        <div className="flex items-start gap-2 text-xs text-[#52645C] pt-1">
          <Lock className="w-3.5 h-3.5 text-[#145C45] shrink-0 mt-0.5" />
          <span>
            Applying opens the original official website in a new tab. Scholora never asks for or
            stores government portal passwords.
          </span>
        </div>
      </section>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Columns: Overview & Eligibility Breakdown */}
        <div className="lg:col-span-2 space-y-6">
          <section className="card-surface rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#24332D]">
              Scheme Overview & Benefits
            </h2>
            <p className="text-sm text-[#24332D] leading-relaxed">
              {scholarship.benefitSummary || scholarship.description}
            </p>
            <p className="text-sm text-[#52645C] leading-relaxed">{scholarship.description}</p>

            <dl className="grid sm:grid-cols-2 gap-4 pt-4 border-t border-[#ECE6D8] text-sm">
              <div>
                <dt className="text-xs text-[#52645C]">Education Qualification</dt>
                <dd className="mt-1 text-[#24332D]">
                  {scholarship.educationQualification || scholarship.educationLevel}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#52645C]">Income Requirement</dt>
                <dd className="mt-1 text-[#24332D]">
                  {scholarship.incomeRequirementNote ||
                    (scholarship.maxAnnualIncome
                      ? `Up to ${formatCurrency(scholarship.maxAnnualIncome, scholarship.currency)} per year`
                      : 'No income ceiling announced')}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#52645C]">Applicable Categories</dt>
                <dd className="mt-1 text-[#24332D]">
                  {scholarship.eligibleCategories.join(', ')}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#52645C]">Institution Types</dt>
                <dd className="mt-1 text-[#24332D]">
                  {scholarship.institutionTypes.join(', ')}
                </dd>
              </div>
            </dl>
          </section>

          <section className="card-surface rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-semibold text-[#24332D]">
                Rule-Based Eligibility Breakdown
              </h2>
              <EligibilityStatusText status={eligibility.status} />
            </div>

            <div className="overflow-x-auto rounded-xl border border-[#E3DCCD]">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-[#FAF8F3] text-[#52645C]">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold">Criterion</th>
                    <th className="py-2.5 px-3 font-semibold">Requirement</th>
                    <th className="py-2.5 px-3 font-semibold">Your Profile</th>
                    <th className="py-2.5 px-3 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECE6D8]">
                  {eligibility.criteriaChecks.map((check) => (
                    <tr key={check.key}>
                      <td className="py-3 px-3 font-medium text-[#24332D] whitespace-nowrap">
                        {check.label}
                      </td>
                      <td className="py-3 px-3 text-[#52645C]">{check.requirement}</td>
                      <td className="py-3 px-3 text-[#24332D]">{check.studentValue}</td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        {check.status === 'satisfied' && (
                          <span className="inline-flex items-center gap-1 font-semibold text-[#145C45]">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Satisfied
                          </span>
                        )}
                        {check.status === 'failed' && (
                          <span className="inline-flex items-center gap-1 font-semibold text-[#8C3B32]">
                            <XCircle className="w-3.5 h-3.5" />
                            Not Satisfied
                          </span>
                        )}
                        {check.status === 'missing' && (
                          <span className="inline-flex items-center gap-1 font-semibold text-[#8A691E]">
                            <Info className="w-3.5 h-3.5" />
                            Missing Info
                          </span>
                        )}
                        {check.status === 'needs_check' && (
                          <span className="inline-flex items-center gap-1 font-semibold text-[#5B4B1A]">
                            <HelpCircle className="w-3.5 h-3.5" />
                            Verify on Portal
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-[#52645C] leading-relaxed">{eligibility.disclaimer}</p>
          </section>

          {eligibility.status === 'Not Eligible' && alternatives.length > 0 && (
            <section className="rounded-2xl bg-[#EDF5F1] border border-[#C3DEC9] p-6 space-y-4">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-5 h-5 text-[#145C45]" />
                <h2 className="font-display text-lg font-semibold text-[#24332D]">
                  Recommended Alternative Scholarships
                </h2>
              </div>
              <p className="text-xs text-[#52645C]">
                Based on your profile, these active verified schemes offer a stronger match:
              </p>
              <div className="grid sm:grid-cols-2 gap-4">
                {alternatives.map((alt) => (
                  <div
                    key={alt.scholarship.id}
                    className="rounded-xl bg-white border border-[#D4E6D8] p-4 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <EligibilityStatusText status={alt.eligibility.status} />
                        <span className="font-mono text-xs font-semibold text-[#145C45] tabular-nums">
                          {alt.scholarship.amount > 0
                            ? formatCurrency(alt.scholarship.amount, alt.scholarship.currency)
                            : 'Fee Waiver'}
                        </span>
                      </div>
                      <h3 className="mt-2 text-sm font-semibold text-[#24332D]">
                        {alt.scholarship.title}
                      </h3>
                      <p className="mt-1 text-xs text-[#52645C]">{alt.reason}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectAlternative(alt.scholarship.id)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#145C45] hover:underline self-start"
                    >
                      <span>Open details</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Right Column: Document Readiness & Source Metadata */}
        <div className="space-y-6">
          <section className="card-surface rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-[#24332D] inline-flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-[#145C45]" />
                <span>Document Readiness</span>
              </h2>
              <span className="font-mono text-sm font-semibold text-[#145C45] tabular-nums">
                {documentReadiness.percent}%
              </span>
            </div>

            <div className="h-2 w-full rounded-full bg-[#ECE6D8] overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${documentReadiness.percent}%` }}
                transition={{ duration: 0.45, ease: 'easeOut' }}
                className="h-full rounded-full bg-[#145C45]"
              />
            </div>
            <p className="text-xs text-[#52645C]">
              {documentReadiness.availableCount} of {documentReadiness.totalCount} required
              documents ready. Click any item to update your checklist.
            </p>

            <ul className="space-y-2">
              {documentReadiness.items.map((item) => (
                <li key={item.requiredName}>
                  <button
                    type="button"
                    disabled={item.source === 'uploaded'}
                    onClick={() => onToggleChecklistDoc(item.canonicalKey)}
                    className={`w-full text-left flex items-start gap-2.5 rounded-xl border px-3 py-2.5 text-xs transition-colors ${
                      item.available
                        ? 'border-[#C3DEC9] bg-[#EDF5F1]/60 text-[#145C45]'
                        : 'border-[#E3DCCD] bg-[#FAF8F3] text-[#24332D] hover:border-[#145C45]'
                    } disabled:cursor-default`}
                  >
                    {item.available ? (
                      <CheckSquare className="w-4 h-4 shrink-0 mt-0.5 text-[#145C45]" />
                    ) : (
                      <Square className="w-4 h-4 shrink-0 mt-0.5 text-[#7D8C85]" />
                    )}
                    <span className="min-w-0">
                      <span className="block font-medium">{item.requiredName}</span>
                      <span className="block text-[11px] text-[#52645C]">
                        {item.source === 'uploaded'
                          ? 'Available (uploaded to tracker)'
                          : item.source === 'checklist'
                            ? 'Available (marked ready)'
                            : 'Missing — mark ready when prepared'}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section className="card-surface rounded-2xl p-6 space-y-3 text-xs text-[#52645C]">
            <h2 className="font-display text-base font-semibold text-[#24332D]">
              Official Source & Verification
            </h2>
            <p>
              <strong className="text-[#24332D]">Provider:</strong> {scholarship.provider}
            </p>
            <p>
              <strong className="text-[#24332D]">Source reference:</strong>{' '}
              {sourceValid ? (
                <a
                  href={scholarship.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#145C45] underline underline-offset-2"
                >
                  {scholarship.sourceName || scholarship.sourceUrl}
                </a>
              ) : (
                scholarship.sourceName || scholarship.provider
              )}
            </p>
            <p className="tabular-nums">
              <strong className="text-[#24332D]">Last verified:</strong>{' '}
              {formatDate(scholarship.lastVerifiedDate)}
            </p>
            <div className="pt-2 border-t border-[#ECE6D8] flex items-start gap-2">
              <Calendar className="w-3.5 h-3.5 text-[#145C45] shrink-0 mt-0.5" />
              <span>
                {hasAnnouncedDeadline
                  ? expired
                    ? 'Deadline for this announced cycle has passed.'
                    : `${daysLeft} day${daysLeft === 1 ? '' : 's'} remaining until ${formatDate(scholarship.deadline)}.`
                  : 'Cycle dates are marked "Not announced". Confirm opening and closing dates on the official portal.'}
              </span>
            </div>
          </section>
        </div>
      </div>
    </motion.div>
  );
}
