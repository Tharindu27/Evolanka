import type { Metadata } from "next";
import SocialMediaManager from "@/components/admin-dashboard/social/SocialMediaManager";
import PageHeader from "@/components/admin-dashboard/shared/PageHeader";

export const metadata: Metadata = { title: "Social Media | EVOLANKA Admin" };

export default function AdminSocialMediaPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Trust & safety"
        title="Social Feed Moderation"
        description="Review reported posts, read comments, hide or delete content and warn or suspend users."
      />
      <SocialMediaManager />
    </div>
  );
}
