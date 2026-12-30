import type {
  AlternativeRecommendation,
  CriterionCheck,
  EligibilityResult,
  Scholarship,
  StudentProfile,
} from './types.ts';
import { formatCurrency } from './types.ts';

const DISCLAIMER =
  'Rule-based eligibility matching is guidance only and never guarantees official scholarship approval. Verify final criteria, scheme-specific conditions, and cycle dates directly on the official scholarship portal.';

function detectSpecialVerificationRule(scholarship: Scholarship): string | null {
  const combined = `${scholarship.title} ${scholarship.educationQualification} ${scholarship.eligibilityCriteriaNote}`.toLowerCase();

  const rules: Array<[RegExp, string]> = [
    [/girl students?|girls only|female|women|daughter|kanya|pudhumai penn/, 'Scheme applies specifically to female / girl students (verify gender eligibility on official portal).'],
    [/boy students?|male|pudhalvan/, 'Scheme applies specifically to eligible male students (verify gender & school criteria on official portal).'],
    [/disability|differently abled|40%|divyang|saksham/, 'Requires benchmark disability verification (typically ≥ 40% with valid UDID/medical certificate).'],
    [/first graduate|first-generation/, 'Requires verified First Graduate status within the immediate family.'],
    [/government school|govt\.?\s*school|class 6|6 to 12|6–12/, 'Requires proof of continuous attendance in a recognized government school as per scheme rules.'],
    [/80th percentile|top 1%|top 20|percentile/, 'Requires qualifying board percentile/merit rank verification beyond raw percentage alone.'],
    [/national means-cum-merit|nmmss/, 'Requires clearing the state-level NMMSS selection test and government/aided school enrollment.'],
    [/orphan|single parent|crisis|family crisis/, 'Priority/eligibility considers special family hardship or bereavement documentation.'],
    [/aicte-approved/, 'Institution must hold active AICTE approval for the enrolled technical programme.'],
    [/top class/, 'Institution must appear on the official notified list of premier/accredited institutions for this scheme.'],
  ];

  for (const [pattern, note] of rules) {
    if (pattern.test(combined)) {
      return note;
    }
  }
  return null;
}

