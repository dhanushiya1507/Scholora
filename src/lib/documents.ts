import type {
  DocumentReadinessItem,
  Scholarship,
  ScholarshipDocumentReadiness,
} from './types.ts';

export interface StandardDocumentDef {
  key: string;
  label: string;
  category: 'Identity & Bank' | 'Academic Records' | 'Financial & Category' | 'Special Certificates';
  description: string;
  keywords: string[];
}

export const STANDARD_DOCUMENTS: StandardDocumentDef[] = [
  {
    key: 'aadhaar',
    label: 'Aadhaar Card',
    category: 'Identity & Bank',
    description: 'Government-issued Aadhaar card or valid identity proof.',
    keywords: ['aadhaar', 'aadhar', 'identity proof', 'photo id', 'uid'],
  },
  {
    key: 'college_id',
    label: 'College ID',
    category: 'Identity & Bank',
    description: 'Valid student identity card issued by your current college or university.',
    keywords: ['college id', 'student id', 'institute id', 'university id', 'id card'],
  },
  {
    key: 'bank_passbook',
    label: 'Bank Passbook',
    category: 'Identity & Bank',
    description: 'Active Aadhaar-seeded student bank account passbook for DBT transfers.',
    keywords: ['bank', 'passbook', 'account', 'ifsc', 'dbt'],
  },
  {
    key: 'passport_photo',
    label: 'Passport-size Photograph',
    category: 'Identity & Bank',
    description: 'Recent colour photograph meeting portal dimensions.',
    keywords: ['photograph', 'passport photo', 'passport-size', 'photo'],
  },
  {
    key: 'marksheet_10',
    label: '10th Marksheet',
    category: 'Academic Records',
    description: 'Official SSLC / Class 10 board marksheet and certificate.',
    keywords: ['class 10', '10th', 'sslc', 'matric'],
  },
  {
    key: 'marksheet_12',
    label: '12th Marksheet',
    category: 'Academic Records',
    description: 'Official HSC / Class 12 or latest qualifying examination marksheet.',
    keywords: ['class 12', '12th', 'hsc', 'marksheet', 'mark sheet', 'previous exam', 'qualifying'],
  },
  {
    key: 'bonafide',
    label: 'Bonafide Certificate',
    category: 'Academic Records',
    description: 'Current institution confirmation letter or UMIS/AISHE enrollment proof.',
    keywords: ['bonafide', 'enrollment', 'enrolment', 'admission', 'study certificate', 'institution', 'umis'],
  },
  {
    key: 'fee_receipt',
    label: 'Tuition Fee Receipt / Fee Structure',
    category: 'Academic Records',
    description: 'Official annual fee receipt or college fee structure document.',
    keywords: ['fee receipt', 'fee structure', 'tuition', 'allotment', 'tnea'],
  },
  {
    key: 'income_cert',
    label: 'Income Certificate',
    category: 'Financial & Category',
    description: 'Valid income certificate issued by Tahsildar / competent authority.',
    keywords: ['income certificate', 'income proof', 'income'],
  },
  {
    key: 'community_cert',
    label: 'Community Certificate',
    category: 'Financial & Category',
    description: 'Official SC / ST / BC / MBC / OBC / EWS certificate where applicable.',
    keywords: ['community', 'caste', 'sc/st', 'ews', 'minority', 'category'],
  },
  {
    key: 'domicile_cert',
    label: 'Domicile / Nativity Certificate',
    category: 'Financial & Category',
    description: 'Proof of state residence for state-specific scholarship schemes.',
    keywords: ['domicile', 'nativity', 'residence', 'permanent resident'],
  },
  {
    key: 'disability_cert',
    label: 'Disability (UDID) Certificate',
    category: 'Special Certificates',
    description: 'Official certificate indicating ≥ 40% benchmark disability if applicable.',
    keywords: ['disability', 'udid', 'divyang', 'differently abled'],
  },
  {
    key: 'first_grad_cert',
    label: 'First Graduate Certificate',
    category: 'Special Certificates',
    description: 'Revenue authority certificate confirming first graduate status in family.',
    keywords: ['first graduate', 'first-generation'],
  },
  {
    key: 'school_study_cert',
    label: 'Government School Study Proof (Class 6–12)',
    category: 'Special Certificates',
    description: 'Headmaster / EMIS record confirming government school education.',
    keywords: ['school study', 'government school', 'emis', 'class 6', '6 to 12', '6–12'],
  },
  {
    key: 'entrance_proof',
    label: 'Rank / Entrance / Merit Certificate',
    category: 'Special Certificates',
    description: 'JE / NEET / INSPIRE eligibility note or board rank certificate.',
    keywords: ['rank', 'percentile', 'entrance', 'merit', 'allotment order', 'declaration', 'endorsement'],
  },
];

