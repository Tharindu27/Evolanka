'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';

import PasswordResetShell, { FieldIcon, inputClass, loginHref } from '@/components/auth/password-reset-shell';
import { getErrorMessage, resetPassword, type AuthRole } from '@/lib/api';

// Reads the role from the link only to pick the right look and sign-in page; the server verifies the token itself.
function roleFromToken(token: string): AuthRole {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return payload.role === 'provider' ? 'provider' : 'tourist';
  } catch {
    return 'tourist';
  }
}

const rules = [
  { label: 'At least 8 characters', test: (value: string) => value.length >= 8 },
  { label: 'Contains a letter', test: (value: string) => /[A-Za-z]/.test(value) },
  { label: 'Contains a number', test: (value: string) => /\d/.test(value) },
];

function ResetPasswordContent() {
  const router = useRouter();
  const token = useSearchParams().get('token') ?? '';
  const role = roleFromToken(token);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  if (!token) {
    return (
      <PasswordResetShell role={role} title="Link not valid" subtitle="This password reset link is missing or incomplete.">
        <Link href="/auth/forgot-password" className="btn-primary block w-full rounded-xl py-3 text-center text-sm font-semibold shadow-sm">
          Request a new link
        </Link>
      </PasswordResetShell>
    );
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!rules.every((rule) => rule.test(password))) {
      setError('Your password must be at least 8 characters and contain letters and numbers.');
      return;
    }
    if (password.length > 72) {
      setError('Your password must be 72 characters or fewer.');
      return;
    }
    if (password !== confirm) {
      setError('The two passwords do not match.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await resetPassword({ token, password });
      setDone(true);
      setTimeout(() => router.push(loginHref(role)), 2500);
    } catch (err) {
      setError(getErrorMessage(err));
      setSubmitting(false);
    }
  };

  if (done) {
    return (
      <PasswordResetShell role={role} title="Password updated" subtitle="You can now sign in with your new password.">
        <p className="mb-4 rounded-2xl bg-emerald-50/95 px-4 py-3 text-center text-sm font-semibold text-emerald-700">Taking you to the sign-in page...</p>
        <Link href={loginHref(role)} className="btn-primary block w-full rounded-xl py-3 text-center text-sm font-semibold shadow-sm">
          Sign in now
        </Link>
      </PasswordResetShell>
    );
  }

  const expired = /invalid or has expired/i.test(error);

  return (
    <PasswordResetShell role={role} title="Choose a new password" subtitle="Pick something you haven't used for this account before.">
      <form className="flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
        {[
          { id: 'new-password', label: 'New Password', value: password, set: setPassword, autoComplete: 'new-password' },
          { id: 'confirm-password', label: 'Confirm New Password', value: confirm, set: setConfirm, autoComplete: 'new-password' },
        ].map((field) => (
          <div key={field.id} className="flex flex-col gap-1">
            <label htmlFor={field.id} className="px-1 text-sm font-medium text-white">
              {field.label}
            </label>
            <div className="group relative">
              <FieldIcon>
                <rect x="4" y="11" width="16" height="9" rx="2" />
                <path d="M8 11V8a4 4 0 1 1 8 0v3" />
              </FieldIcon>
              <input
                id={field.id}
                type={show ? 'text' : 'password'}
                autoComplete={field.autoComplete}
                required
                maxLength={72}
                value={field.value}
                onChange={(event) => field.set(event.target.value)}
                placeholder="********"
                className={`${inputClass} pr-11`}
              />
              {field.id === 'new-password' ? (
                <button
                  type="button"
                  onClick={() => setShow((value) => !value)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500 transition-colors hover:text-slate-800"
                  aria-label={show ? 'Hide passwords' : 'Show passwords'}
                >
                  {show ? 'Hide' : 'Show'}
                </button>
              ) : null}
            </div>
          </div>
        ))}

        <ul className="grid gap-1 rounded-xl bg-white/80 px-4 py-3 text-xs">
          {rules.map((rule) => {
            const ok = rule.test(password);
            return (
              <li key={rule.label} className={`flex items-center gap-2 font-medium ${ok ? 'text-emerald-700' : 'text-slate-500'}`}>
                <span className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] text-white ${ok ? 'bg-emerald-600' : 'bg-slate-300'}`}>✓</span>
                {rule.label}
              </li>
            );
          })}
          <li className={`flex items-center gap-2 font-medium ${confirm && confirm === password ? 'text-emerald-700' : 'text-slate-500'}`}>
            <span className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] text-white ${confirm && confirm === password ? 'bg-emerald-600' : 'bg-slate-300'}`}>✓</span>
            Passwords match
          </li>
        </ul>

        {error ? (
          <p role="alert" className="rounded-lg bg-[#fdecea] px-3 py-2 text-sm font-semibold text-[#d93025]">
            {error}{' '}
            {expired ? (
              <Link href={`/auth/forgot-password${role === 'provider' ? '?role=provider' : ''}`} className="underline underline-offset-2">
                Request a new link
              </Link>
            ) : null}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={submitting}
          className="btn-primary mt-1 w-full rounded-xl py-3 text-sm font-semibold shadow-sm transition-all active:scale-[0.98] disabled:opacity-60"
        >
          {submitting ? 'Saving...' : 'Reset password'}
        </button>
      </form>
    </PasswordResetShell>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ResetPasswordContent />
    </Suspense>
  );
}
