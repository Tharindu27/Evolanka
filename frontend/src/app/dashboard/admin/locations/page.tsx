import type { Metadata } from "next";
import Link from "next/link";
import LocationRequests from "@/components/admin-dashboard/locations/LocationRequests";
import PageHeader from "@/components/admin-dashboard/shared/PageHeader";

export const metadata: Metadata = { title: "Locations | EVOLANKA Admin" };

export default function AdminLocationsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Destinations"
        title="Locations"
        description="Review submissions from tourists and service providers, or add a new destination yourself."
        actions={
          <Link href="/dashboard/admin/locations/new" className="inline-flex items-center gap-1.5 rounded-lg bg-primary-container px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#002d6b]">
            <span className="material-symbols-outlined text-base" aria-hidden="true">add_location_alt</span>
            Add location
          </Link>
        }
      />
      <LocationRequests />
    </div>
  );
}
