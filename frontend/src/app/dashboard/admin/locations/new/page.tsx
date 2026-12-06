import type { Metadata } from "next";
import Link from "next/link";
import AddLocationForm from "@/components/admin-dashboard/locations/AddLocationForm";
import PageHeader from "@/components/admin-dashboard/shared/PageHeader";

export const metadata: Metadata = { title: "Add Location | EVOLANKA Admin" };

export default function AddLocationPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Destinations"
        title="Add Location"
        description="Create a detailed destination profile. Locations added by admins go live straight away."
        actions={
          <Link href="/dashboard/admin/locations" className="inline-flex items-center gap-1.5 rounded-lg bg-surface-container-high px-3.5 py-2 text-xs font-bold text-on-surface transition hover:bg-surface-container-highest">
            <span className="material-symbols-outlined text-base" aria-hidden="true">arrow_back</span>
            Back to locations
          </Link>
        }
      />
      <AddLocationForm />
    </div>
  );
}
