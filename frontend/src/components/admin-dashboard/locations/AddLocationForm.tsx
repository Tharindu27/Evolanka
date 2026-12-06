"use client";

import { useRouter } from "next/navigation";
import ContributionForm from "@/components/customer/contribution/contribution-form";
import { useAdminData } from "../AdminDataProvider";

const LOCATIONS_HREF = "/dashboard/admin/locations";

// The same form tourists and providers use, in admin mode: no drafts, and the location goes live on publish.
export default function AddLocationForm() {
  const { addLocation } = useAdminData();
  const router = useRouter();

  return (
    <ContributionForm
      contributionsHref={LOCATIONS_HREF}
      onAdminPublish={async (input, cover, gallery) => {
        // The admin API treats the first photo as the cover.
        await addLocation(input, [...(cover ? [cover] : []), ...gallery]);
        router.push(LOCATIONS_HREF);
      }}
    />
  );
}
