export type FeedRole = 'tourist' | 'provider';

export type FeedAuthor = {
  id: string;
  name: string;
  role: FeedRole;
  avatar?: string;
  country?: string;
};

export type FeedPostStatus = 'ACTIVE' | 'HIDDEN' | 'REMOVED';

export type FeedPost = {
  id: string;
  authorId: string;
  author: FeedAuthor;
  createdAt: string;
  postedAgo: string;
  isNew?: boolean;
  location: string;
  caption: string;
  images: string[];
  video?: string;
  tags: string[];
  featuredService?: string;
  likes: number;
  comments: number;
  liked: boolean;
  saved: boolean;
  pinned: boolean;
};

export type StoryFrame = {
  id: number;
  image: string;
  caption: string;
  postedAgo: string;
  createdAt: string;
};

export type FeedStory = {
  id: string;
  authorId: string;
  author: FeedAuthor;
  frames: StoryFrame[];
};

export const reportReasons = ['Spam', 'Fake review', 'Inappropriate content', 'Misleading offer', 'Harassment'] as const;

export type ReportReason = (typeof reportReasons)[number];
