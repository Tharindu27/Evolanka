"use client";

import { useAdminSession } from "../AdminSessionProvider";
import PageHeader from "../shared/PageHeader";

// Greets the signed-in admin by their first name.
export default function WelcomeHeader() {
  const { admin } = useAdminSession();
  const firstName = admin.name.trim().split(/\s+/)[0] || admin.name;

  return (
    <PageHeader
      eyebrow="Platform overview"
      title={`Welcome back, ${firstName}`}
      description="A snapshot of tourists, providers, bookings and revenue across EVOLANKA."
    />
  );
}
