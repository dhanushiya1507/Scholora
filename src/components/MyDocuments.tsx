import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FilePlus2,
  FileText,
  Lock,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import { api } from '../lib/api.ts';
import type {
  DocumentVerificationStatus,
  StudentMatchEntry,
  StudentVaultDocument,
  VaultDocumentType,
} from '../lib/types.ts';
import { VAULT_DOCUMENT_TYPES, formatDate } from '../lib/types.ts';
import { EligibilityStatusText } from './StatusText.tsx';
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

const ALLOWED_TYPES = new Set(['application/pdf', 'image/jpeg', 'image/png']);
const ALLOWED_EXT_RE = /\.(pdf|jpe?g|png)$/i;
const MAX_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function guessDocTypeFromFilename(filename: string): VaultDocumentType {
  const lower = filename.toLowerCase();
  if (/aadhaar|aadhar|uid/.test(lower)) return 'Aadhaar Card';
  if (/income/.test(lower)) return 'Income Certificate';
  if (/community|caste|ews|obc|mbc/.test(lower)) return 'Community Certificate';
  if (/10th|sslc|class.?10/.test(lower)) return '10th Marksheet';
  if (/12th|hsc|class.?12/.test(lower)) return '12th Marksheet';
  if (/college.?id|student.?id|id.?card/.test(lower)) return 'College ID';
  if (/bonafide|enrollment|umis/.test(lower)) return 'Bonafide Certificate';
  if (/bank|passbook|ifsc/.test(lower)) return 'Bank Passbook';
  return 'Aadhaar Card';
}

function VerificationText({ status }: { status: DocumentVerificationStatus }) {
  if (status === 'Verified') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#145C45]">
        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
        Verified
      </span>
    );
  }
  if (status === 'Rejected') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#8C3B32]">
        <XCircle className="w-3.5 h-3.5 shrink-0" />
        Verification Rejected
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#8A691E]">
      <Clock className="w-3.5 h-3.5 shrink-0" />
      Pending Verification
    </span>
  );
}

interface MyDocumentsProps {
  documents: StudentVaultDocument[];
  loading: boolean;
  error: string;
  matches: StudentMatchEntry[];
  onDocumentsChanged: () => Promise<void> | void;
  onViewScholarship: (scholarshipId: string) => void;
}

