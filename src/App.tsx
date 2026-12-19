import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_PUBLIC_SETTINGS, INITIAL_DECIDED_MENU } from './data/initialData';
import { MenuItem, PublicRecommendation, PublicSettings, VoteType } from './types/picnic';
import {
  castVote,
  fetchPublicState,
  getApprovalPercentage,
  logoutOrganiser,
  setOrganiserToken,
  subscribeStoreUpdates,
} from './services/picnicService';
import {
  getCachedLocalVotes,
  resolveVoterUid,
  setCachedLocalVote,
} from './services/voterIdentity';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { DecidedMenuSection } from './components/DecidedMenuSection';
import { CommunityIdeasSection } from './components/CommunityIdeasSection';
import { SuggestFoodModal } from './components/SuggestFoodModal';
import { OrganiserLogin } from './components/OrganiserLogin';
import { OrganiserDashboard } from './components/organiser/OrganiserDashboard';

type AppRoute = 'public' | 'organiser';

interface OrganiserSession {
  token: string;
  username: string;
}

function readInitialRoute(): AppRoute {
  if (typeof window === 'undefined') return 'public';
  if (window.location.hash.startsWith('#organiser') || window.location.pathname.startsWith('/organiser')) {
    return 'organiser';
  }
  return 'public';
}

