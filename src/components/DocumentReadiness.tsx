import { useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  CheckCircle2,
  CheckSquare,
  FileCheck2,
  Lock,
  Square,
  XCircle,
} from 'lucide-react';
import {
  STANDARD_DOCUMENTS,
  getDocumentUsageCounts,
  matchDocumentKey,
} from '../lib/documents.ts';
import type { StudentMatchEntry } from '../lib/types.ts';
import { Button } from './ui/button.tsx';

interface DocumentReadinessProps {
  matches: StudentMatchEntry[];
  readyKeys: string[];
  uploadedLabels: string[];
  saving: boolean;
  onToggleKey: (key: string) => void;
  onViewDetails: (entry: StudentMatchEntry) => void;
  onOpenMyDocuments?: () => void;
}

export function DocumentReadiness({
  matches,
  readyKeys,
  uploadedLabels,
  saving,
  onToggleKey,
  onViewDetails,
  onOpenMyDocuments,
}: DocumentReadinessProps) {
  const readySet = useMemo(() => new Set(readyKeys), [readyKeys]);
  const uploadedKeySet = useMemo(
    () => new Set(uploadedLabels.map((l) => matchDocumentKey(l))),
    [uploadedLabels]
  );

  const usageCounts = useMemo(
    () => getDocumentUsageCounts(matches.map((m) => m.scholarship)),
    [matches]
  );

  const groups = useMemo(() => {
    const order = [
      'Identity & Bank',
      'Academic Records',
      'Financial & Category',
      'Special Certificates',
    ] as const;
    return order.map((cat) => ({
      category: cat,
      docs: STANDARD_DOCUMENTS.filter((d) => d.category === cat),
    }));
  }, []);

  const totalChecked = useMemo(() => {
    return STANDARD_DOCUMENTS.filter(
      (d) => readySet.has(d.key) || uploadedKeySet.has(d.key)
    ).length;
  }, [readySet, uploadedKeySet]);

  const overallPercent = Math.round((totalChecked / STANDARD_DOCUMENTS.length) * 100);

  const scholarshipReadinessList = useMemo(() => {
    return [...matches]
      .filter((m) => m.eligibility.status !== 'Not Eligible')
      .sort((a, b) => b.documentReadiness.percent - a.documentReadiness.percent);
  }, [matches]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#24332D]">
            Document Readiness Checklist
          </h1>
          <p className="mt-1 text-sm text-[#52645C]">
            Tick the documents you already have ready. Scholora automatically matches your
            checklist and uploaded files against each scholarship’s official requirements.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs text-[#52645C] whitespace-nowrap">
            {saving ? 'Saving checklist…' : 'Saved automatically'}
          </span>
          {onOpenMyDocuments && (
            <Button type="button" size="sm" onClick={onOpenMyDocuments}>
              Open My Documents
            </Button>
          )}
        </div>
      </div>

      {/* Overall Readiness Card */}
      <div className="card-surface rounded-2xl p-6 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#EDF5F1] text-[#145C45] flex items-center justify-center shrink-0">
              <FileCheck2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-[#24332D]">
                Master Vault Readiness
              </h2>
              <p className="text-xs text-[#52645C]">
                {totalChecked} of {STANDARD_DOCUMENTS.length} standard scholarship documents
                marked available or uploaded
              </p>
            </div>
          </div>
          <span className="font-mono text-2xl font-semibold text-[#145C45] tabular-nums">
            {overallPercent}%
          </span>
        </div>
        <div className="h-2.5 w-full rounded-full bg-[#ECE6D8] overflow-hidden">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${overallPercent}%` }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
            className="h-full rounded-full bg-[#145C45]"
          />
        </div>
        <p className="text-xs text-[#52645C] flex items-center gap-1.5">
          <Lock className="w-3.5 h-3.5 text-[#145C45] shrink-0" />
          <span>
            This checklist only tracks readiness. You upload official files directly on each
            scholarship’s portal (never share portal passwords).
          </span>
        </p>
      </div>

      {/* Checklist Groups */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {groups.map((group) => (
          <section key={group.category} className="card-surface rounded-2xl p-6 space-y-3">
            <h2 className="font-display text-base font-semibold text-[#24332D]">
              {group.category}
            </h2>
            <ul className="space-y-2.5">
              {group.docs.map((doc) => {
                const isUploaded = uploadedKeySet.has(doc.key);
                const isReady = readySet.has(doc.key) || isUploaded;
                const usedBy = usageCounts[doc.key] || 0;

                return (
                  <li key={doc.key}>
                    <button
                      type="button"
                      disabled={isUploaded}
                      onClick={() => onToggleKey(doc.key)}
                      className={`w-full text-left flex items-start justify-between gap-3 rounded-xl border p-3.5 transition-colors ${
                        isReady
                          ? 'border-[#C3DEC9] bg-[#EDF5F1]/65'
                          : 'border-[#E3DCCD] bg-[#FAF8F3] hover:border-[#145C45]'
                      } disabled:cursor-default`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        {isReady ? (
                          <CheckSquare className="w-4 h-4 text-[#145C45] shrink-0 mt-0.5" />
                        ) : (
                          <Square className="w-4 h-4 text-[#7D8C85] shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#24332D]">{doc.label}</p>
                          <p className="mt-0.5 text-xs text-[#52645C]">{doc.description}</p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <span
                          className={`text-[11px] font-semibold block ${
                            isReady ? 'text-[#145C45]' : 'text-[#8A691E]'
                          }`}
                        >
                          {isUploaded ? 'Uploaded' : isReady ? 'Ready' : 'Missing'}
                        </span>
                        {usedBy > 0 && (
                          <span className="text-[11px] text-[#52645C] tabular-nums">
                            {usedBy} scheme{usedBy === 1 ? '' : 's'}
                          </span>
                        )}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>

      {/* Per-Scholarship Document Readiness Breakdown */}
      <section className="card-surface rounded-2xl p-6 space-y-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#24332D]">
            Readiness by Eligible / Pending Scholarship
          </h2>
          <p className="text-xs text-[#52645C] mt-0.5">
            Shows exact available and missing documents for scholarships you can target.
          </p>
        </div>

        {scholarshipReadinessList.length === 0 ? (
          <p className="text-sm text-[#52645C] py-4">
            Complete your student profile to see document readiness for matching scholarships.
          </p>
        ) : (
          <div className="divide-y divide-[#ECE6D8]">
            {scholarshipReadinessList.map((entry) => {
              const { scholarship, documentReadiness } = entry;
              return (
                <div key={scholarship.id} className="py-4 space-y-2.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onViewDetails(entry)}
                      className="text-sm font-semibold text-[#24332D] hover:text-[#145C45] text-left"
                    >
                      {scholarship.title}
                    </button>
                    <span className="font-mono text-xs font-semibold text-[#145C45] tabular-nums shrink-0">
                      {documentReadiness.availableCount}/{documentReadiness.totalCount} ready (
                      {documentReadiness.percent}%)
                    </span>
                  </div>

                  <div className="h-1.5 w-full rounded-full bg-[#ECE6D8] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#145C45] transition-all duration-300"
                      style={{ width: `${documentReadiness.percent}%` }}
                    />
                  </div>

                  <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
                    {documentReadiness.items.map((item) => (
                      <span
                        key={item.requiredName}
                        className={`inline-flex items-center gap-1 ${
                          item.available ? 'text-[#145C45]' : 'text-[#8C3B32]'
                        }`}
                      >
                        {item.available ? (
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span>
                          {item.requiredName}
                          {item.source === 'uploaded' && item.verificationStatus
                            ? ` (${item.verificationStatus})`
                            : ''}
                        </span>
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
