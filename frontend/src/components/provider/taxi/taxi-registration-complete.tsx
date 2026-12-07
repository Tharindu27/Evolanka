'use client';

import Link from 'next/link';

import { REGISTER_TAXI_HREF, TAXI_DOCUMENTS, useProviderTaxis, type ProviderTaxi, type TaxiDocumentKey } from '@/lib/provider-taxis';

const LISTINGS_HREF = '/provider/profile/listings/taxi-listings';

const formatSize = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

// Where the application stands; the last step is reached only when an admin approves the taxi.
function ReviewTimeline({ taxi }: { taxi: ProviderTaxi }) {
  const approved = taxi.status === 'ACTIVE';
  const rejected = taxi.status === 'REJECTED';
  const steps = [
    { title: 'Registration submitted', detail: 'Your details and documents were received.', state: 'done' },
    {
      title: 'Admin review',
      detail: rejected
        ? 'Your application was not approved. Check your details and submit again.'
        : 'Our team checks your NIC, licence, vehicle papers and insurance. This usually takes 2–3 business days.',
      state: approved ? 'done' : rejected ? 'failed' : 'current',
    },
    {
      title: 'Active on EVOLANKA',
      detail: 'Once an admin approves it, your taxi becomes active and travelers can book rides with you.',
      state: approved ? 'done' : 'next',
    },
  ] as const;

  return (
    <ol className="mt-7 space-y-0">
      {steps.map((step, index) => (
        <li key={step.title} className="relative flex gap-4 pb-6 last:pb-0">
          {index < steps.length - 1 ? (
            <span
              aria-hidden="true"
              className={`absolute left-[15px] top-8 h-[calc(100%-2rem)] w-0.5 ${step.state === 'done' ? 'bg-[#b08d1f]' : 'bg-[#e3e8f4]'}`}
            />
          ) : null}
          <span
            className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
              step.state === 'done'
                ? 'bg-[#b08d1f] text-white'
                : step.state === 'current'
                  ? 'border-2 border-[#b08d1f] bg-[#fbf6e4] text-[#b08d1f]'
                  : step.state === 'failed'
                    ? 'bg-[#c0392b] text-white'
                    : 'border-2 border-[#dce3f1] bg-white text-[#8a93a8]'
            }`}
          >
            {step.state === 'done' ? '✓' : step.state === 'failed' ? '✕' : index + 1}
          </span>
          <div className="pt-1">
            <p className={`text-sm font-bold ${step.state === 'next' ? 'text-[#8a93a8]' : 'text-[#001a43]'}`}>
              {step.title}
              {step.state === 'current' ? (
                <span className="ml-2 inline-flex items-center gap-1.5 rounded-full bg-[#fbf6e4] px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[#b08d1f]">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#b08d1f]" />
                  In progress
                </span>
              ) : null}
            </p>
            <p className="mt-1 text-xs leading-5 text-[#4e5568]">{step.detail}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

export default function TaxiRegistrationComplete({ taxiId }: { taxiId?: string }) {
  const taxis = useProviderTaxis();
  const taxi = taxis && taxiId ? taxis.find((item) => item.id === taxiId) : undefined;
  const documents = taxi ? (Object.entries(taxi.documents) as [TaxiDocumentKey, NonNullable<ProviderTaxi['documents'][TaxiDocumentKey]>][]) : [];

  const downloadSummary = () => {
    if (!taxi) return;
    const lines = [
      'EVOLANKA - Taxi Registration Summary',
      `Application Ref: ${taxi.reference}`,
      `Status: ${{ PENDING: 'Awaiting admin approval', ACTIVE: 'Active', REJECTED: 'Rejected' }[taxi.status]}`,
      `Driver: ${taxi.fullName}`,
      `Vehicle: ${taxi.type} · ${taxi.name}${taxi.plate ? ` · ${taxi.plate}` : ''}`,
      `Documents attached: ${documents.length}`,
      ...documents.map(([key, doc]) => `- ${TAXI_DOCUMENTS[key]}: ${doc.name} (${formatSize(doc.size)})`),
    ];
    const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/plain' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `taxi-registration-${taxi.reference}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="brand-backdrop relative flex min-h-screen flex-col bg-[#f9f9ff] text-[#041b3c]" style={{ fontFamily: 'Inter, sans-serif' }}>
      <header className="relative z-10 border-b border-[#e3e8f4] bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between px-5 py-4 md:px-8">
          <div className="flex items-center gap-3">
            <div className="text-[1.05rem] font-black uppercase tracking-[-0.05em] text-[#001a43]">EVOLANKA</div>
            <span className="rounded-md border border-[#e6d9a8] bg-[#fbf6e4] px-2 py-1 text-[10px] font-bold uppercase tracking-[0.22em] text-[#b08d1f]">
              Partner Portal
            </span>
          </div>
        </div>
      </header>

      <div className="relative z-10 flex flex-1 items-center justify-center px-4 py-10 md:px-8">
        <div className="w-full max-w-[600px] rounded-[1.6rem] border border-[#e3e8f4] bg-white p-6 shadow-[0_18px_50px_rgba(0,26,67,0.08)] md:p-8">
          {taxis === null ? (
            <p className="text-center text-sm text-[#4e5568]">Loading your registration…</p>
          ) : !taxi ? (
            <div className="text-center">
              <h1 className="brand-page-title text-2xl font-black tracking-[-0.05em]">Registration not found</h1>
              <p className="mt-3 text-sm text-[#4e5568]">We could not find this taxi registration in this browser.</p>
              <Link href={LISTINGS_HREF} className="mt-5 inline-block font-bold text-[#a28116] underline">
                Go to your taxi listings
              </Link>
            </div>
          ) : (
            <>
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-[#e6d9a8] bg-[#fbf6e4]">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#b08d1f] text-lg font-bold text-white">✓</span>
              </div>

              <h1 className="brand-page-title mt-5 text-center text-3xl font-black tracking-[-0.05em]">Registration Submitted!</h1>
              <p className="mt-3 text-center text-sm leading-6 text-[#4e5568]">
                Thanks, {taxi.fullName.split(' ')[0]}. Your {taxi.type.toLowerCase()} <strong className="text-[#001a43]">{taxi.name}</strong>
                {taxi.plate ? ` (${taxi.plate})` : ''} is now waiting for approval.
              </p>

              <div className="mt-6 rounded-xl border border-[#e6d9a8] bg-[#fbf6e4] px-4 py-3 text-center text-sm text-[#7a6418]">
                Your taxi is <strong>not active yet</strong>. It will become <strong>Active</strong> and appear to travelers once an
                EVOLANKA admin approves it.
              </div>

              <ReviewTimeline taxi={taxi} />

              {documents.length > 0 ? (
                <div className="mt-7">
                  <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.18em] text-[#6c7387]">Documents attached ({documents.length})</p>
                  <ul className="grid gap-2 sm:grid-cols-2">
                    {documents.map(([key, doc]) => (
                      <li key={key} className="flex items-center gap-3 rounded-xl border border-[#dce3f1] bg-[#f9f9ff] p-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#f0f4ff]">📄</span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-bold text-[#001a43]">{TAXI_DOCUMENTS[key]}</p>
                          <p className="truncate text-[11px] text-[#6c7387]">
                            {doc.name} · {formatSize(doc.size)}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <div className="mt-7 grid gap-3 sm:grid-cols-2">
                <Link
                  href={LISTINGS_HREF}
                  className="btn-primary flex items-center justify-center gap-2 rounded-xl px-6 py-4 text-sm font-bold shadow-lg shadow-[#001a43]/15 transition hover:-translate-y-0.5"
                >
                  Go to my taxi listings <span>→</span>
                </Link>
                <Link
                  href={REGISTER_TAXI_HREF}
                  className="flex items-center justify-center gap-2 rounded-xl border border-[#dce3f1] px-6 py-4 text-sm font-bold text-[#001a43] transition hover:border-[#001a43]"
                >
                  + Add another taxi
                </Link>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-[#e3e8f4] pt-4 text-xs">
                <span className="font-semibold uppercase tracking-[0.1em] text-[#6c7387]">
                  Application Ref: <span className="font-mono text-[#001a43]">{taxi.reference || '—'}</span>
                </span>
                <button type="button" onClick={downloadSummary} className="font-semibold text-[#4e5568] transition-colors hover:text-[#001a43]">
                  Download Summary
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      <footer className="relative z-10 border-t border-[#e3e8f4] bg-white/80">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-3 px-5 py-4 text-xs text-[#6c7387] md:flex-row md:items-center md:justify-between">
          <div>EVOLANKA OS · Tourism &amp; Hospitality Provider Infrastructure</div>
          <div className="flex flex-wrap gap-4">
            <span>Privacy Policy</span>
            <span>Partner Terms</span>
          </div>
        </div>
      </footer>
    </main>
  );
}
