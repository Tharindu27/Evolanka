'use client';

import { useMemo, useState, type FormEvent } from 'react';

import type { AgencyGuide, AgencyGuideInput, GuideBooking } from '@/lib/guides-api';

import { Avatar, buttonClass, Card, EmptyState, FormField, Icon, inputClass, Modal, formatRange, localDateKey } from './agency-ui';

type Props = {
  team: AgencyGuide[];
  bookings: GuideBooking[];
  working: boolean;
  onAdd: (input: AgencyGuideInput) => Promise<void>;
  onUpdate: (member: AgencyGuide, input: Partial<AgencyGuideInput> & { status?: AgencyGuide['status'] }) => Promise<void>;
  onRemove: (member: AgencyGuide) => Promise<void>;
};

type Draft = { fullName: string; phone: string; email: string; licenseNumber: string; languages: string; yearsExperience: string };
type DraftErrors = Partial<Record<keyof Draft, string>>;

const emptyDraft: Draft = { fullName: '', phone: '', email: '', licenseNumber: '', languages: '', yearsExperience: '0' };

const PHONE = /^\+?[0-9][0-9 ()-]{5,18}[0-9]$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const LICENSE = /^[A-Za-z0-9][A-Za-z0-9 /-]{1,38}[A-Za-z0-9]$/;

const splitLanguages = (value: string) => {
  const seen = new Set<string>();
  return value
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item && !seen.has(item.toLowerCase()) && seen.add(item.toLowerCase()));
};

// Mirrors the API's rules so mistakes show next to the field before anything is sent.
function validate(draft: Draft, team: AgencyGuide[], editingId: number | null): DraftErrors {
  const errors: DraftErrors = {};
  const name = draft.fullName.trim();
  if (name.length < 2) errors.fullName = 'Enter the guide’s full name.';
  else if (name.length > 120) errors.fullName = 'Keep the name under 120 characters.';

  const phone = draft.phone.trim();
  const digits = phone.replace(/\D/g, '');
  if (!phone) errors.phone = 'Enter a phone number.';
  else if (!PHONE.test(phone) || digits.length < 7 || digits.length > 15) errors.phone = 'Enter a valid phone number, e.g. +94 77 123 4567.';
  else if (team.some((member) => member.id !== editingId && member.phone.replace(/\D/g, '') === digits)) errors.phone = 'Another team guide already uses this number.';

  const email = draft.email.trim();
  if (email && (!EMAIL.test(email) || email.length > 160)) errors.email = 'Enter a valid email address.';

  const license = draft.licenseNumber.trim();
  if (license && !LICENSE.test(license)) errors.licenseNumber = 'Use letters, numbers, spaces, / or - (3–40 characters).';

  const languages = splitLanguages(draft.languages);
  if (languages.length > 20) errors.languages = 'List up to 20 languages.';
  else if (languages.some((language) => language.length < 2 || language.length > 40)) errors.languages = 'Each language should be 2–40 characters.';

  const years = draft.yearsExperience.trim();
  if (!/^\d{1,2}$/.test(years) || Number(years) > 60) errors.yearsExperience = 'Enter a number from 0 to 60.';

  return errors;
}