export interface UploadedDocSignal {
  label: string;
  verificationStatus?: 'Pending Verification' | 'Verified' | 'Rejected';
}

export function matchDocumentKey(docText: string): string {
  const lower = docText.toLowerCase().trim();
  for (const def of STANDARD_DOCUMENTS) {
    if (def.key === lower || def.label.toLowerCase() === lower) return def.key;
  }
  for (const def of STANDARD_DOCUMENTS) {
    if (def.keywords.some((kw) => lower.includes(kw))) {
      return def.key;
    }
  }
  return lower.replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'other';
}

export function evaluateDocumentReadiness(
  requiredDocuments: string[],
  checklistKeys: string[],
  uploadedSignals: Array<string | UploadedDocSignal> = []
): ScholarshipDocumentReadiness {
  const checklistSet = new Set(checklistKeys.map((k) => k.trim()));
  const uploadedKeyMap = new Map<string, UploadedDocSignal>();
  for (const sig of uploadedSignals) {
    const normalized: UploadedDocSignal =
      typeof sig === 'string'
        ? { label: sig.trim(), verificationStatus: 'Pending Verification' }
        : { label: sig.label.trim(), verificationStatus: sig.verificationStatus || 'Pending Verification' };
    if (!normalized.label) continue;
    uploadedKeyMap.set(matchDocumentKey(normalized.label), normalized);
    uploadedKeyMap.set(normalized.label.toLowerCase(), normalized);
  }

  const items: DocumentReadinessItem[] = requiredDocuments.map((requiredName) => {
    const canonicalKey = matchDocumentKey(requiredName);
    const lowerReq = requiredName.toLowerCase().trim();

    const matchedUpload = uploadedKeyMap.get(canonicalKey) || uploadedKeyMap.get(lowerReq);
    if (matchedUpload) {
      return {
        requiredName,
        canonicalKey,
        available: true,
        source: 'uploaded',
        matchedLabel: matchedUpload.label,
        verificationStatus: matchedUpload.verificationStatus || 'Pending Verification',
      };
    }

    if (checklistSet.has(canonicalKey) || checklistSet.has(lowerReq)) {
      return {
        requiredName,
        canonicalKey,
        available: true,
        source: 'checklist',
        matchedLabel: STANDARD_DOCUMENTS.find((d) => d.key === canonicalKey)?.label,
      };
    }

    return {
      requiredName,
      canonicalKey,
      available: false,
      source: 'missing',
    };
  });

  const totalCount = items.length;
  const availableCount = items.filter((i) => i.available).length;
  const uploadedCount = items.filter((i) => i.source === 'uploaded').length;
  const verifiedCount = items.filter((i) => i.verificationStatus === 'Verified').length;
  const percent = totalCount === 0 ? 100 : Math.round((availableCount / totalCount) * 100);

  return {
    items,
    availableCount,
    uploadedCount,
    verifiedCount,
    totalCount,
    percent,
  };
}

export function getDocumentUsageCounts(scholarships: Scholarship[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const sch of scholarships) {
    const seen = new Set<string>();
    for (const req of sch.requiredDocuments) {
      const key = matchDocumentKey(req);
      if (!seen.has(key)) {
        seen.add(key);
        counts[key] = (counts[key] || 0) + 1;
      }
    }
  }
  return counts;
}
