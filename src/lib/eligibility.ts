import type { EligibilityResult, Scholarship, StudentProfile } from './types.ts';
import { formatCurrency } from './types.ts';

const DISCLAIMER =
  'Rule-based eligibility matching is guidance only and never guarantees scholarship approval. Confirm scheme-specific rules and active dates directly on the official scholarship portal.';

export function evaluateEligibility(
  profile: StudentProfile | null,
  scholarship: Scholarship
): EligibilityResult {
  const matchedReasons: string[] = [];
  const unmetReasons: string[] = [];
  const missingProfileFields: string[] = [];

  if (!profile) {
    return {
      status: 'Potentially Eligible',
      matchedReasons: [],
      unmetReasons: [],
      missingProfileFields: [
        'Education Level',
        'Course',
        'Academic Percentage',
        'Family Annual Income',
        'State',
        'Category',
        'Institution Type',
      ],
      sortWeight: 50,
      disclaimer: DISCLAIMER,
    };
  }

  // 1. Scope / State requirement (supports comma-separated state lists such as NER states)
  if (scholarship.scope === 'State' && scholarship.targetState) {
    const allowedStates = scholarship.targetState
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!profile.state) {
      missingProfileFields.push(`State (requires ${scholarship.targetState})`);
    } else if (
      allowedStates.some((s) => s.toLowerCase() === profile.state.toLowerCase())
    ) {
      matchedReasons.push(`State domicile matches (${profile.state})`);
    } else {
      unmetReasons.push(
        `Requires domicile in ${scholarship.targetState} (your profile lists ${profile.state})`
      );
    }
  } else {
    matchedReasons.push('Open nationwide across all states');
  }

  // 2. Education Level
  if (scholarship.educationLevel && scholarship.educationLevel !== 'Any') {
    if (!profile.educationLevel) {
      missingProfileFields.push(`Education Level (requires ${scholarship.educationLevel})`);
    } else if (profile.educationLevel === scholarship.educationLevel) {
      matchedReasons.push(`Education level matches (${scholarship.educationLevel})`);
    } else {
      unmetReasons.push(
        `Requires ${scholarship.educationLevel} level (your profile lists ${profile.educationLevel})`
      );
    }
  } else {
    matchedReasons.push('Open across multiple education levels');
  }

  // 3. Eligible Courses
  const courses = scholarship.eligibleCourses.map((c) => c.trim()).filter(Boolean);
  const openToAllCourses =
    courses.length === 0 ||
    courses.some((c) => c.toLowerCase() === 'all courses' || c.toLowerCase() === 'any');
  if (openToAllCourses) {
    matchedReasons.push('Open to all academic disciplines');
  } else if (!profile.course) {
    missingProfileFields.push('Course / Stream');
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
      matchedReasons.push(`Course matches eligible list (${profile.course})`);
    } else {
      unmetReasons.push(
        `Restricted to: ${courses.slice(0, 3).join(', ')}${courses.length > 3 ? ` (+${courses.length - 3} more)` : ''}`
      );
    }
  }

  // 4. Academic Percentage
  if (scholarship.minPercentage > 0) {
    if (profile.academicPercentage === null || Number.isNaN(profile.academicPercentage)) {
      missingProfileFields.push(`Academic Percentage (minimum ${scholarship.minPercentage}%)`);
    } else if (profile.academicPercentage >= scholarship.minPercentage) {
      matchedReasons.push(
        `Academic marks ${profile.academicPercentage}% meet the ${scholarship.minPercentage}% guideline`
      );
    } else {
      unmetReasons.push(
        `Minimum ${scholarship.minPercentage}% required (your profile lists ${profile.academicPercentage}%)`
      );
    }
  } else {
    matchedReasons.push('No fixed percentage cutoff (see board/entrance criteria)');
  }

  // 5. Family Annual Income
  if (scholarship.maxAnnualIncome !== null && scholarship.maxAnnualIncome > 0) {
    if (profile.familyAnnualIncome === null || Number.isNaN(profile.familyAnnualIncome)) {
      missingProfileFields.push(
        `Family Annual Income (limit ${formatCurrency(scholarship.maxAnnualIncome, scholarship.currency)})`
      );
    } else if (profile.familyAnnualIncome <= scholarship.maxAnnualIncome) {
      matchedReasons.push(
        `Family income ${formatCurrency(profile.familyAnnualIncome, scholarship.currency)} is within the ${formatCurrency(scholarship.maxAnnualIncome, scholarship.currency)} ceiling`
      );
    } else {
      unmetReasons.push(
        `Income limit is ${formatCurrency(scholarship.maxAnnualIncome, scholarship.currency)} (your profile lists ${formatCurrency(profile.familyAnnualIncome, scholarship.currency)})`
      );
    }
  } else {
    matchedReasons.push('No annual family income limit specified');
  }

  // 6. Category
  const categories = scholarship.eligibleCategories.map((c) => c.trim()).filter(Boolean);
  const openToAllCategories =
    categories.length === 0 || categories.some((c) => c.toLowerCase() === 'all');
  if (openToAllCategories) {
    matchedReasons.push('Open to all categories');
  } else if (!profile.category) {
    missingProfileFields.push(`Category (${categories.join(', ')})`);
  } else {
    const matched = categories.some(
      (c) => c.toLowerCase() === profile.category.toLowerCase()
    );
    if (matched) {
      matchedReasons.push(`Category matches (${profile.category})`);
    } else {
      unmetReasons.push(
        `Applicable categories: ${categories.join(', ')} (your profile lists ${profile.category})`
      );
    }
  }

  // 7. Institution Type
  const instTypes = scholarship.institutionTypes.map((t) => t.trim()).filter(Boolean);
  const openToAllInst =
    instTypes.length === 0 || instTypes.some((t) => t.toLowerCase() === 'all');
  if (openToAllInst) {
    matchedReasons.push('Accepts all recognized institution types');
  } else if (!profile.institutionType) {
    missingProfileFields.push(`Institution Type (${instTypes.join(', ')})`);
  } else if (
    instTypes.some((t) => t.toLowerCase() === profile.institutionType.toLowerCase())
  ) {
    matchedReasons.push(`Institution type matches (${profile.institutionType})`);
  } else {
    unmetReasons.push(
      `Eligible institutions: ${instTypes.join(', ')} (your profile lists ${profile.institutionType})`
    );
  }

  if (unmetReasons.length > 0) {
    return {
      status: 'Not Eligible',
      matchedReasons,
      unmetReasons,
      missingProfileFields,
      sortWeight: Math.max(0, 25 - unmetReasons.length * 8 + matchedReasons.length),
      disclaimer: DISCLAIMER,
    };
  }

  if (missingProfileFields.length > 0) {
    return {
      status: 'Potentially Eligible',
      matchedReasons,
      unmetReasons,
      missingProfileFields,
      sortWeight: 60 + matchedReasons.length * 3,
      disclaimer: DISCLAIMER,
    };
  }

  return {
    status: 'Eligible',
    matchedReasons,
    unmetReasons,
    missingProfileFields,
    sortWeight: 90 + matchedReasons.length,
    disclaimer: DISCLAIMER,
  };
}