export default function AgencyTeam({ team, bookings, working, onAdd, onUpdate, onRemove }: Props) {
  const [editor, setEditor] = useState<{ member: AgencyGuide | null } | null>(null);
  const [confirmRemove, setConfirmRemove] = useState<AgencyGuide | null>(null);
  const [query, setQuery] = useState('');
  const today = localDateKey();

  // Upcoming tours and completed tours per team guide.
  const workload = useMemo(() => {
    const map = new Map<number, { upcoming: GuideBooking[]; completed: number }>();
    for (const booking of bookings) {
      if (!booking.assignedGuide) continue;
      const entry = map.get(booking.assignedGuide.id) ?? { upcoming: [], completed: 0 };
      if ((booking.status === 'PENDING' || booking.status === 'CONFIRMED') && booking.endDate >= today) entry.upcoming.push(booking);
      if (booking.status === 'COMPLETED') entry.completed += 1;
      map.set(booking.assignedGuide.id, entry);
    }
    for (const entry of map.values()) entry.upcoming.sort((a, b) => a.startDate.localeCompare(b.startDate));
    return map;
  }, [bookings, today]);

  const filtered = team.filter((member) => {
    const needle = query.trim().toLowerCase();
    if (!needle) return true;
    return [member.fullName, member.phone, member.email ?? '', member.licenseNumber ?? '', ...member.languages].some((value) => value.toLowerCase().includes(needle));
  });

  const activeCount = team.filter((member) => member.status === 'ACTIVE').length;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-[20px] border border-[#e6ebf4] bg-white p-5">
          <p className="text-xs font-semibold text-slate-500">Team guides</p>
          <p className="mt-2 text-2xl font-bold text-[#001a43]">{team.length}</p>
        </div>
        <div className="rounded-[20px] border border-[#e6ebf4] bg-white p-5">
          <p className="text-xs font-semibold text-slate-500">Active</p>
          <p className="mt-2 text-2xl font-bold text-[#15803d]">{activeCount}</p>
        </div>
        <div className="rounded-[20px] border border-[#e6ebf4] bg-white p-5">
          <p className="text-xs font-semibold text-slate-500">Tours you can run per day</p>
          <p className="mt-2 text-2xl font-bold text-[#001a43]">{Math.max(activeCount, 1)}</p>
        </div>
      </div>

      <Card
        eyebrow="Your team"
        title="Guides"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative">
              <span className="sr-only">Search team</span>
              <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-slate-400" />
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search guides" className={`${inputClass} w-56 py-2 pl-9`} />
            </label>
            <button type="button" className={buttonClass.primary} onClick={() => setEditor({ member: null })}>
              <Icon name="person_add" className="text-[18px]" />
              Add guide
            </button>
          </div>
        }
      >
        {team.length === 0 ? (
          <EmptyState icon="groups" title="No guides on your team yet">
            Add the guides who work with your agency. Travellers can book as many tours a day as you have active guides.
          </EmptyState>
        ) : filtered.length === 0 ? (
          <EmptyState icon="search_off" title="No guides match your search" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#e6ebf4] text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">
                  <th className="py-3 pr-4 font-bold">Guide</th>
                  <th className="py-3 pr-4 font-bold">Languages</th>
                  <th className="py-3 pr-4 font-bold">Next tour</th>
                  <th className="py-3 pr-4 font-bold">Tours</th>
                  <th className="py-3 pr-4 font-bold">Status</th>
                  <th className="py-3 font-bold">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((member) => {
                  const load = workload.get(member.id);
                  const next = load?.upcoming[0];
                  return (
                    <tr key={member.id} className="border-b border-[#f0f3f9] last:border-0">
                      <td className="py-3.5 pr-4">
                        <div className="flex items-center gap-3">
                          <Avatar name={member.fullName} />
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[#001a43]">{member.fullName}</p>
                            <p className="truncate text-xs text-slate-500">
                              {member.phone}
                              {member.licenseNumber ? ` · Lic. ${member.licenseNumber}` : ''}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 pr-4">
                        <div className="flex max-w-[220px] flex-wrap gap-1">
                          {member.languages.length ? (
                            member.languages.slice(0, 3).map((language) => (
                              <span key={language} className="rounded-full bg-[#eef3fc] px-2 py-0.5 text-[11px] font-semibold text-[#0f3d9c]">
                                {language}
                              </span>
                            ))
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                          {member.languages.length > 3 ? <span className="text-[11px] text-slate-400">+{member.languages.length - 3}</span> : null}
                        </div>
                      </td>
                      <td className="py-3.5 pr-4 text-xs text-slate-600">{next ? `${formatRange(next.startDate, next.endDate)} · ${next.traveler.name}` : <span className="text-slate-400">No upcoming tours</span>}</td>
                      <td className="py-3.5 pr-4 text-xs text-slate-600">
                        <strong className="text-[#001a43]">{load?.upcoming.length ?? 0}</strong> upcoming · {load?.completed ?? 0} done
                      </td>
                      <td className="py-3.5 pr-4">
                        <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ${member.status === 'ACTIVE' ? 'bg-[#e8f7ef] text-[#15803d]' : 'bg-slate-100 text-slate-500'}`}>
                          {member.status === 'ACTIVE' ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="py-3.5">
                        <div className="flex justify-end gap-1.5">
                          <button type="button" className={buttonClass.small} disabled={working} onClick={() => setEditor({ member })} aria-label={`Edit ${member.fullName}`}>
                            <Icon name="edit" className="text-[15px]" />
                            Edit
                          </button>
                          <button
                            type="button"
                            className={buttonClass.small}
                            disabled={working}
                            onClick={() => void onUpdate(member, { status: member.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' })}
                          >
                            {member.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                          </button>
                          <button type="button" className={`${buttonClass.small} text-[#b91c1c] hover:border-[#b91c1c]`} disabled={working} onClick={() => setConfirmRemove(member)} aria-label={`Remove ${member.fullName}`}>
                            <Icon name="delete" className="text-[15px]" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {editor ? (
        <GuideEditor
          key={editor.member?.id ?? 'new'}
          member={editor.member}
          team={team}
          onClose={() => setEditor(null)}
          onSave={async (input) => {
            if (editor.member) await onUpdate(editor.member, input);
            else await onAdd(input);
            setEditor(null);
          }}
        />
      ) : null}

      {confirmRemove ? (
        <Modal
          title={`Remove ${confirmRemove.fullName}?`}
          eyebrow="Team"
          onClose={() => setConfirmRemove(null)}
          footer={
            <>
              <button type="button" className={buttonClass.secondary} onClick={() => setConfirmRemove(null)}>
                Keep guide
              </button>
              <button
                type="button"
                className={buttonClass.danger}
                disabled={working}
                onClick={async () => {
                  await onRemove(confirmRemove);
                  setConfirmRemove(null);
                }}
              >
                Remove guide
              </button>
            </>
          }
        >
          <p className="text-sm text-slate-600">
            They will be removed from your team. Past tours stay in your history without their name. Guides who lead upcoming tours must be reassigned first.
          </p>
        </Modal>
      ) : null}
    </div>
  );
}

function GuideEditor({ member, team, onClose, onSave }: { member: AgencyGuide | null; team: AgencyGuide[]; onClose: () => void; onSave: (input: AgencyGuideInput) => Promise<void> }) {
  const [draft, setDraft] = useState<Draft>(
    member
      ? {
          fullName: member.fullName,
          phone: member.phone,
          email: member.email ?? '',
          licenseNumber: member.licenseNumber ?? '',
          languages: member.languages.join(', '),
          yearsExperience: String(member.yearsExperience),
        }
      : emptyDraft,
  );
  const [touched, setTouched] = useState<Partial<Record<keyof Draft, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const errors = validate(draft, team, member?.id ?? null);
  const show = (field: keyof Draft) => (submitted || touched[field] ? errors[field] : undefined);

  const field = (name: keyof Draft) => ({
    id: `agency-guide-${name}`,
    value: draft[name],
    onChange: (event: { target: { value: string } }) => setDraft((current) => ({ ...current, [name]: event.target.value })),
    onBlur: () => setTouched((current) => ({ ...current, [name]: true })),
    'aria-invalid': Boolean(show(name)),
    'aria-describedby': show(name) ? `agency-guide-${name}-error` : undefined,
    className: inputClass,
  });

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    const first = (Object.keys(errors) as (keyof Draft)[])[0];
    if (first) {
      document.getElementById(`agency-guide-${first}`)?.focus();
      return;
    }
    setSaving(true);
    try {
      const email = draft.email.trim();
      const licenseNumber = draft.licenseNumber.trim();
      await onSave({
        fullName: draft.fullName.trim(),
        phone: draft.phone.trim(),
        // A new guide leaves empty optional fields out; an edit sends "" to clear them.
        ...(email || member ? { email } : {}),
        ...(licenseNumber || member ? { licenseNumber } : {}),
        languages: splitLanguages(draft.languages),
        yearsExperience: Number(draft.yearsExperience),
      });
    } finally {
      setSaving(false);
    }
  };

  const onSubmit = (event: FormEvent) => void submit(event);

  return (
    <Modal
      title={member ? `Edit ${member.fullName}` : 'Add a guide to your team'}
      eyebrow="Team"
      onClose={onClose}
      footer={
        <>
          <button type="button" className={buttonClass.secondary} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="agency-guide-form" className={buttonClass.primary} disabled={saving}>
            <Icon name="check" className="text-[18px]" />
            {saving ? 'Saving…' : member ? 'Save changes' : 'Add guide'}
          </button>
        </>
      }
    >
      <form id="agency-guide-form" noValidate onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <FormField label="Full name *" htmlFor="agency-guide-fullName" error={show('fullName')}>
            <input {...field('fullName')} maxLength={120} autoComplete="name" placeholder="e.g. Kasun Perera" />
          </FormField>
        </div>
        <FormField label="Phone *" htmlFor="agency-guide-phone" error={show('phone')}>
          <input {...field('phone')} inputMode="tel" autoComplete="tel" placeholder="+94 77 123 4567" maxLength={20} />
        </FormField>
        <FormField label="Email" htmlFor="agency-guide-email" error={show('email')}>
          <input {...field('email')} type="email" autoComplete="email" placeholder="Optional" maxLength={160} />
        </FormField>
        <FormField label="Guide licence number" htmlFor="agency-guide-licenseNumber" error={show('licenseNumber')} hint="SLTDA or national guide licence, if any">
          <input {...field('licenseNumber')} placeholder="Optional" maxLength={40} />
        </FormField>
        <FormField label="Years of experience *" htmlFor="agency-guide-yearsExperience" error={show('yearsExperience')}>
          <input {...field('yearsExperience')} inputMode="numeric" maxLength={2} />
        </FormField>
        <div className="sm:col-span-2">
          <FormField label="Languages" htmlFor="agency-guide-languages" error={show('languages')} hint="Separate with commas, e.g. English, German, Sinhala">
            <input {...field('languages')} placeholder="English, Sinhala" />
          </FormField>
        </div>
      </form>
    </Modal>
  );
}
