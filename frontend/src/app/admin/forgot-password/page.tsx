'use client';

import { useState, type SyntheticEvent } from 'react';

import AdminAuthShell, { AdminFieldIcon, adminInputClass, adminPrimaryButton } from '@/components/admin-dashboard/AdminAuthShell';
import { requestAdminPasswordReset } from '@/lib/admin-api';
import { getErrorMessage } from '@/lib/api';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const keyIcon = (
  <>
    <circle cx="8" cy="15" r="4" />
    <path d="m10.8 12.2 8.7-8.7M17 6l2.5 2.5M14.5 8.5 16 10" />
  </>
);

export default function AdminForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = email.trim();
    if (!EMAIL_PATTERN.test(value)) {
      setError('Enter a valid email address.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await requestAdminPasswordReset(value);
      setSentTo(value);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (sentTo) {
    return (
      <AdminAuthShell
        eyebrow="Check your inbox"
        title="Reset link sent"
        subtitle="Follow the link in the email to choose a new password."
        icon={
          <>
            <rect x="3.5" y="5" width="17" height="14" rx="2" />
            <path d="m4.5 7 7.5 5.5L19.5 7" />
          </>
        }
      >
        <div className="space-y-4">
          <p className="rounded-xl border border-[#d7e4f7] bg-[#f3f7fd] px-4 py-3 text-sm leading-6 text-[#183354]">
            If <strong className="break-all">{sentTo}</strong> belongs to an admin account, a reset link is on its way. It works once and expires in
            30 minutes.
          </p>
          <p className="text-xs leading-5 text-slate-500">Nothing arrived? Check your spam folder, or ask a Super Admin to help you get back in.</p>
          <button
            type="button"
            onClick={() => setSentTo('')}
            className="w-full rounded-xl border border-[#d8e0ec] bg-white py-3 text-sm font-semibold text-[#183354] transition hover:bg-[#f4f7fc]"
          >
            Use a different email
          </button>
        </div>
      </AdminAuthShell>
    );
  }

  return (
    <AdminAuthShell
      eyebrow="Account recovery"
      title="Forgot password?"
      subtitle="Enter your admin email address and we'll send you a link to reset your password."
      icon={keyIcon}
    >
      <form className="space-y-5" onSubmit={handleSubmit} noValidate>
        <div className="space-y-2">
          <label htmlFor="admin-reset-email" className="block text-sm font-semibold text-[#183354]">
            Email address
          </label>
          <div className="relative">
            <AdminFieldIcon>
              <rect x="3.5" y="5" width="17" height="14" rx="2" />
              <path d="m4.5 7 7.5 5.5L19.5 7" />
            </AdminFieldIcon>
            <input
              id="admin-reset-email"
              type="email"
              autoComplete="username"
              autoFocus
              maxLength={254}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="admin@example.com"
              aria-invalid={Boolean(error)}
              className={adminInputClass}
            />
          </div>
        </div>

        {error ? (
          <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm leading-5 text-rose-700">
            {error}
          </p>
        ) : null}

        <button type="submit" disabled={submitting} className={adminPrimaryButton}>
          {submitting ? 'Sending link…' : 'Send reset link'}
        </button>
      </form>
    </AdminAuthShell>
  );
}