function PicnicBitesApp() {
  const [route, setRoute] = useState<AppRoute>(readInitialRoute);
  const [suggestOpen, setSuggestOpen] = useState(false);

  // In-memory organiser session (never persisted in localStorage/sessionStorage)
  const [organiserSession, setOrganiserSession] = useState<OrganiserSession | null>(null);

  // Voter state
  const [voterUid, setVoterUid] = useState<string>('');
  const [userVotes, setUserVotes] = useState<Record<string, VoteType>>(getCachedLocalVotes);
  const [busyTargets, setBusyTargets] = useState<Record<string, boolean>>({});
  const [voteNotice, setVoteNotice] = useState<string | null>(null);

  // Public state
  const [menuItems, setMenuItems] = useState<MenuItem[]>(INITIAL_DECIDED_MENU);
  const [recommendations, setRecommendations] = useState<PublicRecommendation[]>([]);
  const [publicSettings, setPublicSettings] = useState<PublicSettings>(DEFAULT_PUBLIC_SETTINGS);
  const [menuLoading, setMenuLoading] = useState(true);
  const [recsLoading, setRecsLoading] = useState(true);

  const navigate = useCallback((next: AppRoute) => {
    setRoute(next);
    if (typeof window !== 'undefined') {
      const targetHash = next === 'organiser' ? '#organiser' : '';
      if (window.location.hash !== targetHash) {
        window.history.pushState(null, '', next === 'organiser' ? '#organiser' : window.location.pathname);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  useEffect(() => {
    const onHashChange = () => setRoute(readInitialRoute());
    window.addEventListener('hashchange', onHashChange);
    window.addEventListener('popstate', onHashChange);
    return () => {
      window.removeEventListener('hashchange', onHashChange);
      window.removeEventListener('popstate', onHashChange);
    };
  }, []);

  // Resolve persistent anonymous voter identity
  useEffect(() => {
    let active = true;
    void resolveVoterUid().then((uid) => {
      if (active) setVoterUid(uid);
    });
    return () => {
      active = false;
    };
  }, []);

  const refreshPublicState = useCallback(async (uidOverride?: string) => {
    try {
      const uid = uidOverride ?? voterUid;
      const data = await fetchPublicState(uid);
      setMenuItems(data.menuItems);
      setRecommendations(data.recommendations);
      setPublicSettings(data.publicSettings);
      if (uid && data.userVotes) {
        setUserVotes((prev) => ({ ...prev, ...data.userVotes }));
      }
    } catch {
      // Keep fallback menu visible on transient network hiccups
    } finally {
      setMenuLoading(false);
      setRecsLoading(false);
    }
  }, [voterUid]);

  useEffect(() => {
    void refreshPublicState(voterUid);
    const unsub = subscribeStoreUpdates(() => {
      void refreshPublicState(voterUid);
    });
    const timer = window.setInterval(() => {
      void refreshPublicState(voterUid);
    }, 20000);
    return () => {
      unsub();
      window.clearInterval(timer);
    };
  }, [refreshPublicState, voterUid]);

  const showTempNotice = (msg: string) => {
    setVoteNotice(msg);
    setTimeout(() => {
      setVoteNotice((prev) => (prev === msg ? null : prev));
    }, 3000);
  };

  const handleVote = async (
    targetType: 'overall_menu' | 'menu_item' | 'recommendation',
    targetId: string,
    desiredVote: VoteType,
  ) => {
    if (publicSettings.votingStatus === 'closed') {
      showTempNotice('Voting is currently closed by the picnic organisers.');
      return;
    }
    if (busyTargets[targetId]) return;

    const uid = voterUid || (await resolveVoterUid());
    if (!voterUid) setVoterUid(uid);

    setBusyTargets((prev) => ({ ...prev, [targetId]: true }));
    try {
      const outcome = await castVote(targetType, targetId, desiredVote, uid);
      setUserVotes((prev) => {
        const next = { ...prev };
        if (outcome.activeVote === null) {
          delete next[targetId];
        } else {
          next[targetId] = outcome.activeVote;
        }
        return next;
      });
      setCachedLocalVote(targetId, outcome.activeVote);
    } catch (err) {
      showTempNotice(
        err instanceof Error ? err.message : 'Could not record your vote right now. Please try again.',
      );
    } finally {
      setBusyTargets((prev) => ({ ...prev, [targetId]: false }));
    }
  };

  const handleOrganiserLogout = async () => {
    await logoutOrganiser();
    setOrganiserSession(null);
    navigate('public');
  };

  const handleSessionExpired = useCallback(() => {
    setOrganiserToken(null);
    setOrganiserSession(null);
  }, []);

  // Protected Organiser Route
  if (route === 'organiser') {
    if (organiserSession) {
      return (
        <OrganiserDashboard
          organiserUsername={organiserSession.username}
          onLogout={handleOrganiserLogout}
          onSessionExpired={handleSessionExpired}
          onBackToPublic={() => {
            navigate('public');
            void refreshPublicState(voterUid);
          }}
        />
      );
    }
    return (
      <OrganiserLogin
        onLoginSuccess={(session) => {
          setOrganiserToken(session.token);
          setOrganiserSession(session);
        }}
        onBackToPublic={() => navigate('public')}
      />
    );
  }

  // Compute public hero metrics
  const overallVotes = publicSettings.overallMenuLikes + publicSettings.overallMenuDislikes;
  const dishVotes = menuItems.reduce((sum, m) => sum + m.likeCount + m.dislikeCount, 0);
  const recVotes = recommendations.reduce((sum, r) => sum + r.likeCount + r.dislikeCount, 0);
  const totalVotes = overallVotes + dishVotes + recVotes;
  const approvalPercent = getApprovalPercentage(
    publicSettings.overallMenuLikes,
    publicSettings.overallMenuDislikes,
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F2] text-[#1C1917]">
      <Navbar
        isAdmin={Boolean(organiserSession)}
        onOpenSuggest={() => setSuggestOpen(true)}
        onOpenOrganiser={() => navigate('organiser')}
      />

      {voteNotice && (
        <div
          role="status"
          className="fixed bottom-4 right-4 z-50 bg-[#1C1917] text-white text-xs sm:text-sm font-medium px-4 py-3 rounded-lg shadow-lg max-w-xs"
        >
          {voteNotice}
        </div>
      )}

      <main className="flex-1">
        <HeroSection
          decidedCount={menuItems.length}
          recommendationsCount={recommendations.length}
          approvalPercent={approvalPercent}
          totalVotes={totalVotes}
          onSuggestFood={() => setSuggestOpen(true)}
        />

        <DecidedMenuSection
          menuItems={menuItems}
          publicSettings={publicSettings}
          userVotes={userVotes}
          busyTargets={busyTargets}
          loading={menuLoading && menuItems.length === 0}
          onVoteOverall={(vote) => void handleVote('overall_menu', 'overall_menu', vote)}
          onVoteDish={(itemId, vote) => void handleVote('menu_item', itemId, vote)}
        />

        <CommunityIdeasSection
          recommendations={recommendations}
          votingClosed={publicSettings.votingStatus === 'closed'}
          userVotes={userVotes}
          busyTargets={busyTargets}
          loading={recsLoading}
          onVoteRecommendation={(recId, vote) => void handleVote('recommendation', recId, vote)}
          onSuggestFood={() => setSuggestOpen(true)}
        />
      </main>

      <footer className="border-t border-[#E7E1D8] bg-[#FAF7F2] py-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs sm:text-sm text-[#57534E]">
          <div>
            <span className="font-display font-bold text-[#1C1917]">PicnicBites</span>
            <span className="mx-2" aria-hidden="true">
              ·
            </span>
            <span>Collaborative Tuition Group Picnic Planner</span>
          </div>
          <div className="flex items-center gap-5">
            <a href="#decided-menu" className="hover:text-[#1C1917] transition-colors">
              Decided Menu
            </a>
            <a href="#food-ideas" className="hover:text-[#1C1917] transition-colors">
              Food Ideas
            </a>
            <button
              type="button"
              onClick={() => setSuggestOpen(true)}
              className="hover:text-[#D95D1E] transition-colors cursor-pointer"
            >
              Suggest Food
            </button>
            <button
              type="button"
              onClick={() => navigate('organiser')}
              className="hover:text-[#1B4332] transition-colors cursor-pointer"
            >
              Organiser Login
            </button>
          </div>
        </div>
      </footer>

      <SuggestFoodModal
        open={suggestOpen}
        onClose={() => setSuggestOpen(false)}
        onSubmitted={() => void refreshPublicState(voterUid)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PicnicBitesApp />
    </ErrorBoundary>
  );
}
