import { api, getToken, type AuthRole } from './api';
import { adminApi } from './admin-api';
import type { FeedAuthor, FeedPost, FeedStory, FeedPostStatus } from '@/data/social-feed-data';
import type { PostItem, PostServiceType, PostVisibility } from '@/data/customer-post-data';

export type ApiVisibility = 'PUBLIC' | 'MEMBERS' | 'PRIVATE';
export type ApiMediaType = 'IMAGE' | 'VIDEO';

export type ApiPostAuthor = {
  id: string;
  accountId: number;
  role: AuthRole;
  name: string;
  avatar: string | null;
  country: string | null;
};

export type ApiPost = {
  id: number;
  author: ApiPostAuthor;
  caption: string;
  location: string;
  tags: string[];
  serviceType: string | null;
  serviceName: string | null;
  visibility: ApiVisibility;
  status: FeedPostStatus;
  moderationReason: string | null;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
  media: { id: number; type: ApiMediaType; url: string }[];
  likes: number;
  comments: number;
  liked: boolean;
  saved: boolean;
};

export type ApiComment = {
  id: number;
  authorId: string;
  authorName: string;
  text: string;
  createdAt: string;
  mine: boolean;
};

export type ApiNotice = {
  id: number;
  kind: 'HIDDEN' | 'DELETED' | 'WARNING' | 'SUSPENDED';
  message: string;
  postId: number | null;
  createdAt: string;
};

type ApiStory = {
  id: string;
  author: Omit<ApiPostAuthor, 'accountId'>;
  frames: { id: number; image: string; caption: string; createdAt: string }[];
};

export const MAX_POST_MEDIA = 10;
export const MAX_MEDIA_BYTES = 50 * 1024 * 1024;

// ---------- display helpers ----------

export const timeAgo = (iso: string) => {
  const seconds = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (seconds < 60) return 'Just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? 'hr' : 'hrs'} ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} ${days === 1 ? 'day' : 'days'} ago`;
  const weeks = Math.floor(days / 7);
  if (days < 30) return `${weeks} ${weeks === 1 ? 'week' : 'weeks'} ago`;
  const months = Math.floor(days / 30);
  if (days < 365) return `${months} ${months === 1 ? 'month' : 'months'} ago`;
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
};

const visibilityLabel: Record<ApiVisibility, PostVisibility> = {
  PUBLIC: 'Public',
  MEMBERS: 'Members Only',
  PRIVATE: 'Private / Draft',
};

const visibilityCode: Record<PostVisibility, ApiVisibility> = {
  Public: 'PUBLIC',
  'Members Only': 'MEMBERS',
  'Private / Draft': 'PRIVATE',
};

const NEW_POST_MS = 24 * 60 * 60 * 1000;

export const toFeedAuthor = (author: Omit<ApiPostAuthor, 'accountId'>): FeedAuthor => ({
  id: author.id,
  name: author.name,
  role: author.role,
  avatar: author.avatar ?? undefined,
  country: author.country ?? undefined,
});

export const toFeedPost = (post: ApiPost): FeedPost => ({
  id: String(post.id),
  authorId: post.author.id,
  author: toFeedAuthor(post.author),
  createdAt: post.createdAt,
  postedAgo: timeAgo(post.createdAt),
  isNew: Date.now() - new Date(post.createdAt).getTime() < NEW_POST_MS,
  location: post.location,
  caption: post.caption,
  images: post.media.filter((item) => item.type === 'IMAGE').map((item) => item.url),
  video: post.media.find((item) => item.type === 'VIDEO')?.url,
  tags: post.tags,
  featuredService: post.serviceName ?? undefined,
  likes: post.likes,
  comments: post.comments,
  liked: post.liked,
  saved: post.saved,
  pinned: post.pinned,
});

export const toPostItem = (post: ApiPost): PostItem => {
  const images = post.media.filter((item) => item.type === 'IMAGE').map((item) => item.url);
  const video = post.media.find((item) => item.type === 'VIDEO')?.url;
  return {
    id: String(post.id),
    kind: images.length > 0 ? 'Photos' : video ? 'Videos' : 'Travel Logs',
    postedAgo: timeAgo(post.createdAt),
    location: post.location,
    caption: post.caption,
    image: images[0] ?? '',
    gallery: images.length > 1 ? images : undefined,
    video,
    tags: post.tags.length ? post.tags : undefined,
    service: post.serviceName && post.serviceType ? { type: post.serviceType as PostServiceType, name: post.serviceName } : undefined,
    visibility: visibilityLabel[post.visibility],
    likes: post.likes,
    comments: post.comments,
    liked: post.liked,
    saved: post.saved,
    status: post.status,
    moderationReason: post.moderationReason ?? undefined,
    media: post.media.map((item) => ({ id: item.id, type: item.type === 'VIDEO' ? 'video' : 'image', url: item.url })),
  };
};

export const toFeedStory = (story: ApiStory): FeedStory => ({
  id: story.id,
  authorId: story.author.id,
  author: toFeedAuthor(story.author),
  frames: story.frames.map((frame) => ({ ...frame, postedAgo: timeAgo(frame.createdAt) })),
});

// ---------- post input ----------

export type PostFormInput = {
  caption: string;
  location: string;
  tags: string[];
  serviceType: string;
  serviceName: string;
  visibility: PostVisibility;
  removeMediaIds?: number[];
};

const buildPostFormData = (input: PostFormInput, files: File[]) => {
  const body = new FormData();
  body.append(
    'data',
    JSON.stringify({
      caption: input.caption,
      location: input.location,
      tags: input.tags,
      serviceType: input.serviceName ? input.serviceType : '',
      serviceName: input.serviceName,
      visibility: visibilityCode[input.visibility],
      ...(input.removeMediaIds ? { removeMediaIds: input.removeMediaIds } : {}),
    }),
  );
  files.forEach((file) => body.append('media', file));
  return body;
};

