import { api, getToken } from '@/lib/api';

// Travelers' feedback on Evolanka itself (backend/src/feedback).

export type FeedbackSource = 'trip-saved';

export type FeedbackInput = {
  score: number;
  comment?: string;
  allowPublic?: boolean;
  source: FeedbackSource;
  itineraryId?: number;
};

const auth = () => ({ headers: { Authorization: `Bearer ${getToken('tourist')}` } });

// "Not now" puts the question off on this device for a while.
const SNOOZE_KEY = 'evolanka-feedback-snoozed-until';
const SNOOZE_DAYS = 30;

export const isFeedbackSnoozed = () => {
  if (typeof window === 'undefined') return true;
  return Number(localStorage.getItem(SNOOZE_KEY) ?? 0) > Date.now();
};

export const snoozeFeedback = () => localStorage.setItem(SNOOZE_KEY, String(Date.now() + SNOOZE_DAYS * 86_400_000));

export const shouldAskFeedback = async () => (await api.get<{ ask: boolean }>('/feedback/prompt', auth())).data.ask;

export const sendFeedback = async (input: FeedbackInput) => (await api.post<{ id: number }>('/feedback', input, auth())).data;
