import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Clock,
  FileCheck2,
  HelpCircle,
  XCircle,
} from 'lucide-react';
import type {
  ApplicationStatus,
  EligibilityStatus,
  ScholarshipPortalStatus,
} from '../lib/types.ts';

export function ApplicationStatusText({ status }: { status: ApplicationStatus }) {
  switch (status) {
    case 'Approved':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#145C45] whitespace-nowrap shrink-0">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>Approved</span>
        </span>
      );
    case 'Under Review':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8A691E] whitespace-nowrap shrink-0">
          <Clock className="w-3.5 h-3.5 shrink-0" />
          <span>Under Review</span>
        </span>
      );
    case 'Rejected':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9B2C2C] whitespace-nowrap shrink-0">
          <XCircle className="w-3.5 h-3.5 shrink-0" />
          <span>Rejected</span>
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2E5E4E] whitespace-nowrap shrink-0">
          <FileCheck2 className="w-3.5 h-3.5 shrink-0" />
          <span>Submitted</span>
        </span>
      );
  }
}

export function EligibilityStatusText({ status }: { status: EligibilityStatus }) {
  switch (status) {
    case 'Eligible':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#145C45] whitespace-nowrap shrink-0">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>Eligible</span>
        </span>
      );
    case 'Potentially Eligible':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8A691E] whitespace-nowrap shrink-0">
          <HelpCircle className="w-3.5 h-3.5 shrink-0" />
          <span>Potentially Eligible</span>
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8C3B32] whitespace-nowrap shrink-0">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>Not Eligible</span>
        </span>
      );
  }
}

export function ScholarshipStatusText({ status }: { status: ScholarshipPortalStatus }) {
  switch (status) {
    case 'Open':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#145C45] whitespace-nowrap shrink-0">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>Open</span>
        </span>
      );
    case 'Closed':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8C3B32] whitespace-nowrap shrink-0">
          <XCircle className="w-3.5 h-3.5 shrink-0" />
          <span>Closed</span>
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8A691E] whitespace-nowrap shrink-0">
          <CalendarClock className="w-3.5 h-3.5 shrink-0" />
          <span>Upcoming</span>
        </span>
      );
  }
}