// ---------- tourist / provider endpoints ----------

const auth = (role?: AuthRole | null) => {
  const token = role ? getToken(role) : null;
  return token ? { Authorization: `Bearer ${token}` } : {};
};

const multipart = (role: AuthRole) => ({ headers: { ...auth(role), 'Content-Type': 'multipart/form-data' } });

export const fetchFeed = async (role?: AuthRole | null) => (await api.get<ApiPost[]>('/posts', { headers: auth(role) })).data;

export const fetchMyPosts = async (role: AuthRole) => (await api.get<ApiPost[]>('/posts/mine', { headers: auth(role) })).data;

export const fetchNotices = async (role: AuthRole) => (await api.get<ApiNotice[]>('/posts/notices', { headers: auth(role) })).data;

export const createPost = async (role: AuthRole, input: PostFormInput, files: File[]) =>
  (await api.post<ApiPost>('/posts', buildPostFormData(input, files), multipart(role))).data;

export const updatePost = async (role: AuthRole, id: string, input: PostFormInput, files: File[]) =>
  (await api.patch<ApiPost>(`/posts/${id}`, buildPostFormData(input, files), multipart(role))).data;

export const deletePost = async (role: AuthRole, id: string) => (await api.delete<{ message: string }>(`/posts/${id}`, { headers: auth(role) })).data;

export const togglePostLike = async (role: AuthRole, id: string) =>
  (await api.post<{ liked: boolean; likes: number }>(`/posts/${id}/like`, undefined, { headers: auth(role) })).data;

export const togglePostSave = async (role: AuthRole, id: string) =>
  (await api.post<{ saved: boolean }>(`/posts/${id}/save`, undefined, { headers: auth(role) })).data;

export const fetchComments = async (role: AuthRole | null | undefined, id: string) =>
  (await api.get<ApiComment[]>(`/posts/${id}/comments`, { headers: auth(role) })).data;

export const addComment = async (role: AuthRole, id: string, text: string) =>
  (await api.post<{ comment: ApiComment; comments: number }>(`/posts/${id}/comments`, { text }, { headers: auth(role) })).data;

export const deleteComment = async (role: AuthRole, commentId: number) =>
  (await api.delete<{ postId: number; comments: number }>(`/posts/comments/${commentId}`, { headers: auth(role) })).data;

export const reportPost = async (role: AuthRole, id: string, reason: string, note?: string) =>
  (await api.post<{ message: string }>(`/posts/${id}/report`, { reason, ...(note?.trim() ? { note: note.trim() } : {}) }, { headers: auth(role) })).data;

export const fetchStories = async () => (await api.get<ApiStory[]>('/stories')).data.map(toFeedStory);

export const createStory = async (role: AuthRole, file: File, caption: string) => {
  const body = new FormData();
  body.append('image', file);
  if (caption.trim()) body.append('caption', caption.trim());
  return (await api.post('/stories', body, multipart(role))).data;
};

export const deleteStory = async (role: AuthRole, id: number) =>
  (await api.delete<{ message: string }>(`/stories/${id}`, { headers: auth(role) })).data;

// ---------- admin moderation ----------

export type AdminPostAuthor = ApiPostAuthor & {
  warnings: number;
  suspendedUntil: string | null;
  suspendReason: string | null;
};

export type AdminReport = { id: number; reporterName: string; reason: string; note: string | null; createdAt: string };

export type AdminPost = Omit<ApiPost, 'author'> & { author: AdminPostAuthor; reports: AdminReport[] };

export type AdminComment = Omit<ApiComment, 'mine'>;

export type AdminSocialOverview = { activeStories: number; posts: AdminPost[] };

export const fetchAdminSocial = async () => (await adminApi.get<AdminSocialOverview>('/admin/social/posts')).data;

export const fetchAdminComments = async (postId: number) =>
  (await adminApi.get<AdminComment[]>(`/admin/social/posts/${postId}/comments`)).data;

export const adminDeleteComment = async (commentId: number) => adminApi.delete(`/admin/social/comments/${commentId}`);

export const adminHidePost = async (postId: number, reason: string, note?: string) =>
  adminApi.patch(`/admin/social/posts/${postId}/hide`, { reason, note });

export const adminUnhidePost = async (postId: number) => adminApi.patch(`/admin/social/posts/${postId}/unhide`);

export const adminRemovePost = async (postId: number, reason: string, note?: string) =>
  adminApi.patch(`/admin/social/posts/${postId}/delete`, { reason, note });

export const adminRestorePost = async (postId: number) => adminApi.patch(`/admin/social/posts/${postId}/restore`);

export const adminDismissReports = async (postId: number) => adminApi.patch(`/admin/social/posts/${postId}/dismiss-reports`);

export const adminTogglePin = async (postId: number) => adminApi.patch(`/admin/social/posts/${postId}/pin`);

type AccountRef = { accountType: 'TOURIST' | 'PROVIDER'; accountId: number };

export const accountRef = (author: ApiPostAuthor): AccountRef => ({
  accountType: author.role === 'tourist' ? 'TOURIST' : 'PROVIDER',
  accountId: author.accountId,
});

export const adminWarnUser = async (account: AccountRef, reason: string, note?: string, postId?: number) =>
  adminApi.post('/admin/social/users/warn', { ...account, reason, note, postId });

export const adminSuspendUser = async (account: AccountRef, days: number, reason: string, note?: string, postId?: number) =>
  adminApi.post('/admin/social/users/suspend', { ...account, days, reason, note, postId });

export const adminLiftSuspension = async (account: AccountRef) => adminApi.post('/admin/social/users/lift-suspension', account);
