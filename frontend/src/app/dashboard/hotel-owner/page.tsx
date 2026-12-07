import { redirect } from "next/navigation";
import { providerHotelListings } from "@/data/provider-listings-data/hotel-listings";

export default function HotelOwnerRootPage() {
  redirect(`/dashboard/hotel-owner/${providerHotelListings[0].id}/overview`);
}
