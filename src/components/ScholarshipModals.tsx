import React, { useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  BookmarkCheck,
  Calendar,
  CheckCircle2,
  ExternalLink,
  FileUp,
  Info,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '../lib/api.ts';
import type { EligibilityResult, Scholarship, StudentProfile } from '../lib/types.ts';
import {
  daysUntilDeadline,
  formatCurrency,
  formatDate,
  getDisplayDeadline,
  isValidHttpUrl,
} from '../lib/types.ts';
import { EligibilityStatusText, ScholarshipStatusText } from './StatusText.tsx';

interface DetailsModalProps {
  scholarship: Scholarship | null;
  eligibility?: EligibilityResult | null;
  isSaved: boolean;
  hasApplied: boolean;
  onClose: () => void;
  onToggleSave: (scholarship: Scholarship) => void;
  onApply: (scholarship: Scholarship) => void;
}

export function ScholarshipDetailsModal({
  scholarship,
  eligibility,
  isSaved,
  hasApplied,
  onClose,
  onToggleSave,
  onApply,
}: DetailsModalProps) {
  if (!scholarship) return null;
  const hasAnnouncedDeadline = Boolean(
    scholarship.deadline && /^\d{4}-\d{2}-\d{2}$/.test(scholarship.deadline)
  );
  const daysLeft = hasAnnouncedDeadline ? daysUntilDeadline(scholarship.deadline) : 9999;
  const expired = scholarship.applicationStatus === 'Closed' || (hasAnnouncedDeadline && daysLeft < 0);
  const officialLinkValid = Boolean(scholarship.officialUrl && isValidHttpUrl(scholarship.officialUrl));
  const sourceLinkValid = Boolean(scholarship.sourceUrl && isValidHttpUrl(scholarship.sourceUrl));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#24332D]/45 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="scholarship-detail-title"
    >
      <div className="relative w-full max-w-2xl rounded-2xl bg-white border border-[#DDD5C4] shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 bg-white/95 backdrop-blur-sm border-b border-[#E3DCCD] px-6 py-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#52645C] mb-1.5">
              <span>{scholarship.providerType}</span>
              <span aria-hidden="true">·</span>
              <span>
                {scholarship.scope === 'State' && scholarship.targetState
                  ? scholarship.targetState
                  : 'National'}
              </span>
              <span aria-hidden="true">·</span>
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
            </div>
            <h2
              id="scholarship-detail-title"
              className="font-display text-xl sm:text-2xl font-semibold text-[#24332D]"
            >
              {scholarship.title}
            </h2>
            <p className="text-sm text-[#52645C] mt-0.5">{scholarship.provider}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close scholarship details"
            className="p-2 rounded-lg text-[#52645C] hover:text-[#24332D] hover:bg-[#F4F0E6] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 border-y border-[#E3DCCD]">
            <div>
              <p className="text-xs text-[#52645C]">Award / Benefit</p>
              <p className="mt-1 font-mono font-semibold text-[#145C45] tabular-nums">
                {scholarship.amount > 0
                  ? formatCurrency(scholarship.amount, scholarship.currency)
                  : 'Fee Reimbursement'}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#52645C]">Opening Date</p>
              <p className="mt-1 text-sm font-semibold text-[#24332D] tabular-nums">
                {scholarship.openingDate ? formatDate(scholarship.openingDate) : 'Not announced'}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#52645C]">Last Date</p>
              <p className="mt-1 text-sm font-semibold text-[#24332D] tabular-nums">
                {getDisplayDeadline(scholarship)}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#52645C]">Income Ceiling</p>
              <p className="mt-1 font-mono text-sm font-semibold text-[#24332D] tabular-nums">
                {scholarship.maxAnnualIncome
                  ? formatCurrency(scholarship.maxAnnualIncome, scholarship.currency)
                  : 'No Limit'}
              </p>
            </div>
          </div>

          <div>
            <h3 className="font-display text-sm font-semibold text-[#24332D] mb-1.5">
              Scholarship Amount & Benefits
            </h3>
            <p className="text-sm leading-relaxed text-[#24332D]">
              {scholarship.benefitSummary || scholarship.description}
            </p>
          </div>

          <div>
            <h3 className="font-display text-sm font-semibold text-[#24332D] mb-1.5">
              Overview
            </h3>
            <p className="text-sm leading-relaxed text-[#52645C]">{scholarship.description}</p>
          </div>

          {eligibility && (
            <div className="rounded-xl bg-[#F4F0E6] border border-[#E3DCCD] p-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-display text-sm font-semibold text-[#24332D]">
                  Your Rule-Based Eligibility Check
                </h3>
                <EligibilityStatusText status={eligibility.status} />
              </div>
              {eligibility.matchedReasons.length > 0 && (
                <ul className="space-y-1.5">
                  {eligibility.matchedReasons.map((reason) => (
                    <li key={reason} className="flex items-start gap-2 text-xs text-[#145C45]">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>{reason}</span>
                    </li>
                  ))}
                </ul>
              )}
              {eligibility.unmetReasons.length > 0 && (
                <ul className="space-y-1.5">
                  {eligibility.unmetReasons.map((reason) => (
                    <li key={reason} className="flex items-start gap-2 text-xs text-[#8C3B32]">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>{reason}</span>
                    </li>
                  ))}
                </ul>
              )}
              {eligibility.missingProfileFields.length > 0 && (
                <div className="text-xs text-[#8A691E] flex items-start gap-2">
                  <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>
                    Complete profile to confirm: {eligibility.missingProfileFields.join(', ')}.
                  </span>
                </div>
              )}
              <p className="text-[11px] text-[#52645C] pt-2 border-t border-[#DDD5C4]">
                {eligibility.disclaimer}
              </p>
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-5">
            <div>
              <h3 className="font-display text-sm font-semibold text-[#24332D] mb-2">
                Eligibility & Qualification
              </h3>
              <dl className="space-y-2.5 text-sm">
                <div>
                  <dt className="text-xs text-[#52645C]">Education Qualification</dt>
                  <dd className="text-[#24332D]">
                    {scholarship.educationQualification || scholarship.educationLevel}
                  </dd>
                </div>
                {scholarship.eligibilityCriteriaNote && (
                  <div>
                    <dt className="text-xs text-[#52645C]">Eligibility Details</dt>
                    <dd className="text-[#24332D]">{scholarship.eligibilityCriteriaNote}</dd>
                  </div>
                )}
                <div>
                  <dt className="text-xs text-[#52645C]">Family Annual Income Requirement</dt>
                  <dd className="text-[#24332D]">
                    {scholarship.incomeRequirementNote ||
                      (scholarship.maxAnnualIncome
                        ? `Up to ${formatCurrency(scholarship.maxAnnualIncome, scholarship.currency)} per year`
                        : 'No income ceiling announced')}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#52645C]">Applicable Categories</dt>
                  <dd className="text-[#24332D]">{scholarship.eligibleCategories.join(', ')}</dd>
                </div>
              </dl>
            </div>

            <div>
              <h3 className="font-display text-sm font-semibold text-[#24332D] mb-2">
                Required Documents
              </h3>
              <ul className="space-y-1.5 text-sm text-[#52645C]">
                {scholarship.requiredDocuments.map((doc) => (
                  <li key={doc} className="flex items-start gap-2">
                    <span className="text-[#145C45] font-semibold">·</span>
                    <span>{doc}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-5 pt-4 border-t border-[#ECE6D8] space-y-1.5 text-xs text-[#52645C]">
                <p>
                  <strong className="text-[#24332D]">Source:</strong>{' '}
                  {sourceLinkValid ? (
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
                {scholarship.scholarshipTypes && scholarship.scholarshipTypes.length > 0 && (
                  <p>
                    <strong className="text-[#24332D]">Categories:</strong>{' '}
                    {scholarship.scholarshipTypes.join(' · ')}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-[#52645C]">
            <Calendar className="w-3.5 h-3.5 text-[#145C45]" />
            <span>
              {hasAnnouncedDeadline
                ? expired
                  ? 'Application deadline has passed'
                  : daysLeft === 0
                    ? 'Last day to apply today'
                    : `${daysLeft} day${daysLeft === 1 ? '' : 's'} remaining until ${formatDate(scholarship.deadline)}`
                : 'Application dates for the active cycle are marked "Not announced" — verify on the official portal before applying.'}
            </span>
          </div>
        </div>

        <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-3 bg-[#FAF8F3] border-t border-[#E3DCCD] px-6 py-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleSave(scholarship)}
              className="inline-flex items-center gap-2 rounded-xl border border-[#DDD5C4] bg-white px-4 py-2.5 text-sm font-medium text-[#24332D] hover:bg-[#F4F0E6] transition-colors whitespace-nowrap"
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
            <button
              type="button"
              disabled={hasApplied || expired}
              onClick={() => onApply(scholarship)}
              className="inline-flex items-center justify-center rounded-xl border border-[#145C45] bg-white px-4 py-2.5 text-sm font-semibold text-[#145C45] hover:bg-[#EDF5F1] disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              {hasApplied ? 'Tracked in App' : 'Track Application'}
            </button>
          </div>

          {officialLinkValid && (
            <a
              href={scholarship.officialUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-[#145C45] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0E4332] transition-colors whitespace-nowrap"
            >
              <span>Official Portal</span>
              <ExternalLink className="w-4 h-4" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

interface ApplyModalProps {
  scholarship: Scholarship | null;
  profile: StudentProfile | null;
  onClose: () => void;
  onSubmitted: () => void;
}

interface StagedFile {
  file: File;
  label: string;
}

export function ApplicationModal({
  scholarship,
  profile,
  onClose,
  onSubmitted,
}: ApplyModalProps) {
  const [statement, setStatement] = useState('');
  const [percentage, setPercentage] = useState(
    profile?.academicPercentage !== null && profile?.academicPercentage !== undefined
      ? String(profile.academicPercentage)
      : ''
  );
  const [income, setIncome] = useState(
    profile?.familyAnnualIncome !== null && profile?.familyAnnualIncome !== undefined
      ? String(profile.familyAnnualIncome)
      : ''
  );
  const [files, setFiles] = useState<StagedFile[]>([]);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!scholarship) return null;

  const handleFileAdd = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    setError('');
    const next: StagedFile[] = [...files];
    for (const file of selected) {
      if (next.length >= 5) {
        setError('You can attach up to 5 documents per application.');
        break;
      }
      if (file.size > 5 * 1024 * 1024) {
        setError(`${file.name} exceeds the 5 MB limit.`);
        continue;
      }
      const suggestedLabel =
        scholarship.requiredDocuments[next.length] || 'Supporting Document';
      next.push({ file, label: suggestedLabel });
    }
    setFiles(next);
    e.target.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const pct = Number(percentage);
    const inc = Number(income);
    if (!percentage || Number.isNaN(pct) || pct < 0 || pct > 100) {
      setError('Enter a valid academic percentage between 0 and 100.');
      return;
    }
    if (!income || Number.isNaN(inc) || inc < 0) {
      setError('Enter a valid annual family income.');
      return;
    }
    if (statement.trim().length < 20) {
      setError('Statement of purpose must be at least 20 characters.');
      return;
    }

    const formData = new FormData();
    formData.append('scholarshipId', scholarship.id);
    formData.append('statementOfPurpose', statement.trim());
    formData.append('academicPercentage', String(pct));
    formData.append('familyAnnualIncome', String(inc));
    formData.append('documentLabels', JSON.stringify(files.map((f) => f.label)));
    for (const f of files) {
      formData.append('documents', f.file);
    }

    setSubmitting(true);
    try {
      await api.submitApplication(formData);
      onSubmitted();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit application.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#24332D]/45 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="apply-modal-title"
    >
      <div className="relative w-full max-w-xl rounded-2xl bg-white border border-[#DDD5C4] shadow-xl max-h-[92vh] overflow-y-auto">
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 bg-white border-b border-[#E3DCCD] px-6 py-4">
          <div>
            <p className="text-xs text-[#52645C]">Track Application & Documents</p>
            <h2
              id="apply-modal-title"
              className="font-display text-lg font-semibold text-[#24332D] mt-0.5"
            >
              {scholarship.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close application form"
            className="p-2 rounded-lg text-[#52645C] hover:bg-[#F4F0E6]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="px-6 py-5 space-y-5">
          {scholarship.officialUrl && isValidHttpUrl(scholarship.officialUrl) && (
            <div className="rounded-xl bg-[#EDF5F1] border border-[#C3DEC9] px-4 py-3 text-xs text-[#145C45] flex flex-wrap items-center justify-between gap-2">
              <span>
                Remember to also submit your official application on the provider portal.
              </span>
              <a
                href={scholarship.officialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold underline"
              >
                <span>Open official portal</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}

          {error && (
            <div className="rounded-xl bg-[#FDF2F2] border border-[#F1C5C5] px-4 py-3 text-sm text-[#8C2B2B]">
              {error}
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-[#24332D] mb-1.5">
                Academic percentage (%)
              </label>
              <input
                type="number"
                step="0.01"
                min={0}
                max={100}
                value={percentage}
                onChange={(e) => setPercentage(e.target.value)}
                placeholder="e.g. 84.5"
                className="w-full rounded-xl border border-[#DDD5C4] bg-white px-3.5 py-2.5 text-sm font-mono tabular-nums focus:border-[#145C45] focus:outline-none"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#24332D] mb-1.5">
                Family annual income (INR)
              </label>
              <input
                type="number"
                min={0}
                value={income}
                onChange={(e) => setIncome(e.target.value)}
                placeholder="e.g. 320000"
                className="w-full rounded-xl border border-[#DDD5C4] bg-white px-3.5 py-2.5 text-sm font-mono tabular-nums focus:border-[#145C45] focus:outline-none"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#24332D] mb-1.5">
              Statement of purpose / application notes
            </label>
            <textarea
              rows={4}
              value={statement}
              onChange={(e) => setStatement(e.target.value)}
              placeholder="Briefly describe your academic goals, achievements, and official application reference if already submitted."
              className="w-full rounded-xl border border-[#DDD5C4] bg-white px-3.5 py-2.5 text-sm leading-relaxed focus:border-[#145C45] focus:outline-none"
              required
            />
            <p className="mt-1 text-xs text-[#52645C] tabular-nums">
              {statement.trim().length} / 2500 characters (minimum 20)
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#24332D] mb-1.5">
              Supporting documents (protected upload)
            </label>
            <p className="text-xs text-[#52645C] mb-2.5">
              Suggested: {scholarship.requiredDocuments.join(', ')}. Accepted: PDF, PNG, JPG,
              WEBP, DOC, DOCX (max 5 MB each, up to 5 files).
            </p>
            <label className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#B8C4BC] bg-[#F4F0E6]/60 px-4 py-5 cursor-pointer hover:border-[#145C45] hover:bg-[#EDF5F1]/60 transition-colors">
              <FileUp className="w-5 h-5 text-[#145C45] mb-1.5" />
              <span className="text-sm font-medium text-[#145C45]">Choose files to attach</span>
              <span className="text-xs text-[#52645C] mt-0.5">
                Stored privately and visible only to you and reviewers
              </span>
              <input
                type="file"
                multiple
                accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx"
                onChange={handleFileAdd}
                className="sr-only"
              />
            </label>

            {files.length > 0 && (
              <ul className="mt-3 space-y-2">
                {files.map((item, index) => (
                  <li
                    key={`${item.file.name}-${index}`}
                    className="flex flex-col sm:flex-row sm:items-center gap-2 rounded-xl border border-[#E3DCCD] bg-[#FAF8F3] p-3"
                  >
                    <input
                      type="text"
                      value={item.label}
                      onChange={(e) => {
                        const updated = [...files];
                        updated[index] = { ...item, label: e.target.value };
                        setFiles(updated);
                      }}
                      aria-label="Document label"
                      className="flex-1 rounded-lg border border-[#DDD5C4] bg-white px-2.5 py-1.5 text-xs text-[#24332D] focus:border-[#145C45] focus:outline-none"
                    />
                    <span className="text-xs text-[#52645C] truncate max-w-[160px]">
                      {item.file.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => setFiles(files.filter((_, i) => i !== index))}
                      aria-label="Remove file"
                      className="p-1.5 text-[#8C3B32] hover:bg-[#FDF2F2] rounded-lg self-end sm:self-auto"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#E3DCCD]">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#DDD5C4] bg-white px-4 py-2.5 text-sm font-medium text-[#24332D] hover:bg-[#F4F0E6]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-[#145C45] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0E4332] disabled:opacity-60 transition-colors"
            >
              {submitting ? 'Saving…' : 'Save & track application'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
