"use client";

import { useState } from "react";
import ActionButton from "../shared/ActionButton";
import Modal from "../shared/Modal";
import { inputClass } from "../shared/utils";
import { moderationReasons } from "./social-utils";

interface ModerationReasonDialogProps {
  title: string;
  subtitle: string;
  confirmLabel: string;
  danger?: boolean;
  withDuration?: boolean;
  onConfirm: (reason: string, note: string, days: number) => void;
  onClose: () => void;
}

export default function ModerationReasonDialog({
  title,
  subtitle,
  confirmLabel,
  danger = false,
  withDuration = false,
  onConfirm,
  onClose,
}: ModerationReasonDialogProps) {
  const [reason, setReason] = useState(moderationReasons[0]);
  const [note, setNote] = useState("");
  const [days, setDays] = useState(7);

  return (
    <Modal
      title={title}
      subtitle={subtitle}
      onClose={onClose}
      footer={
        <>
          <ActionButton variant="muted" onClick={onClose}>Cancel</ActionButton>
          <ActionButton variant={danger ? "danger" : "primary"} onClick={() => onConfirm(reason, note, days)}>{confirmLabel}</ActionButton>
        </>
      }
    >
      <div className="space-y-4">
        <label className="block space-y-1.5">
          <span className="text-xs font-bold text-on-surface">Reason</span>
          <select value={reason} onChange={(event) => setReason(event.target.value)} className={inputClass}>
            {moderationReasons.map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>
        </label>
        {withDuration ? (
          <label className="block space-y-1.5">
            <span className="text-xs font-bold text-on-surface">Suspension length</span>
            <select value={days} onChange={(event) => setDays(Number(event.target.value))} className={inputClass}>
              {[1, 3, 7, 14, 30].map((value) => (
                <option key={value} value={value}>{value} {value === 1 ? "day" : "days"}</option>
              ))}
            </select>
          </label>
        ) : null}
        <label className="block space-y-1.5">
          <span className="text-xs font-bold text-on-surface">Message to the author (optional)</span>
          <textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            rows={3}
            placeholder="Add details the author should see"
            className={inputClass}
          />
        </label>
        <p className="text-[11px] text-on-surface-variant">The author is notified with this reason.</p>
      </div>
    </Modal>
  );
}
