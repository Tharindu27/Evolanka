import { notFound } from "next/navigation";
import Navbar from "@/components/common/navbar";
import Footer from "@/components/common/footer";
import HotelDetailContent from "@/components/hotels/hotel-detail-content";
import { mockHotelDetails, type HotelDetail, type RoomOption } from "@/lib/hotel-detail-logic";
import type { MealKey } from "@/lib/hotel-rooms-logic";

interface Props {
  params: Promise<{ hotelId: string }>;
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
const FALLBACK_IMG =
  "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1200&q=80";

const refundPolicyText: Record<string, string> = {
  "refund-1-day": "Free cancellation up to 24 hours before check-in.",
  "refund-2-days": "Free cancellation up to 48 hours before check-in.",
  "refund-3-days": "Free cancellation up to 72 hours before check-in.",
  "non-refundable": "Non-refundable booking.",
};

function mapRoom(r: {
  roomId: number;
  roomType: string;
  name: string;
  beds?: { type: string; count: number }[];
  sizeSqm?: number | null;
  maxGuests?: number;
  amenities?: string[];
  rates?: { adults?: number; prices?: Record<string, string | number> }[];
  photos?: { url?: string }[];
}, fallbackImage: string): RoomOption {
  const firstPrices = r.rates?.[0]?.prices ?? {};
  const ro = Number(firstPrices.roomOnly) || 35000;
  const mealPrices: Record<MealKey, number> = {
    roomOnly: ro,
    bedBreakfast: Number(firstPrices.bedBreakfast) || Math.round(ro * 1.12),
    halfBoard: Number(firstPrices.halfBoard) || Math.round(ro * 1.25),
    breakfastLunch: Number(firstPrices.breakfastLunch) || Math.round(ro * 1.2),
    fullBoard: Number(firstPrices.fullBoard) || Math.round(ro * 1.38),
  };
  const beds = Array.isArray(r.beds) && r.beds.length
    ? r.beds.map((b) => `${b.count}× ${b.type}`).join(" + ")
    : "1× King bed";

  return {
    id: String(r.roomId),
    roomType: r.roomType,
    name: r.name,
    bedSummary: beds,
    size: String(r.sizeSqm ?? 38),
    maxGuests: r.maxGuests ?? 2,
    basePriceLKR: ro,
    mealPrices,
    amenities: r.amenities?.length ? r.amenities : ["Free Wi-Fi", "Air Conditioning"],
    image: r.photos?.[0]?.url || fallbackImage,
  };
}

async function loadHotel(hotelId: string): Promise<HotelDetail | null> {
  if (mockHotelDetails[hotelId]) return mockHotelDetails[hotelId];

  const numericId = Number(hotelId);
  if (!Number.isInteger(numericId) || numericId <= 0) return null;

  try {
    const res = await fetch(`${API_BASE}/public/hotels/${numericId}`, { cache: "no-store" });
    if (!res.ok) return null;
    const data = await res.json();
    const images: string[] = Array.isArray(data.photos) && data.photos.length
      ? data.photos.map((p: { url: string }) => p.url)
      : [FALLBACK_IMG];
    const hero = images[0] ?? FALLBACK_IMG;
    const flatAmenities = Object.values((data.availableAmenities ?? {}) as Record<string, string[]>)
      .flat()
      .filter((x): x is string => typeof x === "string");

    const rooms: RoomOption[] = Array.isArray(data.rooms) && data.rooms.length
      ? data.rooms.map((r: Parameters<typeof mapRoom>[0]) => mapRoom(r, hero))
      : [
          {
            id: "0",
            roomType: "Standard Room",
            name: "Standard Stay",
            bedSummary: "1× King bed",
            size: "35",
            maxGuests: 2,
            basePriceLKR: 35000,
            mealPrices: {
              roomOnly: 35000,
              bedBreakfast: 40000,
              halfBoard: 48000,
              breakfastLunch: 45000,
              fullBoard: 55000,
            },
            amenities: ["Free Wi-Fi", "Air Conditioning"],
            image: hero,
          },
        ];

    return {
      id: String(data.hotelId),
      name: data.name,
      type: data.propertyType || "Verified Stay",
      badge: data.starRating >= 5 ? "PREMIUM" : "VERIFIED",
      starRating: data.starRating || 4,
      location: data.location || `${data.city}, ${data.district}`,
      district: data.district || "",
      rating: data.rating > 0 ? data.rating : 4.8,
      reviewCount: data.reviewCount ?? 0,
      description:
        data.description ||
        `Experience authentic Sri Lankan hospitality at ${data.name} in ${data.city}, ${data.district}.`,
      highlights:
        Array.isArray(data.highlights) && data.highlights.length
          ? data.highlights
          : [
              `Located in ${data.city}, ${data.district}`,
              "Verified EVOLANKA hospitality partner",
              "Flexible meal plans and direct reservation support",
            ],
      checkIn: data.checkInTime || "14:00",
      checkOut: data.checkOutTime || "12:00",
      images,
      amenities: flatAmenities.length ? flatAmenities : ["Free Wi-Fi", "Air Conditioning"],
      rooms,
      refundPolicy:
        refundPolicyText[data.refundPolicyId] ?? "Free cancellation up to 48 hours before check-in.",
      phone: data.phone || undefined,
      email: data.email || undefined,
      signatureFacilities: Array.isArray(data.facilities)
        ? data.facilities
            .filter((f: { status: string }) => f.status === "ACTIVE")
            .map((f: { name: string; description?: string; category: string }) => ({
              title: f.name,
              icon:
                f.category === "Pool"
                  ? "pool"
                  : f.category === "Spa"
                    ? "spa"
                    : f.category === "Dining"
                      ? "restaurant"
                      : "star",
              description: f.description || `${f.category} facility available on-site.`,
            }))
        : undefined,
    };
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: Props) {
  const { hotelId } = await params;
  const hotel = await loadHotel(hotelId);
  if (!hotel) return { title: "Hotel Not Found | EVOLANKA" };
  return {
    title: `${hotel.name} | Hotels | EVOLANKA`,
    description: hotel.description.slice(0, 160),
  };
}

export default async function HotelDetailPage({ params }: Props) {
  const { hotelId } = await params;
  const hotel = await loadHotel(hotelId);

  if (!hotel) {
    notFound();
  }

  return (
    <div className="min-h-screen bg-[#f8fbff] text-[#001a43] flex flex-col justify-between">
      <Navbar />
      <main className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 md:px-12 pt-28 pb-20 flex-1">
        <HotelDetailContent hotel={hotel} />
      </main>
      <Footer />
    </div>
  );
}
