'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';

import { getErrorMessage, type AuthRole } from '@/lib/api';
import { addComment, deleteComment, fetchComments, timeAgo, type ApiComment } from '@/lib/social-api';

type PostCommentsProps = {
  postId: string;
  role: AuthRole | null;
  onCountChange: (count: number) => void;
};

export default function PostComments({ postId, role, onCountChange }: PostCommentsProps) {
  const [comments, setComments] = useState<ApiComment[] | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetchComments(role, postId)
      .then((items) => active && setComments(items))
      .catch((failure) => {
        if (!active) return;
        setComments([]);
        setError(getErrorMessage(failure));
      });
    return () => {
      active = false;
    };
  }, [postId, role]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!role || !text.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      const result = await addComment(role, postId, text);
      setComments((current) => [...(current ?? []), result.comment]);
      onCountChange(result.comments);
      setText('');
    } catch (failure) {
      setError(getErrorMessage(failure));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (comment: ApiComment) => {
    if (!role) return;
    setError('');
    try {
      const result = await deleteComment(role, comment.id);
      setComments((current) => (current ?? []).filter((item) => item.id !== comment.id));
      onCountChange(result.comments);
    } catch (failure) {
      setError(getErrorMessage(failure));
    }
  };

  return (
    <div className="border-t border-[#eef2f9] bg-[#f8fbff] px-5 py-4">
      {comments === null ? (
        <p className="text-xs text-[#6d7280]">Loading comments...</p>
      ) : comments.length === 0 ? (
        <p className="text-xs text-[#6d7280]">No comments yet. Be the first to comment.</p>
      ) : (
        <ul className="space-y-3">
          {comments.map((comment) => (
            <li key={comment.id} className="flex items-start gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#dbe6fb] text-xs font-bold text-[#001a43]">
                {comment.authorName.charAt(0)}
              </span>
              <div className="min-w-0 flex-1 rounded-2xl bg-white px-3.5 py-2 text-sm shadow-[0_4px_14px_rgba(15,23,42,0.05)]">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-bold text-[#001a43]">{comment.authorName}</span>
                  <span className="shrink-0 text-[0.68rem] text-[#8a93a6]">{timeAgo(comment.createdAt)}</span>
                </div>
                <p className="mt-0.5 whitespace-pre-wrap break-words text-[#2b3347]">{comment.text}</p>
                {comment.mine ? (
                  <button type="button" onClick={() => remove(comment)} className="mt-1 text-[0.7rem] font-semibold text-[#c4161c] hover:underline">
                    Delete
                  </button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}

      {error ? <p className="mt-3 text-xs font-semibold text-[#c4161c]">{error}</p> : null}

      {role ? (
        <form onSubmit={submit} className="mt-3 flex items-center gap-2">
          <input
            value={text}
            maxLength={1000}
            onChange={(event) => setText(event.target.value)}
            placeholder="Write a comment..."
            aria-label="Write a comment"
            className="min-w-0 flex-1 rounded-full border border-[#dfe7f5] bg-white px-4 py-2 text-sm text-[#001a43] outline-none transition placeholder:text-[#9aa3b5] focus:border-[#0d4abe] focus:ring-2 focus:ring-[#0d4abe]/15"
          />
          <button
            type="submit"
            disabled={!text.trim() || busy}
            className="btn-primary rounded-full px-5 py-2 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? 'Posting...' : 'Post'}
          </button>
        </form>
      ) : (
        <p className="mt-3 text-xs text-[#6d7280]">
          <Link href="/auth-main" className="font-bold text-[#0d4abe] hover:underline">
            Sign in
          </Link>{' '}
          to join the conversation.
        </p>
      )}
    </div>
  );
}
