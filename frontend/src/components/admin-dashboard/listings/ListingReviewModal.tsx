"use client";

import { useEffect, useState } from "react";
import ActionButton from "../shared/ActionButton";
import Modal from "../shared/Modal";
import StatusBadge from "../shared/StatusBadge";
import { formatDate } from "../shared/utils";
import {
  decideAdminListing,
  fetchAdminListing,
  fetchAdminListingDocument,
  listingReviewStatusLabels,
  type AdminListing,
  type AdminListingDetail,
  type ListingAction,
} from "@/lib/admin-api";
import { getErrorMessage } from "@/lib/api";

const REASON_LIMIT = 500;

export const categoryLabels = { TOUR_GUIDE: "Tour Guide", RENTAL: "Rental" } as const;

const reasonPresets: Record<"reject" | "suspend", string[]> = {
  reject: [
    "Documents are unclear or unreadable",
    "Licence or registration could not be verified",
    "Details do not match the uploaded documents",
    "Required documents are missing",
  ],
  suspend: ["Repeated traveler complaints", "Licence or registration has expired", "Misleading listing information"],
};

const decisionCopy: Record<ListingAction, { button: string; variant: "gold" | "danger" | "primary"; done: string }> = {
  approve: { button: "Approve", variant: "gold", done: "approved and is now active" },
  reinstate: { button: "Reinstate", variant: "gold", done: "reinstated and is active again" },
  reject: { button: "Reject", variant: "danger", done: "rejected" },
  suspend: { button: "Suspend", variant: "danger", done: "suspended" },
};

// What the admin may do next, by the listing's current status.
const actionsFor: Record<AdminListing["status"], ListingAction[]> = {
  PENDING: ["reject", "approve"],
  REJECTED: ["approve"],
  ACTIVE: ["suspend"],
  SUSPENDED: ["reinstate"],
};

const formatSize = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

