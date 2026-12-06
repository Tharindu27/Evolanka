'use client';

import { useState } from 'react';

import type { PostItem, PostPersonalDetails, PostStat } from '@/data/customer-post-data';
import {
  getErrorMessage,
  removeCoverPicture,
  removeProfilePicture,
  updateProfile,
  uploadCoverPicture,
  uploadProfilePicture,
  type AuthProfile,
  type AuthRole,
  type ProfileUpdate,
} from '@/lib/api';
import { useProfile } from '@/lib/use-profile';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

type Busy = 'avatar' | 'cover' | null;

// The signed-in account's profile for the My Posts page: picture, cover, bio and personal details.
export function usePostProfile(role: AuthRole) {
  const state = useProfile(role);
  const [busy, setBusy] = useState<Busy>(null);
  const [error, setError] = useState('');

  const profile: AuthProfile | null = state.status === 'ready' ? state.profile : null;

  const run = async (kind: Busy, task: () => Promise<AuthProfile>) => {
    setBusy(kind);
    setError('');
    try {
      state.setProfile(await task());
    } catch (failure) {
      setError(getErrorMessage(failure));
    } finally {
      setBusy(null);
    }
  };

  const upload = (kind: 'avatar' | 'cover', file: File) => {
    if (!IMAGE_TYPES.includes(file.type)) return setError('Choose a JPG, PNG or WebP image.');
    if (file.size > MAX_IMAGE_BYTES) return setError('The image must be 5 MB or smaller.');
    return run(kind, () => (kind === 'avatar' ? uploadProfilePicture(role, file) : uploadCoverPicture(role, file)));
  };

  return {
    status: state.status,
    loadError: state.status === 'error' ? state.message : '',
    profile,
    busy,
    error,
    setAvatar: (file: File) => upload('avatar', file),
    removeAvatar: () => run('avatar', () => removeProfilePicture(role)),
    setCover: (file: File) => upload('cover', file),
    removeCover: () => run('cover', () => removeCoverPicture(role)),
    // Throws on failure so the edit dialog can show the message.
    saveDetails: async (input: ProfileUpdate) => {
      state.setProfile(await updateProfile(role, input));
    },
  };
}

export const toPersonalDetails = (profile: AuthProfile | null): PostPersonalDetails => ({
  dob: profile?.dateOfBirth ?? '',
  email: profile?.email ?? '',
  contact: profile?.mobileNumber ?? '',
  gender: profile?.gender ?? '',
  country: profile?.country ?? '',
  nativeLanguage: profile?.nativeLanguage ?? '',
});

// Gender and country are never blank on the server, so they are only sent once filled in.
export const toProfileUpdate = (bio: string, info: PostPersonalDetails): ProfileUpdate => ({
  bio,
  dateOfBirth: info.dob,
  nativeLanguage: info.nativeLanguage,
  mobileNumber: info.contact,
  ...(info.gender ? { gender: info.gender } : {}),
  ...(info.country ? { country: info.country } : {}),
});

export const memberSince = (createdAt?: string) =>
  createdAt ? new Date(createdAt).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }) : '';

export const toPostStats = (posts: PostItem[]): PostStat[] => {
  const count = (type: 'image' | 'video') =>
    posts.reduce((total, post) => total + (post.media ?? []).filter((item) => item.type === type).length, 0);
  return [
    { label: 'Photos', value: String(count('image')) },
    { label: 'Videos', value: String(count('video')) },
    { label: 'Posts', value: String(posts.length), highlight: true },
  ];
};
