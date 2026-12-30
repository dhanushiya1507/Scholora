import type {
  AppNotification,
  ApplicationRecord,
  ApplicationStatus,
  EligibilityResult,
  SafeUser,
  Scholarship,
  StudentProfile,
} from './types.ts';

// Hold Bearer token strictly in memory (never in localStorage or sessionStorage)
let authToken: string | null = null;

export function setAuthToken(token: string | null): void {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (authToken) {
    headers.set('Authorization', `Bearer ${authToken}`);
  }
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  if (!isFormData && options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(path, { ...options, headers });
  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : null;

  if (!res.ok) {
    const errMsg = data && typeof data.error === 'string' ? data.error : `Request failed (${res.status})`;
    throw new Error(errMsg);
  }
  return data as T;
}

export interface AuthResponse {
  token: string;
  user: SafeUser;
  profile: StudentProfile | null;
}

export const api = {
  // Auth
  adminStatus: () =>
    apiRequest<{ adminExists: boolean; requiresPasscode: boolean }>('/api/auth/admin-status'),
  setupAdmin: (payload: { fullName: string; email: string; password: string; passcode?: string }) =>
    apiRequest<AuthResponse>('/api/auth/setup-admin', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  register: (payload: { fullName: string; email: string; password: string }) =>
    apiRequest<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  login: (payload: { email: string; password: string; role?: 'student' | 'admin' }) =>
    apiRequest<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  forgotPassword: (email: string) =>
    apiRequest<{ message: string; previewResetCode: string | null }>('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  resetPassword: (payload: { email: string; code: string; newPassword: string }) =>
    apiRequest<{ message: string }>('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  me: () => apiRequest<{ user: SafeUser; profile: StudentProfile | null }>('/api/auth/me'),

  // Contact
  submitContact: (payload: { name: string; email: string; subject: string; message: string }) =>
    apiRequest<{ message: string }>('/api/contact', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Scholarships
  getScholarships: (params: Record<string, string | boolean | undefined> = {}) => {
    const search = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== '' && v !== 'All') {
        search.set(k, String(v));
      }
    }
    const qs = search.toString();
    return apiRequest<{ scholarships: Scholarship[] }>(
      `/api/scholarships${qs ? `?${qs}` : ''}`
    );
  },

  // Profile
  updateProfile: (payload: Partial<StudentProfile> & { fullName?: string }) =>
    apiRequest<{ user: SafeUser; profile: StudentProfile }>('/api/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  // Smart matching
  getMatches: () =>
    apiRequest<{ matches: Array<{ scholarship: Scholarship; eligibility: EligibilityResult }> }>(
      '/api/student/matches'
    ),

  // Saved scholarships
  getSaved: () =>
    apiRequest<{ savedIds: string[]; scholarships: Scholarship[] }>('/api/saved'),
  saveScholarship: (id: string) =>
    apiRequest<{ saved: boolean; scholarshipId: string }>(`/api/saved/${id}`, {
      method: 'POST',
    }),
  unsaveScholarship: (id: string) =>
    apiRequest<{ saved: boolean; scholarshipId: string }>(`/api/saved/${id}`, {
      method: 'DELETE',
    }),

  // Applications & Documents
  getApplications: () =>
    apiRequest<{ applications: ApplicationRecord[] }>('/api/applications'),
  submitApplication: (formData: FormData) =>
    apiRequest<{ application: ApplicationRecord }>('/api/applications', {
      method: 'POST',
      body: formData,
    }),
  downloadDocument: async (docId: string, filename: string) => {
    const headers = new Headers();
    if (authToken) headers.set('Authorization', `Bearer ${authToken}`);
    const res = await fetch(`/api/documents/${encodeURIComponent(docId)}/download`, {
      headers,
    });
    if (!res.ok) {
      throw new Error('Could not download document.');
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },

  // Notifications
  getNotifications: () =>
    apiRequest<{ notifications: AppNotification[] }>('/api/notifications'),
  markNotificationRead: (id: string) =>
    apiRequest<{ notification: AppNotification }>(`/api/notifications/${id}/read`, {
      method: 'PATCH',
    }),
  markAllNotificationsRead: () =>
    apiRequest<{ success: boolean }>('/api/notifications/read-all', {
      method: 'POST',
    }),

  // Admin
  adminOverview: () =>
    apiRequest<{
      totalScholarships: number;
      totalStudents: number;
      totalApplications: number;
      statusCounts: Record<ApplicationStatus, number>;
      recentMessages: Array<{
        id: string;
        name: string;
        email: string;
        subject: string;
        message: string;
        createdAt: string;
      }>;
    }>('/api/admin/overview'),
  adminStudents: () =>
    apiRequest<{
      students: Array<SafeUser & { profile: StudentProfile | null; applicationCount: number }>;
    }>('/api/admin/students'),
  adminApplications: () =>
    apiRequest<{ applications: ApplicationRecord[] }>('/api/admin/applications'),
  adminUpdateApplicationStatus: (
    id: string,
    payload: { status: ApplicationStatus; reviewerNotes: string }
  ) =>
    apiRequest<{ application: ApplicationRecord }>(
      `/api/admin/applications/${encodeURIComponent(id)}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    ),
  adminCreateScholarship: (payload: Omit<Scholarship, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>) =>
    apiRequest<{ scholarship: Scholarship }>('/api/admin/scholarships', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  adminUpdateScholarship: (
    id: string,
    payload: Omit<Scholarship, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>
  ) =>
    apiRequest<{ scholarship: Scholarship }>(
      `/api/admin/scholarships/${encodeURIComponent(id)}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      }
    ),
  adminDeleteScholarship: (id: string) =>
    apiRequest<{ deleted: boolean; id: string }>(
      `/api/admin/scholarships/${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
      }
    ),
};
