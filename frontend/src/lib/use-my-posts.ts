'use client';

import { useCallback, useEffect, useState } from 'react';

import type { PostDraft, PostItem } from '@/data/customer-post-data';
import { getErrorMessage, getToken, type AuthRole } from '@/lib/api';
import {
  createPost,
  deletePost,
  fetchMyPosts,
  fetchNotices,
  toPostItem,
  togglePostLike,
  togglePostSave,
  updatePost,
  type ApiNotice,
  type PostFormInput,
} from '@/lib/social-api';

const toInput = (draft: PostDraft, existing?: PostItem): PostFormInput => {
  const keptIds = new Set(draft.media.flatMap((item) => (item.serverId ? [item.serverId] : [])));
  return {
    caption: draft.caption.trim(),
    location: draft.location.trim(),
    tags: draft.tags,
    serviceType: draft.serviceType,
    serviceName: draft.serviceName.trim(),
    visibility: draft.visibility,
    ...(existing ? { removeMediaIds: (existing.media ?? []).filter((item) => !keptIds.has(item.id)).map((item) => item.id) } : {}),
  };
};

const newFiles = (draft: PostDraft) => draft.media.flatMap((item) => (item.file ? [item.file] : []));

// The signed-in tourist's or provider's own posts, backed by the posts API.
export function useMyPosts(role: AuthRole) {
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [notices, setNotices] = useState<ApiNotice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    if (!getToken(role)) {
      setError('Sign in to see your posts.');
      setLoading(false);
      return;
    }
    try {
      const [mine, moderation] = await Promise.all([fetchMyPosts(role), fetchNotices(role)]);
      setPosts(mine.map(toPostItem));
      setNotices(moderation);
      setError('');
    } catch (failure) {
      setError(getErrorMessage(failure));
    } finally {
      setLoading(false);
    }
  }, [role]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const patch = useCallback((id: string, change: Partial<PostItem>) => {
    setPosts((current) => current.map((post) => (post.id === id ? { ...post, ...change } : post)));
  }, []);

  const create = async (draft: PostDraft) => {
    const saved = await createPost(role, toInput(draft), newFiles(draft));
    setPosts((current) => [toPostItem(saved), ...current]);
  };

  const update = async (post: PostItem, draft: PostDraft) => {
    const saved = await updatePost(role, post.id, toInput(draft, post), newFiles(draft));
    setPosts((current) => current.map((item) => (item.id === post.id ? toPostItem(saved) : item)));
  };

  const remove = async (post: PostItem) => {
    await deletePost(role, post.id);
    setPosts((current) => current.filter((item) => item.id !== post.id));
  };

  const toggleLike = async (post: PostItem) => {
    const wasLiked = !!post.liked;
    patch(post.id, { liked: !wasLiked, likes: post.likes + (wasLiked ? -1 : 1) });
    try {
      const result = await togglePostLike(role, post.id);
      patch(post.id, { liked: result.liked, likes: result.likes });
    } catch {
      patch(post.id, { liked: wasLiked, likes: post.likes });
    }
  };

  const toggleSave = async (post: PostItem) => {
    const wasSaved = !!post.saved;
    patch(post.id, { saved: !wasSaved });
    try {
      patch(post.id, { saved: (await togglePostSave(role, post.id)).saved });
    } catch {
      patch(post.id, { saved: wasSaved });
    }
  };

  const setCommentCount = useCallback((id: string, comments: number) => patch(id, { comments }), [patch]);

  return { posts, notices, loading, error, reload, create, update, remove, toggleLike, toggleSave, setCommentCount };
}
