import { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Mail,
  RefreshCw,
  Settings2,
} from 'lucide-react';
import type { EmailNotificationRecord, EmailPreferences } from '../lib/types.ts';
import { formatDate } from '../lib/types.ts';
import { Button } from './ui/button.tsx';
import { Card } from './ui/card.tsx';
import { Skeleton } from './ui/skeleton.tsx';

interface EmailDeliveryHistoryProps {
  records: EmailNotificationRecord[];
  loading: boolean;
  providerStatus: { configured: boolean; provider: 'resend' | 'sendgrid' | 'unconfigured' } | null;
  onRetry: (id: string) => Promise<void>;
  title?: string;
  subtitle?: string;
  showRecipient?: boolean;
}

function DeliveryStatusText({ status }: { status: EmailNotificationRecord['deliveryStatus'] }) {
  if (status === 'Sent') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#145C45]">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        Sent
      </span>
    );
  }
  if (status === 'Failed') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#8C3B32]">
        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
        Failed
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#8A691E]">
      <Clock className="w-3.5 h-3.5 shrink-0" />
      Skipped
    </span>
  );
}

export function EmailDeliveryHistory({
  records,
  loading,
  providerStatus,
  onRetry,
  title = 'Email Delivery History',
  subtitle = 'Tracks automated decision emails sent on confirmed Approved or Rejected updates (never from eligibility predictions).',
  showRecipient = true,
}: EmailDeliveryHistoryProps) {
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleRetry = async (id: string) => {
    setRetryingId(id);
    setFeedback(null);
    try {
      await onRetry(id);
      setFeedback({ type: 'ok', text: 'Retry attempted. Delivery log updated.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to retry email delivery.',
      });
    } finally {
      setRetryingId(null);
    }
  };

  return (
    <Card className="p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#EDF5F1] text-[#145C45] flex items-center justify-center shrink-0">
            <Mail className="w-4 h-4" />
          </div>
          <div>
            <h2 className="font-display text-base font-semibold text-[#24332D]">{title}</h2>
            <p className="text-xs text-[#52645C] mt-0.5 leading-relaxed">{subtitle}</p>
          </div>
        </div>
        {providerStatus && (
          <span
            className={`text-[11px] font-semibold whitespace-nowrap self-start ${
              providerStatus.configured ? 'text-[#145C45]' : 'text-[#8A691E]'
            }`}
          >
            {providerStatus.configured
              ? `Provider ready (${providerStatus.provider === 'sendgrid' ? 'SendGrid' : 'Resend'})`
              : 'Email keys not configured'}
          </span>
        )}
      </div>

      {providerStatus && !providerStatus.configured && (
        <div className="rounded-xl border border-[#E5D6AD] bg-[#FBF7EC] px-4 py-3 text-xs text-[#6E5317] leading-relaxed">
          To deliver live emails, configure <strong className="font-mono">EMAIL_PROVIDER</strong>,{' '}
          <strong className="font-mono">EMAIL_FROM</strong>, and{' '}
          <strong className="font-mono">RESEND_API_KEY</strong> (or{' '}
          <strong className="font-mono">SENDGRID_API_KEY</strong>) in backend environment
          variables. Any failed email below can be retried right after configuration.
        </div>
      )}

      {feedback && (
        <div
          role={feedback.type === 'err' ? 'alert' : 'status'}
          className={`rounded-xl px-4 py-2.5 text-xs border ${
            feedback.type === 'ok'
              ? 'bg-[#EDF5F1] border-[#C3DEC9] text-[#145C45]'
              : 'bg-[#FDF2F2] border-[#F1C5C5] text-[#8C2B2B]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
        </div>
      ) : records.length === 0 ? (
        <div className="rounded-xl border border-[#ECE6D8] bg-[#FAF8F3] p-6 text-center text-xs text-[#52645C]">
          No automated decision emails have been triggered yet. Emails are sent only when an
          application status changes to Approved or Rejected via an authorized update or official
          portal confirmation.
        </div>
      ) : (
        <div className="divide-y divide-[#ECE6D8]">
          {records.map((rec) => (
            <div
              key={rec.id}
              className="py-4 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <DeliveryStatusText status={rec.deliveryStatus} />
                  <span aria-hidden="true" className="text-[#C7BEB0]">·</span>
                  <span
                    className={`text-xs font-semibold ${
                      rec.decisionStatus === 'Approved' ? 'text-[#145C45]' : 'text-[#8C3B32]'
                    }`}
                  >
                    {rec.decisionStatus}
                  </span>
                  <span aria-hidden="true" className="text-[#C7BEB0]">·</span>
                  <span className="text-[11px] text-[#52645C]">
                    {rec.triggerSource === 'admin_authorized'
                      ? 'Authorized Reviewer'
                      : 'Official Portal Update'}
                  </span>
                </div>

                <p className="font-display text-sm font-semibold text-[#24332D] truncate">
                  {rec.scholarshipName}
                </p>

                <p className="text-xs text-[#52645C] tabular-nums">
                  {showRecipient ? `To: ${rec.recipientEmail} · ` : ''}
                  {rec.sentAt ? `Sent ${formatDate(rec.sentAt)}` : `Attempted ${formatDate(rec.updatedAt)}`}
                  {rec.retryCount > 0 ? ` · ${rec.retryCount} retry attempt(s)` : ''}
                </p>

                {rec.errorMessage && (
                  <p className="text-xs text-[#8C3B32] bg-[#FDF2F2] border border-[#F1C5C5] rounded-lg px-3 py-1.5 mt-1.5">
                    {rec.errorMessage}
                  </p>
                )}
              </div>

              {rec.deliveryStatus === 'Failed' && (
                <Button
                  type="button"
                  variant="emeraldOutline"
                  size="sm"
                  disabled={retryingId === rec.id}
                  onClick={() => handleRetry(rec.id)}
                  className="self-start shrink-0"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${retryingId === rec.id ? 'animate-spin' : ''}`}
                  />
                  <span>{retryingId === rec.id ? 'Retrying…' : 'Retry'}</span>
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

interface EmailPreferencesCardProps {
  preferences: EmailPreferences | null;
  saving: boolean;
  onSave: (next: {
    statusDecisionEmails: boolean;
    deadlineReminders: boolean;
    newScholarshipAlerts: boolean;
  }) => Promise<void>;
}

export function EmailPreferencesCard({
  preferences,
  saving,
  onSave,
}: EmailPreferencesCardProps) {
  const [feedback, setFeedback] = useState('');

  if (!preferences) {
    return (
      <Card className="p-6">
        <Skeleton className="h-28 w-full rounded-xl" />
      </Card>
    );
  }

  const toggleField = async (
    key: 'statusDecisionEmails' | 'deadlineReminders' | 'newScholarshipAlerts'
  ) => {
    setFeedback('');
    const next = {
      statusDecisionEmails: preferences.statusDecisionEmails,
      deadlineReminders: preferences.deadlineReminders,
      newScholarshipAlerts: preferences.newScholarshipAlerts,
      [key]: !preferences[key],
    };
    try {
      await onSave(next);
      setFeedback('Preferences saved.');
    } catch {
      setFeedback('Unable to update preferences.');
    }
  };

  const options: Array<{
    key: 'statusDecisionEmails' | 'deadlineReminders' | 'newScholarshipAlerts';
    label: string;
    desc: string;
  }> = [
    {
      key: 'statusDecisionEmails',
      label: 'Application Approved / Rejected Emails',
      desc: 'Send an automated HTML email when your tracked application status is confirmed as Approved or Rejected.',
    },
    {
      key: 'deadlineReminders',
      label: 'Deadline Reminder Emails (Optional)',
      desc: 'Opt in to upcoming official deadline reminders for saved scholarships.',
    },
    {
      key: 'newScholarshipAlerts',
      label: 'New Scholarship Alerts (Optional)',
      desc: 'Opt in when verified scholarships matching your portal categories are added.',
    },
  ];

  return (
    <Card className="p-6 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#EDF5F1] text-[#145C45] flex items-center justify-center shrink-0">
            <Settings2 className="w-4 h-4" />
          </div>
          <div>
            <h2 className="font-display text-base font-semibold text-[#24332D]">
              Email Notification Preferences
            </h2>
            <p className="text-xs text-[#52645C] mt-0.5">
              Control which automated emails Scholora sends to your registered email address.
            </p>
          </div>
        </div>
        {feedback && <span className="text-xs font-semibold text-[#145C45]">{feedback}</span>}
      </div>

      <div className="divide-y divide-[#ECE6D8]">
        {options.map((opt) => (
          <label
            key={opt.key}
            className="py-3.5 first:pt-1 last:pb-1 flex items-start justify-between gap-4 cursor-pointer"
          >
            <div>
              <p className="text-sm font-medium text-[#24332D]">{opt.label}</p>
              <p className="text-xs text-[#52645C] mt-0.5">{opt.desc}</p>
            </div>
            <input
              type="checkbox"
              disabled={saving}
              checked={preferences[opt.key]}
              onChange={() => void toggleField(opt.key)}
              className="mt-1 h-4 w-4 rounded border-[#DDD5C4] text-[#145C45] focus:ring-[#145C45] shrink-0"
            />
          </label>
        ))}
      </div>
    </Card>
  );
}
