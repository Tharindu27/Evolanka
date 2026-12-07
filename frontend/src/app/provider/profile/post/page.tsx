'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';

import AddPostModal from '@/components/customer/post/add-post-modal';
import EditBioModal from '@/components/customer/post/edit-bio-modal';
import PostCard from '@/components/customer/post/post-card';
import PostPersonalInfo from '@/components/customer/post/post-personal-info';
import PostProfileHeader from '@/components/customer/post/post-profile-header';
import Sidebar from '@/components/provider/common/sidebar';
import { navigationItems } from '@/data/provider-account-data';
import {
  emptyPostDraft,
  postTabs,
  type PostDraft,
  type PostItem,
  type PostTab,
} from '@/data/customer-post-data';
import { useMyPosts } from '@/lib/use-my-posts';
import { memberSince, toPersonalDetails, toPostStats, toProfileUpdate, usePostProfile } from '@/lib/use-post-profile';

function toDraft(post: PostItem): PostDraft {
  return {
    caption: post.caption,
    location: post.location,
    tags: post.tags ?? [],
    serviceType: post.service?.type ?? emptyPostDraft.serviceType,
    serviceName: post.service?.name ?? '',
    visibility: post.visibility ?? 'Public',
    media: (post.media ?? []).map((item, index) => ({
      id: `server-${item.id}`,
      serverId: item.id,
      type: item.type,
      url: item.url,
      name: item.type === 'video' ? 'Video' : `Photo ${index + 1}`,
    })),
  };
}

