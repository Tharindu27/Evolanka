'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState, type SyntheticEvent } from 'react';

import AdminAuthShell, { AdminFieldIcon, adminInputClass, adminPrimaryButton } from '@/components/admin-dashboard/AdminAuthShell';
import { resetAdminPassword, setAdminLoginNotice } from '@/lib/admin-api';
import { getErrorMessage } from '@/lib/api';

const lockIcon = (
  <>
    <rect x="4" y="10" width="16" height="11" rx="2" />
    <path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3" />
  </>
);

function AdminResetPasswordContent() {
  const router = useRouter();
  const token = useSearchParams().get('token') ?? '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!token) {
    return (
      <AdminAuthShell eyebrow="Account recovery" title="Link not valid" subtitle="This password reset link is missing or incomplete." icon={lockIcon}>
        <Link href="/admin/forgot-password" className={adminPrimaryButton}>
          Request a new link
        </Link>
      </AdminAuthShell>
    );
  }

  const longEnough = password.length >= 8;
  const matches = confirm.length > 0 && confirm === password;

  const handleSubmit = async (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!longEnough) {
      setError('Your new password must be at least 8 characters.');
      return;
    }
    if (password.length > 72) {
      setError('Your new password must be 72 characters or fewer.');
      return;
    }
    if (!matches) {
      setError('The two passwords do not match.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await resetAdminPassword({ token, password });
      // Shown on the sign-in page, which is where we send the admin next.
      setAdminLoginNotice('Your password has been reset. Sign in with your new password.');
      router.replace('/admin/admin-login');
    } catch (err) {
      setError(getErrorMessage(err));
      setSubmitting(false);
    }
  };

  const expired = /invalid or has expired/i.test(error);

  return (
    <AdminAuthShell eyebrow="Account recovery" title="Set a new password" subtitle="Choose a new password for your admin account." icon={lockIcon}>
      <form className="space-y-5" onSubmit={handleSubmit} noValidate>
        {[
          { id: 'admin-new-password', label: 'New password', value: password, set: setPassword },
          { id: 'admin-confirm-password', label: 'Confirm new password', value: confirm, set: setConfirm },
        ].map((field, index) => (
          <div key={field.id} className="space-y-2">
            <label htmlFor={field.id} className="block text-sm font-semibold text-[#183354]">
              {field.label}
            </label>
            <div className="relative">
              <AdminFieldIcon>{lockIcon}</AdminFieldIcon>
              <input
                id={field.id}
                type={show ? 'text' : 'password'}
                autoComplete="new-password"
                autoFocus={index === 0}
                maxLength={72}
                value={field.value}
                onChange={(event) => field.set(event.target.value)}
                placeholder={index === 0 ? 'At least 8 characters' : 'Type it again'}
                className={`${adminInputClass} pr-16`}
              />
              {index === 0 ? (
                <button
                  type="button"
                  onClick={() => setShow((value) => !value)}
                  aria-label={show ? 'Hide passwords' : 'Show passwords'}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 rounded-md px-1 text-xs font-semibold text-slate-500 transition hover:text-[#001a43]"
                >
                  {show ? 'Hide' : 'Show'}
                </button>
              ) : null}
            </div>
          </div>
        ))}

        <ul className="space-y-1.5 rounded-xl border border-[#e7edf5] bg-[#f9fbfe] px-4 py-3 text-xs font-medium">
          {[
            { ok: longEnough, label: 'At least 8 characters' },
            { ok: matches, label: 'Passwords match' },
          ].map((rule) => (
            <li key={rule.label} className={`flex items-center gap-2 ${rule.ok ? 'text-emerald-700' : 'text-slate-500'}`}>
              <span className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] text-white ${rule.ok ? 'bg-emerald-600' : 'bg-slate-300'}`}>✓</span>
              {rule.label}
            </li>
          ))}
        </ul>

        {error ? (
          <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm leading-5 text-rose-700">
            {error}{' '}
            {expired ? (
              <Link href="/admin/forgot-password" className="font-semibold underline underline-offset-2">
                Request a new link
              </Link>
            ) : null}
          </p>
        ) : null}

        <button type="submit" disabled={submitting} className={adminPrimaryButton}>
          {submitting ? 'Saving…' : 'Reset password'}
        </button>
      </form>
    </AdminAuthShell>
  );
}

export default function AdminResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <AdminResetPasswordContent />
    </Suspense>
  );
}
