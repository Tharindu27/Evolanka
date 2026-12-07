export type PostKind = 'Photos' | 'Videos' | 'Travel Logs';
export type PostTab = 'All Posts' | PostKind;

export type PostVisibility = 'Public' | 'Members Only' | 'Private / Draft';
export type PostServiceType = 'Hotel' | 'Rental Vehicle' | 'Tour Guide';

export type PostService = {
  type: PostServiceType;
  name: string;
};

export type PostItem = {
  id: string;
  kind: PostKind;
  postedAgo: string;
  location: string;
  caption: string;
  image: string;
  gallery?: string[];
  video?: string;
  tags?: string[];
  service?: PostService;
  visibility?: PostVisibility;
  // Server-backed posts carry their media with stable ids so edits can keep or drop individual files.
  media?: PostDraftMedia[];
  likes: number;
  comments: number;
  liked?: boolean;
  saved?: boolean;
  status?: 'ACTIVE' | 'HIDDEN' | 'REMOVED';
  moderationReason?: string;
  // Photos and videos already stored on the server, used when editing.
  media?: { id: number; type: 'image' | 'video'; url: string }[];
};

export type PostDraftMedia = {
  id: string;
  type: 'image' | 'video';
  url: string;
  name: string;
  // Set for new uploads; existing media instead carries the id it has on the server.
  file?: File;
  serverId?: number;
};

export type PostDraft = {
  caption: string;
  location: string;
  tags: string[];
  serviceType: PostServiceType;
  serviceName: string;
  visibility: PostVisibility;
  media: PostDraftMedia[];
};

export type PostStat = {
  label: string;
  value: string;
  highlight?: boolean;
};

export type PostProfile = {
  coverImage: string;
  memberSince: string;
  followers: string;
  following: string;
  bio: string;
  stats: PostStat[];
};

export const postTabs: PostTab[] = ['All Posts', 'Photos', 'Videos', 'Travel Logs'];

export type PostPersonalDetails = {
  dob: string; // YYYY-MM-DD
  email: string;
  contact: string;
  gender: string;
  country: string;
  nativeLanguage: string;
};

export const genderOptions = ['Male', 'Female', 'Other', 'Prefer not to say'];

export const postCategoryTags = [
  'TravelAdvice',
  'HotelReview',
  'Hiking',
  'VehicleRental',
  'Wildlife',
  'Beach',
  'Culture',
  'FoodTrail',
  'Photography',
];

export const postLocationSuggestions = ['Ella, Sri Lanka', 'Mirissa Beach', 'Sigiriya', 'Galle Fort', 'Kandy', 'Nuwara Eliya', 'Yala National Park'];

export const postServiceOptions: Record<PostServiceType, string[]> = {
  Hotel: ['Heritance Kandalama', 'Cinnamon Grand Colombo', 'Jetwing Lighthouse'],
  'Rental Vehicle': ['Toyota Aqua - Colombo', 'Suzuki Wagon R - Kandy', 'Toyota Hiace Van - Galle'],
  'Tour Guide': ['Nuwan Perera', 'Kasun Silva', 'Dilani Fernando'],
};

// 'Members Only' is no longer offered for new posts; older posts that use it keep it (see add-post-modal).
export const postVisibilityOptions: { value: PostVisibility; description: string }[] = [
  { value: 'Public', description: 'Visible to everyone' },
  { value: 'Private / Draft', description: 'Only visible to you' },
];

export const emptyPostDraft: PostDraft = {
  caption: '',
  location: '',
  tags: [],
  serviceType: 'Hotel',
  serviceName: '',
  visibility: 'Public',
  media: [],
};

export const postProfile: PostProfile = {
  coverImage: '/images/landing-page/mirissabeach.png',
  memberSince: 'Oct 2024',
  followers: '1.8k',
  following: '340',
  bio: 'Passionate wildlife photographer and island explorer exploring hidden gems across Sri Lanka. 🇱🇰\n18/25 Districts visited.',
  stats: [
    { label: 'Photos', value: '142' },
    { label: 'Videos', value: '28' },
    { label: 'Expeditions', value: '12', highlight: true },
  ],
};
