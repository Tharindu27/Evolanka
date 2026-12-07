import type { Metadata } from "next";
import ListingsManager from "@/components/admin-dashboard/listings/ListingsManager";
import PageHeader from "@/components/admin-dashboard/shared/PageHeader";

export const metadata: Metadata = { title: "Listings & Packages | EVOLANKA Admin" };

export default function AdminListingsPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Marketplace"
        title="Listings & Packages"
        description="Review new provider listings, check their documents, and approve them so travelers can book."
      />
      <ListingsManager />
    </div>
  );
}
