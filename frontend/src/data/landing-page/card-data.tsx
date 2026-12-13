export type DiscoveryCard = {
  id: string;
  title: string;
  district: string;
  description: string;
  image: string;
  // Overrides the place page link for cards that point to a wider search instead of one place.
  href?: string;
};

export const discoveryCards: DiscoveryCard[] = [
  {
    id: 'sigiriya-lion-rock',
    title: 'Sigiriya Lion Rock',
    district: 'Matale',
    description: 'Ancient rock fortress and palace ruins surrounded by gardens and reservoirs.',
    image: '/images/landing-page/sigiriya.png',
  },
  {
    id: 'mirissa-beach',
    title: 'Mirissa Beach',
    district: 'Matara',
    description: 'Pristine beaches, whale watching, and vibrant sunset views on the southern coast.',
    image: '/images/landing-page/mirissabeach.png',
  },
  {
    id: 'galle-fort',
    title: 'Galle Fort',
    district: 'Galle',
    description: 'UNESCO World Heritage site featuring colonial architecture and ocean views.',
    image: '/images/landing-page/gallefort.png',
  },
  {
    id: 'temple-of-the-tooth',
    title: 'Temple of the Tooth',
    district: 'Kandy',
    description: 'The sacred relic temple beside Kandy Lake, alive with drummers and evening pooja.',
    image: '/images/Location/Main-Location/category/religious.png',
    href: '/locations',
  },
  {
    id: 'yala-national-park',
    title: 'Yala National Park',
    district: 'Hambantota',
    description: 'Leopards, elephants and sloth bears on dawn safaris through dry-zone jungle.',
    image: '/images/Location/Main-Location/category/wild.png',
    href: '/locations',
  },
  {
    id: 'ella',
    title: 'Ella',
    district: 'Badulla',
    description: "Misty tea hills, Little Adam's Peak and the famous Nine Arch Bridge train ride.",
    image: '/images/Location/Main-Location/category/hill.png',
    href: '/locations',
  },
];