export function evaluateEligibility(
  profile: StudentProfile | null,
  scholarship: Scholarship
): EligibilityResult {
  const matchedReasons: string[] = [];
  const unmetReasons: string[] = [];
  const missingProfileFields: string[] = [];
  const verificationNotes: string[] = [];
  const criteriaChecks: CriterionCheck[] = [];

  if (!profile) {
    const fallbackMissing = [
      'State',
      'Education Level',
      'Course',
      'Academic Percentage',
      'Family Annual Income',
      'Category',
      'Institution Type',
    ];
    for (const field of fallbackMissing) {
      criteriaChecks.push({
        key: field.toLowerCase().replace(/\s+/g, '_'),
        label: field,
        status: 'missing',
        requirement: 'Required to evaluate eligibility',
        studentValue: 'Not provided',
        explanation: `Add your ${field.toLowerCase()} in My Profile to check this condition.`,
      });
    }
    return {
      status: 'Needs Verification',
      matchScore: 0,
      matchedReasons: [],
      unmetReasons: [],
      missingProfileFields: fallbackMissing,
      verificationNotes: ['Complete your student profile to run a full rule-based eligibility check.'],
      criteriaChecks,
      sortWeight: 45,
      disclaimer: DISCLAIMER,
    };
  }

  // 1. Scope / State domicile requirement (supports comma-separated state lists such as NER states)
  if (scholarship.scope === 'State' && scholarship.targetState) {
    const allowedStates = scholarship.targetState
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!profile.state) {
      const msg = `State (requires ${scholarship.targetState})`;
      missingProfileFields.push(msg);
      criteriaChecks.push({
        key: 'state',
        label: 'State / Domicile',
        status: 'missing',
        requirement: scholarship.targetState,
        studentValue: 'Not provided',
        explanation: `Add your state in My Profile to verify domicile in ${scholarship.targetState}.`,
      });
    } else if (allowedStates.some((s) => s.toLowerCase() === profile.state.toLowerCase())) {
      const explanation = `State domicile matches (${profile.state})`;
      matchedReasons.push(explanation);
      criteriaChecks.push({
        key: 'state',
        label: 'State / Domicile',
        status: 'satisfied',
        requirement: scholarship.targetState,
        studentValue: profile.state,
        explanation,
      });
    } else {
      const explanation = `Requires domicile in ${scholarship.targetState} (your profile lists ${profile.state})`;
      unmetReasons.push(explanation);
      criteriaChecks.push({
        key: 'state',
        label: 'State / Domicile',
        status: 'failed',
        requirement: scholarship.targetState,
        studentValue: profile.state,
        explanation,
      });
    }
  } else {
    const explanation = 'Open nationwide across all states and UTs';
    matchedReasons.push(explanation);
    criteriaChecks.push({
      key: 'state',
      label: 'State / Domicile',
      status: 'satisfied',
      requirement: 'All India (National)',
      studentValue: profile.state || 'Any state',
      explanation,
    });
  }

  // 2. Education Level
  if (scholarship.educationLevel && scholarship.educationLevel !== 'Any') {
    if (!profile.educationLevel) {
      missingProfileFields.push(`Education Level (requires ${scholarship.educationLevel})`);
      criteriaChecks.push({
        key: 'education_level',
        label: 'Education Level',
        status: 'missing',
        requirement: scholarship.educationLevel,
        studentValue: 'Not provided',
        explanation: `Select your current education level in My Profile to confirm ${scholarship.educationLevel} requirement.`,
      });
    } else if (profile.educationLevel === scholarship.educationLevel) {
      const explanation = `Education level matches (${scholarship.educationLevel})`;
      matchedReasons.push(explanation);
      criteriaChecks.push({
        key: 'education_level',
        label: 'Education Level',
        status: 'satisfied',
        requirement: scholarship.educationLevel,
        studentValue: profile.educationLevel,
        explanation,
      });
    } else {
      const explanation = `Requires ${scholarship.educationLevel} level (your profile lists ${profile.educationLevel})`;
      unmetReasons.push(explanation);
      criteriaChecks.push({
        key: 'education_level',
        label: 'Education Level',
        status: 'failed',
        requirement: scholarship.educationLevel,
        studentValue: profile.educationLevel,
        explanation,
      });
    }
  } else {
    const explanation = 'Open across multiple education levels';
    matchedReasons.push(explanation);
    criteriaChecks.push({
      key: 'education_level',
      label: 'Education Level',
      status: 'satisfied',
      requirement: 'Any eligible level',
      studentValue: profile.educationLevel || 'Not provided',
      explanation,
    });
  }

  // 3. Eligible Courses / Stream
  const courses = scholarship.eligibleCourses.map((c) => c.trim()).filter(Boolean);
  const openToAllCourses =
    courses.length === 0 ||
    courses.some((c) => c.toLowerCase() === 'all courses' || c.toLowerCase() === 'any');
  if (openToAllCourses) {
    const explanation = 'Open to all academic disciplines';
    matchedReasons.push(explanation);
    criteriaChecks.push({
      key: 'course',
      label: 'Course / Stream',
      status: 'satisfied',
      requirement: 'All courses',
      studentValue: profile.course || 'Any course',
      explanation,
    });
  } else if (!profile.course) {
    missingProfileFields.push('Course / Stream');
    criteriaChecks.push({
      key: 'course',
      label: 'Course / Stream',
      status: 'missing',
      requirement: courses.slice(0, 3).join(', ') + (courses.length > 3 ? ` (+${courses.length - 3} more)` : ''),
      studentValue: 'Not provided',
      explanation: 'Add your enrolled course in My Profile to match eligible streams.',
    });
  } else {
    const profileCourse = profile.course.toLowerCase();
    const courseMatch = courses.some((c) => {
      const target = c.toLowerCase();
      return (
        profileCourse === target ||
        profileCourse.includes(target) ||
        target.includes(profileCourse)
      );
    });
    if (courseMatch) {
      const explanation = `Course matches eligible list (${profile.course})`;
      matchedReasons.push(explanation);
      criteriaChecks.push({
        key: 'course',
        label: 'Course / Stream',
        status: 'satisfied',
        requirement: courses.slice(0, 3).join(', ') + (courses.length > 3 ? ` (+${courses.length - 3} more)` : ''),
        studentValue: profile.course,
        explanation,
      });
    } else {
      const explanation = `Restricted to: ${courses.slice(0, 3).join(', ')}${courses.length > 3 ? ` (+${courses.length - 3} more)` : ''} (your profile lists ${profile.course})`;
      unmetReasons.push(explanation);
      criteriaChecks.push({
        key: 'course',
        label: 'Course / Stream',
        status: 'failed',
        requirement: courses.slice(0, 3).join(', ') + (courses.length > 3 ? ` (+${courses.length - 3} more)` : ''),
        studentValue: profile.course,
        explanation,
      });
    }
  }

  // 4. Academic Marks / Percentage
  if (scholarship.minPercentage > 0) {
    if (profile.academicPercentage === null || Number.isNaN(profile.academicPercentage)) {
      missingProfileFields.push(`Academic Percentage (minimum ${scholarship.minPercentage}%)`);
      criteriaChecks.push({
        key: 'percentage',
        label: 'Academic Percentage',
        status: 'missing',
        requirement: `≥ ${scholarship.minPercentage}%`,
        studentValue: 'Not provided',
        explanation: `Enter your academic marks in My Profile to verify the ${scholarship.minPercentage}% guideline.`,
      });
    } else if (profile.academicPercentage >= scholarship.minPercentage) {
      const explanation = `Academic marks ${profile.academicPercentage}% meet the ${scholarship.minPercentage}% guideline`;
      matchedReasons.push(explanation);
      criteriaChecks.push({
        key: 'percentage',
        label: 'Academic Percentage',
        status: 'satisfied',
        requirement: `≥ ${scholarship.minPercentage}%`,
        studentValue: `${profile.academicPercentage}%`,
        explanation,
      });
    } else {
      const explanation = `Minimum ${scholarship.minPercentage}% required (your profile lists ${profile.academicPercentage}%)`;
      unmetReasons.push(explanation);
      criteriaChecks.push({
        key: 'percentage',
        label: 'Academic Percentage',
        status: 'failed',
        requirement: `≥ ${scholarship.minPercentage}%`,
        studentValue: `${profile.academicPercentage}%`,
        explanation,
      });
    }
  } else {
    const explanation = 'No fixed percentage cutoff (see board or entrance criteria)';
    matchedReasons.push(explanation);
    criteriaChecks.push({
      key: 'percentage',
      label: 'Academic Percentage',
      status: 'satisfied',
      requirement: 'No fixed minimum',
      studentValue:
        profile.academicPercentage !== null ? `${profile.academicPercentage}%` : 'Not provided',
      explanation,
    });
  }

  // 5. Family Annual Income Limit
  if (scholarship.maxAnnualIncome !== null && scholarship.maxAnnualIncome > 0) {
    const capText = formatCurrency(scholarship.maxAnnualIncome, scholarship.currency);
    if (profile.familyAnnualIncome === null || Number.isNaN(profile.familyAnnualIncome)) {
      missingProfileFields.push(`Family Annual Income (limit ${capText})`);
      criteriaChecks.push({
        key: 'income',
        label: 'Family Annual Income',
        status: 'missing',
        requirement: `≤ ${capText}/year`,
        studentValue: 'Not provided',
        explanation: `Enter your family annual income in My Profile to check the ${capText} limit.`,
      });
    } else if (profile.familyAnnualIncome <= scholarship.maxAnnualIncome) {
      const studentInc = formatCurrency(profile.familyAnnualIncome, scholarship.currency);
      const explanation = `Family income ${studentInc} is within the ${capText} ceiling`;
      matchedReasons.push(explanation);
      criteriaChecks.push({
        key: 'income',
        label: 'Family Annual Income',
        status: 'satisfied',
        requirement: `≤ ${capText}/year`,
        studentValue: `${studentInc}/year`,
        explanation,
      });
    } else {
      const studentInc = formatCurrency(profile.familyAnnualIncome, scholarship.currency);
      const explanation = `Income limit is ${capText}/year (your profile lists ${studentInc}/year)`;
      unmetReasons.push(explanation);
      criteriaChecks.push({
        key: 'income',
        label: 'Family Annual Income',
        status: 'failed',
        requirement: `≤ ${capText}/year`,
        studentValue: `${studentInc}/year`,
        explanation,
      });
    }
  } else {
    const explanation = 'No annual family income limit specified';
    matchedReasons.push(explanation);
    criteriaChecks.push({
      key: 'income',
      label: 'Family Annual Income',
      status: 'satisfied',
      requirement: 'No income ceiling',
      studentValue:
        profile.familyAnnualIncome !== null
          ? `${formatCurrency(profile.familyAnnualIncome, scholarship.currency)}/year`
          : 'Not provided',
      explanation,
    });
  }

  // 6. Category
  const categories = scholarship.eligibleCategories.map((c) => c.trim()).filter(Boolean);
  const openToAllCategories =
    categories.length === 0 || categories.some((c) => c.toLowerCase() === 'all');
  if (openToAllCategories) {
    const explanation = 'Open to all social/reservation categories';
    matchedReasons.push(explanation);
    criteriaChecks.push({
      key: 'category',
      label: 'Applicable Category',
      status: 'satisfied',
      requirement: 'All categories',
      studentValue: profile.category || 'Any category',
      explanation,
    });
  } else if (!profile.category) {
    missingProfileFields.push(`Category (${categories.join(', ')})`);
    criteriaChecks.push({
      key: 'category',
      label: 'Applicable Category',
      status: 'missing',
      requirement: categories.join(', '),
      studentValue: 'Not provided',
      explanation: `Select your category in My Profile to verify eligibility for ${categories.join(', ')}.`,
    });
  } else if (categories.some((c) => c.toLowerCase() === profile.category.toLowerCase())) {
    const explanation = `Category matches (${profile.category})`;
    matchedReasons.push(explanation);
    criteriaChecks.push({
      key: 'category',
      label: 'Applicable Category',
      status: 'satisfied',
      requirement: categories.join(', '),
      studentValue: profile.category,
      explanation,
    });
  } else {
    const explanation = `Applicable categories: ${categories.join(', ')} (your profile lists ${profile.category})`;
    unmetReasons.push(explanation);
    criteriaChecks.push({
      key: 'category',
      label: 'Applicable Category',
      status: 'failed',
      requirement: categories.join(', '),
      studentValue: profile.category,
      explanation,
    });
  }

  // 7. Institution Type
  const instTypes = scholarship.institutionTypes.map((t) => t.trim()).filter(Boolean);
  const openToAllInst =
    instTypes.length === 0 || instTypes.some((t) => t.toLowerCase() === 'all');
  if (openToAllInst) {
    const explanation = 'Accepts all recognized institution types';
    matchedReasons.push(explanation);
    criteriaChecks.push({
      key: 'institution_type',
      label: 'Institution Type',
      status: 'satisfied',
      requirement: 'All recognized types',
      studentValue: profile.institutionType || 'Any',
      explanation,
    });
  } else if (!profile.institutionType) {
    missingProfileFields.push(`Institution Type (${instTypes.join(', ')})`);
    criteriaChecks.push({
      key: 'institution_type',
      label: 'Institution Type',
      status: 'missing',
      requirement: instTypes.join(', '),
      studentValue: 'Not provided',
      explanation: `Select your institution type in My Profile to confirm eligibility.`,
    });
  } else if (
    instTypes.some((t) => t.toLowerCase() === profile.institutionType.toLowerCase())
  ) {
    const explanation = `Institution type matches (${profile.institutionType})`;
    matchedReasons.push(explanation);
    criteriaChecks.push({
      key: 'institution_type',
      label: 'Institution Type',
      status: 'satisfied',
      requirement: instTypes.join(', '),
      studentValue: profile.institutionType,
      explanation,
    });
  } else {
    const explanation = `Eligible institutions: ${instTypes.join(', ')} (your profile lists ${profile.institutionType})`;
    unmetReasons.push(explanation);
    criteriaChecks.push({
      key: 'institution_type',
      label: 'Institution Type',
      status: 'failed',
      requirement: instTypes.join(', '),
      studentValue: profile.institutionType,
      explanation,
    });
  }

  // 8. Scheme-specific condition that cannot be checked purely from standard profile fields
  const specialNote = detectSpecialVerificationRule(scholarship);
  if (specialNote) {
    verificationNotes.push(specialNote);
    criteriaChecks.push({
      key: 'special_criteria',
      label: 'Scheme-Specific Check',
      status: 'needs_check',
      requirement: 'Manual verification on official portal',
      studentValue: 'Confirm before applying',
      explanation: specialNote,
    });
  }

  // Compute match score from verifiable 7 core criteria (never conflate missing with failed)
  const coreChecks = criteriaChecks.filter((c) => c.key !== 'special_criteria');
  const satisfiedCore = coreChecks.filter((c) => c.status === 'satisfied').length;
  const matchScore = Math.round((satisfiedCore / Math.max(coreChecks.length, 1)) * 100);

  if (unmetReasons.length > 0) {
    return {
      status: 'Not Eligible',
      matchScore,
      matchedReasons,
      unmetReasons,
      missingProfileFields,
      verificationNotes,
      criteriaChecks,
      sortWeight: Math.max(0, 30 - unmetReasons.length * 8 + matchedReasons.length),
      disclaimer: DISCLAIMER,
    };
  }

  if (missingProfileFields.length > 0 || verificationNotes.length > 0) {
    return {
      status: 'Needs Verification',
      matchScore,
      matchedReasons,
      unmetReasons,
      missingProfileFields,
      verificationNotes,
      criteriaChecks,
      sortWeight: missingProfileFields.length > 0 ? 55 + matchScore * 0.15 : 72 + matchScore * 0.15,
      disclaimer: DISCLAIMER,
    };
  }

  return {
    status: 'Eligible',
    matchScore,
    matchedReasons,
    unmetReasons,
    missingProfileFields,
    verificationNotes,
    criteriaChecks,
    sortWeight: 95 + matchScore * 0.05,
    disclaimer: DISCLAIMER,
  };
}

