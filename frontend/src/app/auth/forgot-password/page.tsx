'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';

import PasswordResetShell, { FieldIcon, inputClass, loginHref } from '@/components/auth/password-reset-shell';
import { getErrorMessage, requestPasswordReset, type AuthRole } from '@/lib/api';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function ForgotPasswordContent() {
  const role: AuthRole = useSearchParams().get('role') === 'provider' ? 'provider' : 'tourist';
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = email.trim();
    if (!EMAIL_PATTERN.test(value)) {
      setError('Enter a valid email address.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await requestPasswordReset({ email: value, role });
      setSentTo(value);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (sentTo) {
    return (
      <PasswordResetShell role={role} title="Check your email" subtitle="We've sent you a link to reset your password.">
        <div className="space-y-4 text-center">
          <p className="rounded-2xl bg-white/85 px-4 py-4 text-sm text-slate-700">
            If an account exists for <strong className="break-all text-[#001a43]">{sentTo}</strong>, a reset link is on its way. The link works once and
            expires in 30 minutes.
          </p>
          <p className="text-xs text-white/90">Didn&apos;t get it? Check your spam folder, or try again in a few minutes.</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              onClick={() => setSentTo('')}
              className="flex-1 rounded-xl border border-slate-300 bg-white/85 py-3 text-sm font-semibold text-slate-800 transition hover:bg-white"
            >
              Use a different email
            </button>
            <Link href={loginHref(role)} className="btn-primary flex-1 rounded-xl py-3 text-center text-sm font-semibold shadow-sm">
              Back to sign in
            </Link>
          </div>
        </div>
      </PasswordResetShell>
    );
  }

  return (
    <PasswordResetShell
      role={role}
      title="Forgot your password?"
      subtitle={`Enter the email of your ${role === 'provider' ? 'provider' : 'traveller'} account and we'll send you a reset link.`}
    >
      <form className="flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
        <div className="flex flex-col gap-1">
          <label htmlFor="reset-email" className="px-1 text-sm font-medium text-white">
            Email Address
          </label>
          <div className="group relative">
            <FieldIcon>
              <path d="M4 6h16v12H4z" />
              <path d="m4 7 8 6 8-6" />
            </FieldIcon>
            <input
              id="reset-email"
              type="email"
              autoComplete="email"
              autoFocus
              required
              maxLength={254}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder={role === 'provider' ? 'name@company.com' : 'name@example.com'}
              aria-invalid={Boolean(error)}
              className={inputClass}
            />
          </div>
        </div>

        {error ? (
          <p role="alert" className="rounded-lg bg-[#fdecea] px-3 py-2 text-sm font-semibold text-[#d93025]">
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={submitting}
          className="btn-primary mt-1 w-full rounded-xl py-3 text-sm font-semibold shadow-sm transition-all active:scale-[0.98] disabled:opacity-60"
        >
          {submitting ? 'Sending link...' : 'Send reset link'}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-white/95">
        Remembered it?{' '}
        <Link href={loginHref(role)} className="font-semibold text-[#003d9b] hover:underline">
          Sign in
        </Link>
      </p>
    </PasswordResetShell>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ForgotPasswordContent />
    </Suspense>
  );
}