export default function ProviderPostPage() {
  const state = useProfile('provider');
  const [activeTab, setActiveTab] = useState<PostTab>('All Posts');
  const { posts, notices, loading, error, create, update, remove, toggleLike, toggleSave, setCommentCount } = useMyPosts('provider');
  const [composerOpen, setComposerOpen] = useState(false);
  const [draft, setDraft] = useState<PostDraft>(emptyPostDraft);
  const [editingPost, setEditingPost] = useState<PostItem | null>(null);
  const account = usePostProfile('provider');
  const { profile } = account;
  const [bioOpen, setBioOpen] = useState(false);

  const signedIn = state.status === 'ready';

  const loadPosts = useCallback(async () => {
    try {
      setPosts(await fetchMyPosts('provider'));
      setPostsStatus('ready');
    } catch (err) {
      setError(getErrorMessage(err));
      setPostsStatus('error');
    }
  }, []);

  useEffect(() => {
    if (!signedIn) return;
    const timer = setTimeout(loadPosts, 0);
    return () => clearTimeout(timer);
  }, [signedIn, loadPosts]);

  const profile = state.status === 'ready' ? state.profile : null;

  const personal: PostPersonalDetails = {
    dob: '',
    email: profile?.email ?? '',
    contact: profile?.mobileNumber ?? '',
    gender: profile?.gender ?? '',
    country: 'Sri Lanka',
    nativeLanguage: '',
    ...personalOverrides,
  };

  const stats = useMemo(
    () => [
      { label: 'Photos', value: String(posts.filter((post) => post.kind === 'Photos').length) },
      { label: 'Videos', value: String(posts.filter((post) => post.kind === 'Videos').length) },
      { label: 'Travel Logs', value: String(posts.filter((post) => post.kind === 'Travel Logs').length), highlight: true },
    ],
    [posts],
  );

  const visiblePosts = activeTab === 'All Posts' ? posts : posts.filter((post) => post.kind === activeTab);

  const closeComposer = () => {
    setComposerOpen(false);
    setEditingPost(null);
  };

  const startEdit = (post: PostItem) => {
    setError('');
    setEditingPost(post);
    setComposerOpen(true);
  };

  const deletePost = async (post: PostItem) => {
    await remove(post);
  };

  const publish = async (values: PostDraft) => {
    if (editingPost) {
      await update(editingPost, values);
    } else {
      await create(values);
      setDraft(emptyPostDraft);
    }
  };

  const publish = async (values: PostDraft) => {
    if (saving) return;
    setSaving(true);
    setError('');
    try {
      if (editingPost) {
        const updated = await updatePost('provider', editingPost.id, values);
        setPosts((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      } else {
        const created = await createPost('provider', values);
        setPosts((current) => [created, ...current]);
        setDraft(emptyPostDraft);
      }
      closeComposer();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const saveDraft = (values: PostDraft) => {
    setDraft(values);
    closeComposer();
  };

  const initialDraft: PostDraft = editingPost ? toDraft(editingPost) : draft;

  if (!profile) {
    return (
      <div className="brand-backdrop h-screen overflow-hidden bg-[#f2f5fa] text-[#001a43]" style={{ fontFamily: 'Inter, sans-serif' }}>
        <div className="relative mx-auto flex h-full max-w-[1600px]">
          <Sidebar items={navigationItems} />
          <main className="flex-1 overflow-y-auto bg-[#f3f5fa] px-8 py-8 lg:px-10">
            <h1 className="text-4xl font-black tracking-[-0.06em]">My Post</h1>
            {state.status === 'loading' ? <p className="mt-6 text-sm text-[#48566d]">Loading your posts…</p> : null}
            {state.status === 'error' ? (
              <p role="alert" className="mt-6 text-sm font-semibold text-red-600">
                {state.message}
              </p>
            ) : null}
            {state.status === 'signed-out' ? (
              <p className="mt-6 text-sm text-[#48566d]">
                Please{' '}
                <Link href="/provider/login" className="font-bold text-[#0d4abe] underline">
                  sign in as a provider
                </Link>{' '}
                to see your posts.
              </p>
            ) : null}
          </main>
        </div>
      </div>
    );
  }

  return (
    <div className="brand-backdrop h-screen overflow-hidden bg-[#f2f5fa] text-[#001a43]" style={{ fontFamily: 'Inter, sans-serif' }}>
      <div className="relative mx-auto flex h-full max-w-[1600px]">
        <Sidebar items={navigationItems} />

        <main className="flex-1 overflow-y-auto bg-[#f3f5fa] px-8 py-8 lg:px-10">
          <div className="max-w-[1120px]">
            <PostProfileHeader
              name={profile?.name ?? ''}
              avatarUrl={profile?.profilePicture ?? null}
              coverImage={profile?.coverPicture ?? ''}
              bio={profile?.bio ?? ''}
              memberSince={memberSince(profile?.createdAt)}
              stats={toPostStats(posts)}
              busy={account.busy}
              error={account.error || account.loadError}
              onAvatarChange={account.setAvatar}
              onAvatarRemove={account.removeAvatar}
              onCoverChange={account.setCover}
              onCoverRemove={account.removeCover}
              memberLabel="Service Provider"
            />
            <PostPersonalInfo info={toPersonalDetails(profile)} onEditBio={() => setBioOpen(true)} />

            <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                {postTabs.map((tab) => {
                  const isActive = tab === activeTab;

                  return (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setActiveTab(tab)}
                      className={[
                        'rounded-full border px-4 py-2 text-sm font-semibold transition-all',
                        isActive
                          ? 'border-[#001a43] bg-[#001a43] text-white shadow-[0_8px_20px_rgba(13,74,190,0.25)]'
                          : 'border-[#dfe7f5] bg-white text-[#3d4455] hover:text-[#001a43]',
                      ].join(' ')}
                    >
                      {tab}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => {
                  setError('');
                  setComposerOpen(true);
                }}
                className="btn-primary inline-flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-semibold shadow-[0_12px_25px_rgba(13,74,190,0.28)] transition"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4 stroke-current" fill="none" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <path d="M12 5v14M5 12h14" />
                </svg>
                Add New Post
              </button>
            </div>

            {notices.length > 0 ? (
              <section className="mt-6 rounded-[1.25rem] border border-[#f5d9a8] bg-[#fffaf0] p-5" aria-label="Moderation notices">
                <h2 className="text-sm font-black uppercase tracking-[0.12em] text-[#8a6d0f]">Notices from moderators</h2>
                <ul className="mt-3 space-y-2">
                  {notices.slice(0, 5).map((notice) => (
                    <li key={notice.id} className="text-sm text-[#5b4a14]">
                      {notice.message}
                      <span className="ml-2 text-xs text-[#a28116]">{new Date(notice.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            <div className="mt-6 space-y-6">
              {loading ? (
                <div className="rounded-[1.5rem] border border-[#dfe7f5] bg-white/60 px-6 py-12 text-center text-[#566277]">Loading your posts...</div>
              ) : error ? (
                <div className="rounded-[1.5rem] border border-[#f4c7c7] bg-[#fff5f5] px-6 py-12 text-center text-sm font-semibold text-[#c4161c]">{error}</div>
              ) : visiblePosts.length > 0 ? (
                visiblePosts.map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    authorName={profile?.name ?? ''}
                    role="provider"
                    onEdit={startEdit}
                    onDelete={deletePost}
                    onToggleLike={toggleLike}
                    onToggleSave={toggleSave}
                    onCommentCount={setCommentCount}
                  />
                ))
              ) : postsStatus === 'ready' ? (
                <div className="rounded-[1.5rem] border border-dashed border-[#dfe7f5] bg-white/60 px-6 py-12 text-center text-[#566277]">
                  No {activeTab.toLowerCase()} yet.
                </div>
              ) : null}
            </div>
          </div>
        </main>
      </div>

      {composerOpen ? (
        <AddPostModal
          initialDraft={initialDraft}
          mode={editingPost ? 'edit' : 'create'}
          onClose={closeComposer}
          onPublish={publish}
          onSaveDraft={saveDraft}
        />
      ) : null}

      {bioOpen && profile ? (
        <EditBioModal
          initialBio={profile.bio ?? ''}
          initialInfo={toPersonalDetails(profile)}
          onClose={() => setBioOpen(false)}
          onSave={async (value, info) => {
            await account.saveDetails(toProfileUpdate(value, info));
            setBioOpen(false);
          }}
        />
      ) : null}
    </div>
  );
}
