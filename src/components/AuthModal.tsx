import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, KeyRound, ShieldCheck, X } from 'lucide-react';
import { api, type AuthResponse } from '../lib/api.ts';
import { BrandMark } from './BrandMark.tsx';

export type AuthMode = 'login' | 'register' | 'forgot' | 'admin-setup';

interface AuthModalProps {
  open: boolean;
  initialMode?: 'login' | 'register';
  onClose: () => void;
  onSuccess: (auth: AuthResponse) => void;
}

export function AuthModal({
  open,
  initialMode = 'login',
  onClose,
  onSuccess,
}: AuthModalProps) {
  const [roleTab, setRoleTab] = useState<'student' | 'admin'>('student');
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [adminExists, setAdminExists] = useState<boolean>(true);
  const [requiresPasscode, setRequiresPasscode] = useState<boolean>(false);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passcode, setPasscode] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Reset password flow
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [previewResetCode, setPreviewResetCode] = useState<string | null>(null);
  const [resetSent, setResetSent] = useState(false);

  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setRoleTab('student');
    setError('');
    setNotice('');
    setResetSent(false);
    setPreviewResetCode(null);
    api
      .adminStatus()
      .then((res) => {
        setAdminExists(res.adminExists);
        setRequiresPasscode(res.requiresPasscode);
      })
      .catch(() => {
        // Ignore silent status check error
      });
  }, [open, initialMode]);

  if (!open) return null;

  const handleRoleSwitch = (nextRole: 'student' | 'admin') => {
    setRoleTab(nextRole);
    setError('');
    setNotice('');
    setResetSent(false);
    if (nextRole === 'admin') {
      setMode(adminExists && !requiresPasscode ? 'login' : adminExists ? 'login' : 'admin-setup');
    } else {
      setMode('login');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');

    if (mode === 'forgot') {
      if (!email.trim() || !email.includes('@')) {
        setError('Please enter a valid email address.');
        return;
      }
      setLoading(true);
      try {
        if (!resetSent) {
          const res = await api.forgotPassword(email.trim());
          setNotice(res.message);
          setPreviewResetCode(res.previewResetCode);
          setResetSent(true);
        } else {
          if (resetCode.trim().length !== 6) {
            setError('Enter the 6-digit reset code.');
            setLoading(false);
            return;
          }
          if (newPassword.length < 8) {
            setError('New password must be at least 8 characters.');
            setLoading(false);
            return;
          }
          const res = await api.resetPassword({
            email: email.trim(),
            code: resetCode.trim(),
            newPassword,
          });
          setNotice(res.message);
          setMode('login');
          setResetSent(false);
          setResetCode('');
          setNewPassword('');
          setPreviewResetCode(null);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to process reset.');
      } finally {
        setLoading(false);
      }
      return;
    }

    if (!email.trim() || !email.includes('@')) {
      setError('Enter a valid email address.');
      return;
    }
    if ((mode === 'register' || mode === 'admin-setup') && fullName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (password.length < (mode === 'login' ? 1 : 8)) {
      setError(
        mode === 'login'
          ? 'Please enter your password.'
          : 'Password must be at least 8 characters with letters and numbers.'
      );
      return;
    }

    setLoading(true);
    try {
      let auth: AuthResponse;
      if (mode === 'register') {
        auth = await api.register({
          fullName: fullName.trim(),
          email: email.trim(),
          password,
        });
      } else if (mode === 'admin-setup') {
        auth = await api.setupAdmin({
          fullName: fullName.trim(),
          email: email.trim(),
          password,
          passcode: passcode.trim() || undefined,
        });
        setAdminExists(true);
      } else {
        auth = await api.login({
          email: email.trim(),
          password,
          role: roleTab,
        });
      }
      onSuccess(auth);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#24332D]/45 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="relative w-full max-w-md rounded-2xl bg-white border border-[#DDD5C4] shadow-xl p-6 sm:p-8 max-h-[92vh] overflow-y-auto">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close authentication modal"
          className="absolute right-4 top-4 p-2 rounded-lg text-[#52645C] hover:text-[#24332D] hover:bg-[#F4F0E6] transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2.5 mb-5">
          <BrandMark className="w-7 h-7" />
          <span className="font-display font-semibold text-lg text-[#24332D]">Scholora</span>
        </div>

        <h2 id="auth-modal-title" className="font-display text-2xl font-semibold text-[#24332D]">
          {mode === 'register'
            ? 'Create student account'
            : mode === 'admin-setup'
              ? 'Initial admin setup'
              : mode === 'forgot'
                ? 'Reset your password'
                : roleTab === 'admin'
                  ? 'Administrator sign in'
                  : 'Welcome back'}
        </h2>
        <p className="mt-1 text-sm text-[#52645C]">
          {mode === 'register'
            ? 'Check eligibility, save scholarships, and manage applications.'
            : mode === 'admin-setup'
              ? 'Claim the administrator account to manage scholarships and review applications.'
              : mode === 'forgot'
                ? 'Generate a one-time code to securely update your password.'
                : 'Sign in with your Scholora email and password.'}
        </p>

        {mode !== 'forgot' && (
          <div className="mt-5 grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#F4F0E6] border border-[#E3DCCD]">
            <button
              type="button"
              onClick={() => handleRoleSwitch('student')}
              className={`py-2 px-3 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                roleTab === 'student'
                  ? 'bg-white text-[#145C45] shadow-xs'
                  : 'text-[#52645C] hover:text-[#24332D]'
              }`}
            >
              Student
            </button>
            <button
              type="button"
              onClick={() => handleRoleSwitch('admin')}
              className={`py-2 px-3 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                roleTab === 'admin'
                  ? 'bg-white text-[#145C45] shadow-xs'
                  : 'text-[#52645C] hover:text-[#24332D]'
              }`}
            >
              Admin
            </button>
          </div>
        )}

        {error && (
          <div className="mt-4 rounded-xl bg-[#FDF2F2] border border-[#F1C5C5] px-4 py-3 text-sm text-[#8C2B2B]">
            {error}
          </div>
        )}

        {notice && (
          <div className="mt-4 rounded-xl bg-[#EDF5F1] border border-[#C3DEC9] px-4 py-3 text-sm text-[#145C45]">
            <p>{notice}</p>
            {previewResetCode && (
              <p className="mt-2 font-mono text-base font-semibold tracking-wider text-[#145C45]">
                Demo code: {previewResetCode}
              </p>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {(mode === 'register' || mode === 'admin-setup') && (
            <div>
              <label className="block text-sm font-medium text-[#24332D] mb-1.5">
                Full name
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Ananya Sharma"
                autoComplete="name"
                className="w-full rounded-xl border border-[#DDD5C4] bg-white px-3.5 py-2.5 text-sm text-[#24332D] placeholder:text-[#86938C] focus:border-[#145C45] focus:outline-none"
                required
              />
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-[#24332D] mb-1.5">
              Email address
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@university.edu"
              autoComplete="email"
              className="w-full rounded-xl border border-[#DDD5C4] bg-white px-3.5 py-2.5 text-sm text-[#24332D] placeholder:text-[#86938C] focus:border-[#145C45] focus:outline-none"
              required
            />
          </div>

          {mode === 'forgot' && resetSent && (
            <>
              <div>
                <label className="block text-sm font-medium text-[#24332D] mb-1.5">
                  6-digit reset code
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={resetCode}
                  onChange={(e) => setResetCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="123456"
                  className="w-full rounded-xl border border-[#DDD5C4] bg-white px-3.5 py-2.5 text-sm font-mono tracking-widest text-[#24332D] focus:border-[#145C45] focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#24332D] mb-1.5">
                  New password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 8 chars with letter & number"
                    autoComplete="new-password"
                    className="w-full rounded-xl border border-[#DDD5C4] bg-white px-3.5 py-2.5 pr-11 text-sm text-[#24332D] focus:border-[#145C45] focus:outline-none"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#52645C] hover:text-[#145C45]"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </>
          )}

          {mode !== 'forgot' && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-sm font-medium text-[#24332D]">Password</label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot');
                      setError('');
                      setNotice('');
                      setResetSent(false);
                    }}
                    className="text-xs font-medium text-[#145C45] hover:underline"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    mode === 'login' ? 'Enter password' : '8+ chars with letters & numbers'
                  }
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  className="w-full rounded-xl border border-[#DDD5C4] bg-white px-3.5 py-2.5 pr-11 text-sm text-[#24332D] placeholder:text-[#86938C] focus:border-[#145C45] focus:outline-none"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#52645C] hover:text-[#145C45]"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          )}

          {mode === 'admin-setup' && requiresPasscode && (
            <div>
              <label className="block text-sm font-medium text-[#24332D] mb-1.5">
                Admin setup passcode
              </label>
              <input
                type="password"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Enter server ADMIN_PASSCODE"
                className="w-full rounded-xl border border-[#DDD5C4] bg-white px-3.5 py-2.5 text-sm text-[#24332D] focus:border-[#145C45] focus:outline-none"
                required
              />
            </div>
          )}

          {mode === 'admin-setup' && (
            <div className="flex items-start gap-2.5 rounded-xl bg-[#F4F0E6] p-3 text-xs text-[#52645C]">
              <ShieldCheck className="w-4 h-4 text-[#145C45] shrink-0 mt-0.5" />
              <span>
                This one-time setup creates the administrator account and locks automatically
                once claimed.
              </span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#145C45] px-4 py-3 text-sm font-semibold text-white hover:bg-[#0E4332] disabled:opacity-60 transition-colors"
          >
            {mode === 'forgot' && <KeyRound className="w-4 h-4" />}
            {loading
              ? 'Please wait…'
              : mode === 'register'
                ? 'Create student account'
                : mode === 'admin-setup'
                  ? 'Create admin account'
                  : mode === 'forgot'
                    ? resetSent
                      ? 'Update password'
                      : 'Generate reset code'
                    : roleTab === 'admin'
                      ? 'Sign in as admin'
                      : 'Sign in'}
          </button>
        </form>

        <div className="mt-5 pt-4 border-t border-[#E3DCCD] text-center text-sm text-[#52645C]">
          {roleTab === 'student' && mode === 'login' && (
            <>
              New to Scholora?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError('');
                  setNotice('');
                }}
                className="font-semibold text-[#145C45] hover:underline"
              >
                Register as a student
              </button>
            </>
          )}
          {roleTab === 'student' && mode === 'register' && (
            <>
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                  setNotice('');
                }}
                className="font-semibold text-[#145C45] hover:underline"
              >
                Sign in
              </button>
            </>
          )}
          {roleTab === 'admin' && mode === 'login' && (!adminExists || requiresPasscode) && (
            <button
              type="button"
              onClick={() => {
                setMode('admin-setup');
                setError('');
                setNotice('');
              }}
              className="font-semibold text-[#145C45] hover:underline"
            >
              Set up administrator account
            </button>
          )}
          {roleTab === 'admin' && mode === 'admin-setup' && adminExists && (
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
                setNotice('');
              }}
              className="font-semibold text-[#145C45] hover:underline"
            >
              Back to admin sign in
            </button>
          )}
          {mode === 'forgot' && (
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setResetSent(false);
                setError('');
                setNotice('');
              }}
              className="font-semibold text-[#145C45] hover:underline"
            >
              Back to sign in
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
