import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ProviderListingsView from "@/components/admin-dashboard/providers/ProviderListingsView";

export const metadata: Metadata = { title: "Provider Listings | EVOLANKA Admin" };

export default async function AdminProviderListingsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const providerId = Number(id);
  if (!Number.isInteger(providerId) || providerId <= 0) notFound();
  return <ProviderListingsView providerId={providerId} />;
}