export function getAlternativeRecommendations(
  targetScholarship: Scholarship,
  allEvaluated: Array<{ scholarship: Scholarship; eligibility: EligibilityResult }>,
  limit = 3
): AlternativeRecommendation[] {
  const candidates = allEvaluated
    .filter(
      (entry) =>
        entry.scholarship.id !== targetScholarship.id &&
        entry.eligibility.status !== 'Not Eligible' &&
        entry.scholarship.applicationStatus !== 'Closed'
    )
    .map((entry) => {
      let affinity = entry.eligibility.status === 'Eligible' ? 100 : 60;
      affinity += entry.eligibility.matchScore * 0.35;

      // Prefer same education level or Any
      if (
        entry.scholarship.educationLevel === targetScholarship.educationLevel ||
        entry.scholarship.educationLevel === 'Any'
      ) {
        affinity += 18;
      }
      // Prefer overlapping scholarship type tags
      const targetTypes = new Set(targetScholarship.scholarshipTypes || []);
      const sharedTypes = (entry.scholarship.scholarshipTypes || []).filter((t) =>
        targetTypes.has(t)
      );
      affinity += sharedTypes.length * 6;

      // Build clear reason why this alternative is recommended
      let reason = '';
      if (entry.eligibility.status === 'Eligible') {
        reason = `All verifiable profile criteria match (${entry.eligibility.matchScore}% match score).`;
      } else if (entry.eligibility.missingProfileFields.length > 0) {
        reason = `No failed criteria — complete ${entry.eligibility.missingProfileFields.length} profile field(s) to confirm.`;
      } else {
        reason = 'Core academic and income criteria match; verify scheme-specific rule on the official portal.';
      }
      if (sharedTypes.length > 0) {
        reason += ` Similar focus: ${sharedTypes[0]}.`;
      }

      return {
        entry,
        affinity,
        reason,
      };
    })
    .sort((a, b) => b.affinity - a.affinity)
    .slice(0, limit);

  return candidates.map((c) => ({
    scholarship: c.entry.scholarship,
    eligibility: c.entry.eligibility,
    reason: c.reason,
  }));
}