export function MyDocuments({
  documents,
  loading,
  error,
  matches,
  onDocumentsChanged,
  onViewScholarship,
}: MyDocumentsProps) {
  const addFileInputRef = useRef<HTMLInputElement>(null);
  const replaceFileInputRef = useRef<HTMLInputElement>(null);

  // Pending upload picked via "+ Add Document"
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [pendingDocType, setPendingDocType] = useState<VaultDocumentType>('Aadhaar Card');
  const [replaceTargetId, setReplaceTargetId] = useState<string | null>(null);
  const [replaceTargetType, setReplaceTargetType] = useState<VaultDocumentType | null>(null);

  // Action states
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteDoc, setConfirmDeleteDoc] = useState<StudentVaultDocument | null>(null);
  const [actionFeedback, setActionFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  // Authenticated Preview modal
  const [previewDoc, setPreviewDoc] = useState<StudentVaultDocument | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewMime, setPreviewMime] = useState<string>('');
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState('');

  // Toggle for scholarship readiness section
  const [showNeedsVerification, setShowNeedsVerification] = useState(false);

  // Revoke object URL on unmount or modal close
  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const docsByType = useMemo(() => {
    const map = new Map<VaultDocumentType, StudentVaultDocument>();
    for (const doc of documents) {
      map.set(doc.documentType, doc);
    }
    return map;
  }, [documents]);

  const uploadedTypeCount = useMemo(
    () => VAULT_DOCUMENT_TYPES.filter((type) => docsByType.has(type)).length,
    [docsByType]
  );
  const verifiedTypeCount = useMemo(
    () =>
      VAULT_DOCUMENT_TYPES.filter((type) => docsByType.get(type)?.verificationStatus === 'Verified')
        .length,
    [docsByType]
  );
  const completionPercent = Math.round((uploadedTypeCount / VAULT_DOCUMENT_TYPES.length) * 100);

  const scholarshipTargets = useMemo(() => {
    return matches
      .filter((m) =>
        showNeedsVerification
          ? m.eligibility.status === 'Eligible' || m.eligibility.status === 'Needs Verification'
          : m.eligibility.status === 'Eligible'
      )
      .sort((a, b) => {
        if (a.eligibility.status !== b.eligibility.status) {
          return a.eligibility.status === 'Eligible' ? -1 : 1;
        }
        return b.documentReadiness.percent - a.documentReadiness.percent;
      });
  }, [matches, showNeedsVerification]);

  const validatePickedFile = (file: File): string | null => {
    if (!ALLOWED_TYPES.has(file.type) || !ALLOWED_EXT_RE.test(file.name)) {
      return 'Only PDF, JPG, and PNG files are allowed.';
    }
    if (file.size === 0) {
      return 'The selected file is empty.';
    }
    if (file.size > MAX_SIZE_BYTES) {
      return `File is too large (${formatBytes(file.size)}). Maximum allowed size is 5 MB.`;
    }
    return null;
  };

  // Triggered directly by "+ Add Document" — immediately opens device file picker
  const handleAddClick = () => {
    setActionFeedback(null);
    setReplaceTargetType(null);
    if (addFileInputRef.current) {
      addFileInputRef.current.value = '';
      addFileInputRef.current.click();
    }
  };

  // Triggered by a specific slot's "Upload" button
  const handleSlotUploadClick = (docType: VaultDocumentType) => {
    setActionFeedback(null);
    setReplaceTargetType(docType);
    if (addFileInputRef.current) {
      addFileInputRef.current.value = '';
      addFileInputRef.current.click();
    }
  };

  const handleAddFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const validationError = validatePickedFile(file);
    if (validationError) {
      setActionFeedback({ type: 'err', text: validationError });
      return;
    }

    // If user clicked a specific document slot, upload directly without extra step
    if (replaceTargetType) {
      setUploading(true);
      setActionFeedback(null);
      try {
        const res = await api.uploadVaultDocument(file, replaceTargetType);
        await onDocumentsChanged();
        setActionFeedback({
          type: 'ok',
          text: `${replaceTargetType} ${res.replaced ? 'replaced' : 'uploaded'} successfully. Status: Uploaded · Pending Verification.`,
        });
      } catch (err) {
        setActionFeedback({
          type: 'err',
          text: err instanceof Error ? err.message : 'Unable to upload document.',
        });
      } finally {
        setUploading(false);
        setReplaceTargetType(null);
      }
      return;
    }

    // User clicked "+ Add Document": open concise type confirmation modal
    setPendingDocType(guessDocTypeFromFilename(file.name));
    setPendingFile(file);
  };

  const handleConfirmPendingUpload = async () => {
    if (!pendingFile) return;
    setUploading(true);
    setActionFeedback(null);
    try {
      const res = await api.uploadVaultDocument(pendingFile, pendingDocType);
      setPendingFile(null);
      await onDocumentsChanged();
      setActionFeedback({
        type: 'ok',
        text: `${pendingDocType} ${res.replaced ? 'updated' : 'uploaded'} securely. Upload does not imply verification — it is marked Pending Verification.`,
      });
    } catch (err) {
      setActionFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to upload document.',
      });
    } finally {
      setUploading(false);
    }
  };

  const handleReplaceClick = (doc: StudentVaultDocument) => {
    setActionFeedback(null);
    setReplaceTargetId(doc.id);
    if (replaceFileInputRef.current) {
      replaceFileInputRef.current.value = '';
      replaceFileInputRef.current.click();
    }
  };

  const handleReplaceFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetId = replaceTargetId;
    setReplaceTargetId(null);
    if (!file || !targetId) return;

    const validationError = validatePickedFile(file);
    if (validationError) {
      setActionFeedback({ type: 'err', text: validationError });
      return;
    }

    setUploading(true);
    setActionFeedback(null);
    try {
      const res = await api.replaceVaultDocument(targetId, file);
      await onDocumentsChanged();
      setActionFeedback({
        type: 'ok',
        text: `${res.document.documentType} replaced cleanly. Verification status reset to Pending Verification.`,
      });
    } catch (err) {
      setActionFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to replace document.',
      });
    } finally {
      setUploading(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteDoc) return;
    setDeletingId(confirmDeleteDoc.id);
    setActionFeedback(null);
    try {
      await api.deleteVaultDocument(confirmDeleteDoc.id);
      const deletedType = confirmDeleteDoc.documentType;
      setConfirmDeleteDoc(null);
      await onDocumentsChanged();
      setActionFeedback({
        type: 'ok',
        text: `${deletedType} deleted from your secure vault.`,
      });
    } catch (err) {
      setActionFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to delete document.',
      });
    } finally {
      setDeletingId(null);
    }
  };

  const handleOpenPreview = async (doc: StudentVaultDocument) => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
    setPreviewDoc(doc);
    setPreviewError('');
    setPreviewMime(doc.mimeType);
    setPreviewLoading(true);
    try {
      const res = await api.fetchVaultPreviewBlobUrl(doc.id);
      setPreviewUrl(res.url);
      setPreviewMime(res.mimeType || doc.mimeType);
    } catch (err) {
      setPreviewError(err instanceof Error ? err.message : 'Unable to preview document.');
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleClosePreview = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setPreviewUrl(null);
    setPreviewDoc(null);
    setPreviewError('');
  };

  const handleDownload = async (doc: StudentVaultDocument) => {
    setActionFeedback(null);
    try {
      await api.downloadVaultDocument(doc.id, doc.originalName);
    } catch (err) {
      setActionFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not download document.',
      });
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-32 w-full rounded-2xl" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-36 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-7">
      {/* Hidden native file pickers */}
      <input
        ref={addFileInputRef}
        type="file"
        accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
        onChange={handleAddFileSelected}
        className="sr-only"
        aria-label="Select document file to upload"
      />
      <input
        ref={replaceFileInputRef}
        type="file"
        accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
        onChange={handleReplaceFileSelected}
        className="sr-only"
        aria-label="Select replacement document file"
      />

      {/* Header + prominent "+ Add Document" button */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#24332D]">
            My Documents
          </h1>
          <p className="mt-1 text-sm text-[#52645C]">
            Upload and manage your PDF, JPG, or PNG scholarship documents (max 5 MB each) in
            private, authenticated storage.
          </p>
        </div>
        <Button
          type="button"
          size="lg"
          onClick={handleAddClick}
          disabled={uploading}
          className="self-start sm:self-auto shadow-sm"
        >
          <FilePlus2 className="w-4 h-4" />
          <span>{uploading ? 'Uploading…' : '+ Add Document'}</span>
        </Button>
      </div>

      {/* Feedback Banner */}
      {actionFeedback && (
        <div
          role={actionFeedback.type === 'err' ? 'alert' : 'status'}
          className={`rounded-xl px-4 py-3 text-sm flex items-start gap-2.5 border ${
            actionFeedback.type === 'ok'
              ? 'bg-[#EDF5F1] border-[#C3DEC9] text-[#145C45]'
              : 'bg-[#FDF2F2] border-[#F1C5C5] text-[#8C2B2B]'
          }`}
        >
          {actionFeedback.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span>{actionFeedback.text}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl bg-[#FDF2F2] border border-[#F1C5C5] px-4 py-3 text-sm text-[#8C2B2B]"
        >
          {error}
        </div>
      )}

      {/* Document Completion Progress Card */}
      <Card className="p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-semibold text-[#24332D]">
              Document Completion Progress
            </h2>
            <p className="text-xs text-[#52645C]">
              {uploadedTypeCount} of {VAULT_DOCUMENT_TYPES.length} core scholarship documents
              uploaded ·{' '}
              <span className="font-semibold text-[#145C45] tabular-nums">
                {verifiedTypeCount} verified
              </span>{' '}
              by an authorized reviewer
            </p>
          </div>
          <span className="font-mono text-3xl font-semibold text-[#145C45] tabular-nums">
            {completionPercent}%
          </span>
        </div>

        <Progress
          value={completionPercent}
          aria-label={`Document upload completion ${completionPercent}%`}
          indicatorClassName="bg-[#145C45]"
        />

        <div className="flex items-start gap-2 rounded-xl bg-[#FAF8F3] border border-[#E3DCCD] px-4 py-3 text-xs text-[#52645C]">
          <Lock className="w-4 h-4 text-[#145C45] shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong className="text-[#24332D]">Private & separate verification:</strong> Files are
            stored securely outside public URLs and are accessible only to you and authorized
            administrators. Uploading a file marks it as <strong>Pending Verification</strong> —
            document validity is always verified separately.
          </p>
        </div>
      </Card>

      {/* Core 8 Document Slots */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h2 className="font-display text-lg font-semibold text-[#24332D]">
            Required Document Vault ({uploadedTypeCount}/{VAULT_DOCUMENT_TYPES.length})
          </h2>
          <p className="text-xs text-[#52645C]">Accepted formats: PDF, JPG, PNG · Max 5 MB</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {VAULT_DOCUMENT_TYPES.map((docType, idx) => {
            const doc = docsByType.get(docType);
            return (
              <motion.div
                key={docType}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, delay: idx * 0.03 }}
                className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-all ${
                  doc
                    ? 'border-[#C3DEC9] bg-white shadow-[0_1px_2px_rgba(20,92,69,0.04)]'
                    : 'border-dashed border-[#D5CCB8] bg-[#FAF8F3]'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                          doc
                            ? 'bg-[#EDF5F1] text-[#145C45]'
                            : 'bg-[#ECE6D8] text-[#52645C]'
                        }`}
                      >
                        <FileText className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-display text-sm font-semibold text-[#24332D]">
                          {docType}
                        </h3>
                        {doc ? (
                          <p
                            className="text-xs text-[#52645C] truncate max-w-[240px]"
                            title={doc.originalName}
                          >
                            {doc.originalName}
                          </p>
                        ) : (
                          <p className="text-xs text-[#7D8C85]">Not uploaded yet</p>
                        )}
                      </div>
                    </div>
                    <span
                      className={`text-[11px] font-semibold shrink-0 ${
                        doc ? 'text-[#145C45]' : 'text-[#8C3B32]'
                      }`}
                    >
                      {doc ? doc.uploadStatus : 'Missing'}
                    </span>
                  </div>

                  {doc && (
                    <div className="pt-2 border-t border-[#ECE6D8] flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-[#52645C]">
                      <span className="tabular-nums">
                        {formatBytes(doc.sizeBytes)} · Uploaded {formatDate(doc.updatedAt)}
                      </span>
                      <VerificationText status={doc.verificationStatus} />
                    </div>
                  )}

                  {doc?.reviewerNotes && (
                    <p className="rounded-lg bg-[#FAF8F3] border border-[#ECE6D8] px-3 py-2 text-xs text-[#52645C]">
                      <strong className="text-[#24332D]">Reviewer note:</strong>{' '}
                      {doc.reviewerNotes}
                    </p>
                  )}
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {doc ? (
                    <>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleOpenPreview(doc)}
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Preview</span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleDownload(doc)}
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download</span>
                      </Button>
                      <Button
                        type="button"
                        variant="emeraldOutline"
                        size="sm"
                        disabled={uploading}
                        onClick={() => handleReplaceClick(doc)}
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Replace</span>
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        disabled={deletingId === doc.id}
                        onClick={() => setConfirmDeleteDoc(doc)}
                        className="sm:ml-auto"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </Button>
                    </>
                  ) : (
                    <Button
                      type="button"
                      variant="emeraldOutline"
                      size="sm"
                      disabled={uploading}
                      onClick={() => handleSlotUploadClick(docType)}
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload {docType}</span>
                    </Button>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Feature 3: Smart Document & Eligibility Connection */}
      <Card className="p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#24332D]">
              Document Readiness for Eligible Scholarships
            </h2>
            <p className="text-xs text-[#52645C] mt-0.5">
              Connected live to your uploaded vault documents and eligibility results. Upload
              status is tracked separately from official verification.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-[#24332D] cursor-pointer self-start sm:self-auto">
            <input
              type="checkbox"
              checked={showNeedsVerification}
              onChange={(e) => setShowNeedsVerification(e.target.checked)}
              className="rounded border-[#DDD5C4] text-[#145C45] focus:ring-[#145C45]"
            />
            <span>Include Needs Verification</span>
          </label>
        </div>

        {scholarshipTargets.length === 0 ? (
          <div className="rounded-xl border border-[#ECE6D8] bg-[#FAF8F3] p-6 text-center space-y-1">
            <p className="text-sm font-medium text-[#24332D]">
              No {showNeedsVerification ? 'matching' : 'eligible'} scholarships found yet
            </p>
            <p className="text-xs text-[#52645C]">
              Complete your student profile or toggle “Include Needs Verification” above to inspect
              required documents for pending schemes.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#ECE6D8]">
            {scholarshipTargets.map((entry) => {
              const { scholarship, eligibility, documentReadiness } = entry;
              const missingItems = documentReadiness.items.filter((i) => !i.available);
              return (
                <div key={scholarship.id} className="py-5 first:pt-1 last:pb-1 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <div className="space-y-1">
                      <button
                        type="button"
                        onClick={() => onViewScholarship(scholarship.id)}
                        className="font-display text-sm sm:text-base font-semibold text-[#24332D] hover:text-[#145C45] text-left"
                      >
                        {scholarship.title}
                      </button>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#52645C]">
                        <EligibilityStatusText status={eligibility.status} />
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {documentReadiness.uploadedCount} uploaded ·{' '}
                          {documentReadiness.verifiedCount} verified ·{' '}
                          {missingItems.length} missing
                        </span>
                      </div>
                    </div>
                    <span className="font-mono text-sm font-semibold text-[#145C45] tabular-nums shrink-0">
                      {documentReadiness.percent}% ready
                    </span>
                  </div>

                  <Progress
                    value={documentReadiness.percent}
                    className="h-2"
                    aria-label={`${scholarship.title} document readiness ${documentReadiness.percent}%`}
                    indicatorClassName={
                      documentReadiness.percent === 100 ? 'bg-[#145C45]' : 'bg-[#38A581]'
                    }
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-1">
                    {documentReadiness.items.map((item) => {
                      const isUploaded = item.source === 'uploaded';
                      const isVerified = item.verificationStatus === 'Verified';
                      const isRejected = item.verificationStatus === 'Rejected';
                      return (
                        <div
                          key={item.requiredName}
                          className={`rounded-lg border px-3 py-2 text-xs flex items-start gap-2 ${
                            isVerified
                              ? 'border-[#B9DBC6] bg-[#EDF5F1] text-[#145C45]'
                              : isRejected
                                ? 'border-[#E7C2BD] bg-[#FDF2F2] text-[#8C3B32]'
                                : item.available
                                  ? 'border-[#E5D6AD] bg-[#FBF7EC] text-[#6E5317]'
                                  : 'border-[#ECE6D8] bg-[#FAF8F3] text-[#8C3B32]'
                          }`}
                        >
                          {isVerified ? (
                            <ShieldCheck className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                          ) : isRejected ? (
                            <XCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                          ) : item.available ? (
                            <Clock className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                          ) : (
                            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                          )}
                          <div className="min-w-0">
                            <p className="font-medium text-[#24332D] leading-snug">
                              {item.requiredName}
                            </p>
                            <p className="text-[11px] mt-0.5">
                              {isUploaded
                                ? isVerified
                                  ? 'Uploaded · Verified'
                                  : isRejected
                                    ? 'Uploaded · Verification rejected'
                                    : 'Uploaded · Pending verification'
                                : item.available
                                  ? 'Marked ready (not uploaded)'
                                  : 'Missing'}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Dialog: Choose Document Type for "+ Add Document" */}
      <Dialog
        open={Boolean(pendingFile)}
        onOpenChange={(open) => {
          if (!open && !uploading) setPendingFile(null);
        }}
      >
        <DialogContent className="max-w-md p-0">
          <DialogHeader>
            <DialogTitle>Confirm Document Type</DialogTitle>
            <DialogDescription>
              Assign the selected file to one of your 8 scholarship document slots.
            </DialogDescription>
          </DialogHeader>
          {pendingFile && (
            <div className="p-6 space-y-5">
              <div className="rounded-xl border border-[#E3DCCD] bg-[#FAF8F3] px-4 py-3 text-xs space-y-1">
                <p className="font-semibold text-[#24332D] break-all">{pendingFile.name}</p>
                <p className="text-[#52645C] tabular-nums">
                  {pendingFile.type || 'Document'} · {formatBytes(pendingFile.size)}
                </p>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="vault-doc-type"
                  className="block text-xs font-semibold text-[#24332D]"
                >
                  Document Type
                </label>
                <select
                  id="vault-doc-type"
                  value={pendingDocType}
                  onChange={(e) => setPendingDocType(e.target.value as VaultDocumentType)}
                  className="w-full rounded-xl border border-[#DDD5C4] bg-white px-3.5 py-2.5 text-sm text-[#24332D] focus:border-[#145C45] focus:outline-none"
                >
                  {VAULT_DOCUMENT_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                      {docsByType.has(type) ? ' (will replace existing)' : ''}
                    </option>
                  ))}
                </select>
                {docsByType.has(pendingDocType) && (
                  <p className="text-xs text-[#8A691E]">
                    An existing {pendingDocType} is already uploaded. Confirming will replace it
                    and reset verification status to Pending Verification.
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={uploading}
                  onClick={() => setPendingFile(null)}
                >
                  Cancel
                </Button>
                <Button type="button" disabled={uploading} onClick={handleConfirmPendingUpload}>
                  <Upload className="w-4 h-4" />
                  <span>{uploading ? 'Uploading…' : 'Confirm & Upload'}</span>
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Dialog: Authenticated Document Preview */}
      <Dialog
        open={Boolean(previewDoc)}
        onOpenChange={(open) => {
          if (!open) handleClosePreview();
        }}
      >
        <DialogContent className="max-w-3xl p-0 max-h-[90vh]">
          <DialogHeader className="pr-12">
            <DialogTitle className="text-lg">
              {previewDoc?.documentType} — Preview
            </DialogTitle>
            <DialogDescription className="truncate">
              {previewDoc?.originalName}
            </DialogDescription>
          </DialogHeader>
          <div className="p-5 bg-[#FAF8F3] min-h-[320px] flex flex-col items-center justify-center">
            {previewLoading ? (
              <div className="w-full space-y-3">
                <Skeleton className="h-[360px] w-full rounded-xl" />
              </div>
            ) : previewError ? (
              <div className="text-center space-y-2 py-8">
                <AlertCircle className="w-8 h-8 text-[#8C3B32] mx-auto" />
                <p className="text-sm text-[#8C3B32]">{previewError}</p>
              </div>
            ) : previewUrl && previewMime === 'application/pdf' ? (
              <iframe
                src={previewUrl}
                title={`Preview of ${previewDoc?.originalName || 'PDF document'}`}
                className="w-full h-[60vh] rounded-xl border border-[#DDD5C4] bg-white"
              />
            ) : previewUrl ? (
              <img
                src={previewUrl}
                alt={previewDoc?.documentType || 'Uploaded document preview'}
                className="max-h-[60vh] max-w-full rounded-xl border border-[#DDD5C4] bg-white object-contain"
              />
            ) : null}
          </div>
          {previewDoc && (
            <div className="px-6 py-4 border-t border-[#E3DCCD] bg-white flex flex-wrap items-center justify-between gap-3">
              <VerificationText status={previewDoc.verificationStatus} />
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleDownload(previewDoc)}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download</span>
                </Button>
                <Button type="button" size="sm" onClick={handleClosePreview}>
                  Close
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Dialog: Delete Confirmation */}
      <Dialog
        open={Boolean(confirmDeleteDoc)}
        onOpenChange={(open) => {
          if (!open && !deletingId) setConfirmDeleteDoc(null);
        }}
      >
        <DialogContent className="max-w-md p-0">
          <DialogHeader>
            <DialogTitle>Delete Document?</DialogTitle>
            <DialogDescription>
              This permanently removes the file from private storage and updates your scholarship
              readiness scores.
            </DialogDescription>
          </DialogHeader>
          {confirmDeleteDoc && (
            <div className="p-6 space-y-5">
              <p className="text-sm text-[#24332D]">
                Are you sure you want to delete{' '}
                <strong>{confirmDeleteDoc.documentType}</strong> ({confirmDeleteDoc.originalName})?
              </p>
              <div className="flex items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={Boolean(deletingId)}
                  onClick={() => setConfirmDeleteDoc(null)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  disabled={Boolean(deletingId)}
                  onClick={handleConfirmDelete}
                  className="bg-[#8C3B32] text-white border-[#8C3B32] hover:bg-[#722E27]"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{deletingId ? 'Deleting…' : 'Delete Permanently'}</span>
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
