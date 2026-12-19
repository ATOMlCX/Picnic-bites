const VOTER_STORAGE_KEY = 'picnicbites_voter_uid_v1';
const LOCAL_VOTES_CACHE_KEY = 'picnicbites_votes_cache_v1';

function generateLocalVoterId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `pb_${crypto.randomUUID().replace(/-/g, '')}`;
  }
  const rand = Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
  return `pb_${rand}`;
}

export function getCachedLocalVotes(): Record<string, 'like' | 'dislike'> {
  try {
    const raw = localStorage.getItem(LOCAL_VOTES_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const clean: Record<string, 'like' | 'dislike'> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (v === 'like' || v === 'dislike') {
        clean[k] = v;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function setCachedLocalVote(targetId: string, voteType: 'like' | 'dislike' | null): void {
  try {
    const current = getCachedLocalVotes();
    if (voteType === null) {
      delete current[targetId];
    } else {
      current[targetId] = voteType;
    }
    localStorage.setItem(LOCAL_VOTES_CACHE_KEY, JSON.stringify(current));
  } catch {
    // Ignore storage quota errors in restricted browsing modes
  }
}

/**
 * Returns a persistent anonymous voter identifier stored in localStorage
 * for deduplicating public visitor votes.
 */
export async function resolveVoterUid(): Promise<string> {
  let storedId = '';
  try {
    storedId = localStorage.getItem(VOTER_STORAGE_KEY) || '';
  } catch {
    storedId = '';
  }

  if (storedId && /^[a-zA-Z0-9_-]{8,80}$/.test(storedId)) {
    return storedId;
  }

  const fresh = generateLocalVoterId();
  try {
    localStorage.setItem(VOTER_STORAGE_KEY, fresh);
  } catch {
    // Ignore storage errors
  }
  return fresh;
}
