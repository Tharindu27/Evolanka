"use client";

import { useState } from "react";
import ActionButton from "../shared/ActionButton";
import Modal from "../shared/Modal";
import { setUserAccountStatus, type AccountKind, type AccountStatusCode, type UserAccount } from "@/lib/admin-api";
import { getErrorMessage } from "@/lib/api";

const REASON_LIMIT = 500;

const reasonPresets: Record<Exclude<AccountStatusCode, "ACTIVE">, string[]> = {
  RESTRICTED: ["Spam or repeated low-quality submissions", "Misleading location information", "Inappropriate posts or comments"],
  BANNED: ["Fraud or scam activity", "Harassment of other users", "Fake account or impersonation", "Repeated violations after restriction"],
};

function describe(status: AccountStatusCode, current: AccountStatusCode, singular: string) {
  if (status === "BANNED") {
    return {
      title: `Ban this ${singular}?`,
      action: "Ban account",
      variant: "danger" as const,
      effects: ["They are signed out everywhere straight away.", "They cannot sign in until an admin unbans them.", "They see the reason when they try to sign in."],
    };
  }
  if (status === "RESTRICTED") {
    return {
      title: `Restrict this ${singular}?`,
      action: "Restrict account",
      variant: "primary" as const,
      effects: ["They can still sign in and browse.", "They cannot submit or edit locations, or post, comment or share stories.", "They see the reason when they try."],
    };
  }
  return {
    title: current === "BANNED" ? `Unban this ${singular}?` : `Lift the restriction?`,
    action: current === "BANNED" ? "Unban account" : "Unrestrict account",
    variant: "gold" as const,
    effects: ["Full access is restored immediately.", "The saved reason is cleared."],
  };
}

export default function AccountStatusModal({
  kind,
  account,
  status,
  onClose,
  onDone,
}: {
  kind: AccountKind;
  account: UserAccount;
  status: AccountStatusCode;
  onClose: () => void;
  onDone: (account: UserAccount, message: string) => void;
}) {
  const singular = kind === "tourists" ? "tourist" : "provider";
  const info = describe(status, account.status, singular);
  const needsReason = status !== "ACTIVE";
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    const trimmed = reason.trim();
    if (needsReason && trimmed.length < 5) {
      setError("Write a reason of at least 5 characters. The user will see it.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const result = await setUserAccountStatus(kind, account.id, status, needsReason ? trimmed : undefined);
      const verb = status === "BANNED" ? "banned" : status === "RESTRICTED" ? "restricted" : "reactivated";
      onDone(result.account, `${account.name} has been ${verb}.`);
    } catch (err) {
      setError(getErrorMessage(err));
      setSaving(false);
    }
  };

  return (
    <Modal
      title={info.title}
      subtitle={`${account.name} · ${account.email}`}
      onClose={saving ? () => undefined : onClose}
      footer={
        <>
          <ActionButton variant="muted" onClick={onClose} disabled={saving}>Cancel</ActionButton>
          <ActionButton variant={info.variant} onClick={() => void submit()} disabled={saving}>
            {saving ? "Saving…" : info.action}
          </ActionButton>
        </>
      }
    >
      <div className="space-y-5">
        <ul className="space-y-2 rounded-xl border border-outline-variant bg-surface-container p-4">
          {info.effects.map((effect) => (
            <li key={effect} className="flex items-start gap-2 text-xs text-on-surface">
              <span className="material-symbols-outlined mt-px text-base text-on-surface-variant" aria-hidden="true">arrow_right</span>
              {effect}
            </li>
          ))}
        </ul>

        {needsReason ? (
          <div className="space-y-2">
            <label htmlFor="account-status-reason" className="block text-xs font-bold text-on-surface">
              Reason <span className="font-medium text-on-surface-variant">(required, shown to the user)</span>
            </label>
            <div className="flex flex-wrap gap-2">
              {reasonPresets[status as Exclude<AccountStatusCode, "ACTIVE">].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setReason(preset)}
                  className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                    reason === preset ? "border-primary bg-primary/10 text-primary" : "border-outline-variant text-on-surface-variant hover:text-on-surface"
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
            <textarea
              id="account-status-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              maxLength={REASON_LIMIT}
              rows={3}
              placeholder="Explain why, in a sentence the user will understand."
              className="w-full resize-y rounded-xl border border-outline-variant bg-surface px-3.5 py-2.5 text-sm text-on-surface outline-none placeholder:text-on-surface-variant/60 focus:border-[#315b96]"
            />
            <p className="text-right text-[11px] text-on-surface-variant">
              {reason.trim().length}/{REASON_LIMIT}
            </p>
          </div>
        ) : account.statusReason ? (
          <p className="rounded-xl border border-outline-variant px-4 py-3 text-xs text-on-surface-variant">
            Current reason: <span className="font-semibold text-on-surface">{account.statusReason}</span>
          </p>
        ) : null}

        {error ? (
          <p role="alert" className="rounded-xl border border-rose-500/25 bg-rose-500/10 px-4 py-3 text-xs font-semibold text-rose-500">
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}
