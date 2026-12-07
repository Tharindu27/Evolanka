import { api, getToken, type AuthRole } from '@/lib/api';
import type { PostDraft, PostItem, PostKind, PostServiceType, PostVisibility } from '@/data/customer-post-data';

type ApiVisibility = 'PUBLIC' | 'MEMBERS' | 'PRIVATE';

type ApiPost = {
  id: number;
  caption: string | null;
  location: string | null;
  tags: string[];
  serviceType: string | null;
  serviceName: string | null;
  visibility: ApiVisibility;
  createdAt: string;
  media: { id: number; type: 'IMAGE' | 'VIDEO'; url: string }[];
};

const visibilityToApi: Record<PostVisibility, ApiVisibility> = {
  Public: 'PUBLIC',
  'Members Only': 'MEMBERS',
  'Private / Draft': 'PRIVATE',
};

const visibilityFromApi: Record<ApiVisibility, PostVisibility> = {
  PUBLIC: 'Public',
  MEMBERS: 'Members Only',
  PRIVATE: 'Private / Draft',
};

const serviceTypes: PostServiceType[] = ['Hotel', 'Rental Vehicle', 'Tour Guide'];

// Media that already lives on the server is identified as "media-<id>"; new uploads carry their File.
export const serverMediaId = (id: number) => `media-${id}`;
const parseServerMediaId = (id: string) => (/^media-(\d+)$/.test(id) ? Number(id.slice(6)) : null);

const authHeaders = (role: AuthRole) => ({ Authorization: `Bearer ${getToken(role)}` });

function postedAgo(iso: string) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function toPostItem(post: ApiPost): PostItem {
  const images = post.media.filter((item) => item.type === 'IMAGE').map((item) => item.url);
  const video = post.media.find((item) => item.type === 'VIDEO')?.url;
  const serviceType = serviceTypes.find((type) => type === post.serviceType);

  return {
    id: String(post.id),
    kind: (images.length > 0 ? 'Photos' : video ? 'Videos' : 'Travel Logs') satisfies PostKind,
    postedAgo: postedAgo(post.createdAt),
    location: post.location ?? '',
    caption: post.caption ?? '',
    image: images[0] ?? '',
    gallery: images.length > 1 ? images : undefined,
    video,
    tags: post.tags.length > 0 ? post.tags : undefined,
    service: serviceType && post.serviceName ? { type: serviceType, name: post.serviceName } : undefined,
    visibility: visibilityFromApi[post.visibility],
    media: post.media.map((item, index) => ({
      id: serverMediaId(item.id),
      type: item.type === 'VIDEO' ? 'video' : 'image',
      url: item.url,
      name: item.type === 'VIDEO' ? 'Video' : `Photo ${index + 1}`,
    })),
    likes: 0,
    comments: 0,
  };
}

function toBody(draft: PostDraft, keepExisting: boolean) {
  const files = draft.media.filter((item) => item.file);
  const data = {
    caption: draft.caption.trim(),
    location: draft.location.trim(),
    tags: draft.tags,
    serviceType: draft.serviceName.trim() ? draft.serviceType : '',
    serviceName: draft.serviceName.trim(),
    visibility: visibilityToApi[draft.visibility],
    ...(keepExisting && {
      keepMediaIds: draft.media.map((item) => parseServerMediaId(item.id)).filter((id): id is number => id !== null),
    }),
  };

  const body = new FormData();
  body.append('data', JSON.stringify(data));
  for (const item of files) body.append('media', item.file as File);
  return body;
}

const multipart = (role: AuthRole) => ({ headers: { ...authHeaders(role), 'Content-Type': 'multipart/form-data' } });

export const fetchMyPosts = async (role: AuthRole) =>
  (await api.get<ApiPost[]>('/posts/mine', { headers: authHeaders(role) })).data.map(toPostItem);

export const createPost = async (role: AuthRole, draft: PostDraft) =>
  toPostItem((await api.post<ApiPost>('/posts', toBody(draft, false), multipart(role))).data);

export const updatePost = async (role: AuthRole, id: string, draft: PostDraft) =>
  toPostItem((await api.patch<ApiPost>(`/posts/${id}`, toBody(draft, true), multipart(role))).data);

export const deletePost = async (role: AuthRole, id: string) => {
  await api.delete(`/posts/${id}`, { headers: authHeaders(role) });
};