// Shows everything a provider submitted for one listing, opens its documents, and records the admin's decision.
export default function ListingReviewModal({
  listing,
  onClose,
  onDecided,
}: {
  listing: AdminListing;
  onClose: () => void;
  onDecided: (listing: AdminListingDetail, message: string) => void;
}) {
  const [detail, setDetail] = useState<AdminListingDetail | null>(null);
  const [loadError, setLoadError] = useState("");
  const [pendingAction, setPendingAction] = useState<"reject" | "suspend" | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [openingDocument, setOpeningDocument] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchAdminListing(listing.category, listing.id)
      .then((item) => active && setDetail(item))
      .catch((loadFailure) => active && setLoadError(getErrorMessage(loadFailure)));
    return () => {
      active = false;
    };
  }, [listing.category, listing.id]);

  const current = detail ?? listing;

  const openDocument = async (type: string) => {
    // Opened before the request so the browser does not treat it as an unrequested pop-up.
    const tab = window.open("", "_blank");
    setOpeningDocument(type);
    setError("");
    try {
      const blob = await fetchAdminListingDocument(listing.category, listing.id, type);
      const url = URL.createObjectURL(blob);
      if (tab) tab.location.href = url;
      else window.location.assign(url);
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (openFailure) {
      tab?.close();
      setError(`Could not open the document: ${getErrorMessage(openFailure)}`);
    } finally {
      setOpeningDocument(null);
    }
  };

  const decide = async (action: ListingAction) => {
    const needsReason = action === "reject" || action === "suspend";
    if (needsReason && !reason.trim()) {
      setError("Give a reason; it is emailed to the provider.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const result = await decideAdminListing(listing.category, listing.id, action, needsReason ? reason.trim() : undefined);
      const mailNote = result.emailSent ? " The provider was emailed." : " The email to the provider could not be sent.";
      onDecided(result.listing, `${result.listing.title} was ${decisionCopy[action].done}.${mailNote}`);
    } catch (saveFailure) {
      setError(getErrorMessage(saveFailure));
      setSaving(false);
    }
  };

  const footer = pendingAction ? (
    <>
      <ActionButton
        variant="muted"
        disabled={saving}
        onClick={() => {
          setPendingAction(null);
          setReason("");
          setError("");
        }}
      >
        Back
      </ActionButton>
      <ActionButton variant="danger" disabled={saving} onClick={() => decide(pendingAction)}>
        {saving ? "Saving…" : `Confirm ${pendingAction === "reject" ? "rejection" : "suspension"}`}
      </ActionButton>
    </>
  ) : (
    <>
      <ActionButton variant="muted" onClick={onClose}>
        Close
      </ActionButton>
      {actionsFor[current.status].map((action) => (
        <ActionButton
          key={action}
          variant={decisionCopy[action].variant}
          disabled={saving || !detail}
          onClick={() => (action === "reject" || action === "suspend" ? setPendingAction(action) : decide(action))}
        >
          {saving ? "Saving…" : decisionCopy[action].button}
        </ActionButton>
      ))}
    </>
  );

  return (
    <Modal
      wide
      title={current.title}
      subtitle={`${categoryLabels[current.category]} · ${current.reference} · submitted ${formatDate(current.submittedAt)}`}
      onClose={onClose}
      footer={footer}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-outline-variant bg-surface-container px-4 py-3 text-xs">
          <StatusBadge status={listingReviewStatusLabels[current.status]} />
          <span className="text-on-surface-variant">
            Provider account: <strong className="text-on-surface">{current.provider.name}</strong> · {current.provider.email}
          </span>
          {current.reviewedAt ? <span className="text-on-surface-variant">Last reviewed {formatDate(current.reviewedAt)}</span> : null}
        </div>

        {current.reason && current.status !== "ACTIVE" ? (
          <p className="rounded-2xl border border-rose-500/25 bg-rose-500/10 px-4 py-3 text-xs text-rose-500">
            <strong>{current.status === "SUSPENDED" ? "Suspension reason" : "Rejection reason"}:</strong> {current.reason}
          </p>
        ) : null}

        {pendingAction ? (
          <section className="space-y-3">
            <h3 className="text-sm font-black text-on-surface">
              {pendingAction === "reject" ? "Why is this application being rejected?" : "Why is this listing being suspended?"}
            </h3>
            <p className="text-xs text-on-surface-variant">
              {pendingAction === "reject"
                ? "The provider is emailed this reason and can correct their details and submit again."
                : "The listing is hidden from travelers straight away, and the provider is emailed this reason."}
            </p>
            <div className="flex flex-wrap gap-2">
              {reasonPresets[pendingAction].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setReason(preset)}
                  className={`rounded-full border px-3 py-1.5 text-[11px] font-semibold transition ${
                    reason === preset ? "border-primary bg-primary-container text-white" : "border-outline-variant text-on-surface hover:border-primary"
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
            <textarea
              value={reason}
              onChange={(event) => setReason(event.target.value.slice(0, REASON_LIMIT))}
              rows={3}
              placeholder="Write the reason the provider will see"
              className="w-full rounded-xl border border-outline-variant bg-surface-container px-3 py-2 text-sm text-on-surface outline-none placeholder:text-on-surface-variant focus:border-primary"
            />
            <p className="text-right text-[11px] text-on-surface-variant">
              {reason.length}/{REASON_LIMIT}
            </p>
          </section>
        ) : loadError ? (
          <p className="rounded-2xl border border-rose-500/25 bg-rose-500/10 px-4 py-3 text-sm text-rose-500">Could not load the details: {loadError}</p>
        ) : !detail ? (
          <p className="py-8 text-center text-sm text-on-surface-variant">Loading the application…</p>
        ) : (
          <>
            <section>
              <h3 className="mb-3 text-sm font-black text-on-surface">Documents ({detail.documents.length})</h3>
              {detail.documents.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-outline-variant px-4 py-4 text-xs text-on-surface-variant">
                  No documents were uploaded with this application.
                </p>
              ) : (
                <ul className="grid gap-2 sm:grid-cols-2">
                  {detail.documents.map((document) => (
                    <li key={document.type} className="flex items-center gap-3 rounded-2xl border border-outline-variant bg-surface-container px-3 py-2.5">
                      <span className="material-symbols-outlined text-[22px] text-primary" aria-hidden="true">
                        {document.mimeType === "application/pdf" ? "picture_as_pdf" : "image"}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-on-surface">{document.label}</p>
                        <p className="truncate text-[11px] text-on-surface-variant">
                          {document.name} · {formatSize(document.size)}
                        </p>
                      </div>
                      <ActionButton variant="muted" disabled={openingDocument !== null} onClick={() => openDocument(document.type)}>
                        {openingDocument === document.type ? "Opening…" : "View"}
                      </ActionButton>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {detail.sections.map((section) =>
              section.fields.length === 0 ? null : (
                <section key={section.title}>
                  <h3 className="mb-3 text-sm font-black text-on-surface">{section.title}</h3>
                  <dl className="grid gap-x-6 gap-y-3 rounded-2xl border border-outline-variant px-4 py-4 sm:grid-cols-2">
                    {section.fields.map((field) => (
                      <div key={field.label} className="min-w-0">
                        <dt className="text-[10px] font-bold uppercase tracking-[0.14em] text-on-surface-variant">{field.label}</dt>
                        <dd className="mt-0.5 break-words text-sm text-on-surface">{field.value}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              ),
            )}
          </>
        )}

        {error ? <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-500">{error}</p> : null}
      </div>
    </Modal>
  );
}
