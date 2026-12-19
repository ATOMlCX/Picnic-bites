import { motion } from 'motion/react';
import { Copy, Check, Lock, Unlock } from 'lucide-react';
import { useState } from 'react';
import {
  MenuItem,
  PrivateContribution,
  PublicRecommendation,
  PublicSettings,
} from '../../types/picnic';
import { getApprovalPercentage } from '../../services/picnicService';

interface OverviewProps {
  menuItems: MenuItem[];
  recommendations: PublicRecommendation[];
  contributions: PrivateContribution[];
  publicSettings: PublicSettings;
  onToggleVoting: () => void;
}

export function OverviewTab({
  menuItems,
  recommendations,
  contributions,
  publicSettings,
  onToggleVoting,
}: OverviewProps) {
  const [copiedLink, setCopiedLink] = useState(false);

  const totalServings = recommendations
    .filter((r) => r.visibilityStatus === 'visible')
    .reduce((sum, r) => sum + r.totalServings, 0);

  const dishVotes = menuItems.reduce((sum, m) => sum + m.likeCount + m.dislikeCount, 0);
  const recVotes = recommendations.reduce((sum, r) => sum + r.likeCount + r.dislikeCount, 0);
  const overallVotes = publicSettings.overallMenuLikes + publicSettings.overallMenuDislikes;
  const totalVotes = dishVotes + recVotes + overallVotes;

  const approvalPercent = getApprovalPercentage(
    publicSettings.overallMenuLikes,
    publicSettings.overallMenuDislikes,
  );

  const topRecommendations = [...recommendations]
    .filter((r) => r.visibilityStatus === 'visible')
    .sort((a, b) => b.likeCount - a.likeCount || b.totalServings - a.totalServings)
    .slice(0, 5);

  const handleCopyPublicLink = async () => {
    const publicUrl = `${window.location.origin}${window.location.pathname}`;
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      // Fallback ignored
    }
  };

  return (
    <div className="space-y-8">
      {/* Quick Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[#E7E1D8]">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#1C1917]">Picnic Overview</h2>
          <p className="text-sm text-[#57534E] mt-0.5">
            Live snapshot of family contributions, votes, and menu sentiment.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleCopyPublicLink}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#E7E1D8] bg-white text-xs sm:text-sm font-semibold text-[#1C1917] hover:bg-[#F3EDE3] transition-colors min-h-[42px] whitespace-nowrap cursor-pointer"
          >
            {copiedLink ? (
              <>
                <Check className="w-4 h-4 text-[#1B4332]" aria-hidden="true" />
                <span>Public Link Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 text-[#57534E]" aria-hidden="true" />
                <span>Copy Public Link</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleVoting}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors min-h-[42px] whitespace-nowrap cursor-pointer ${
              publicSettings.votingStatus === 'open'
                ? 'bg-[#1B4332] text-white hover:bg-[#133124]'
                : 'bg-[#D95D1E] text-white hover:bg-[#B94B14]'
            }`}
          >
            {publicSettings.votingStatus === 'open' ? (
              <>
                <Unlock className="w-4 h-4" aria-hidden="true" />
                <span>Voting Open (Close)</span>
              </>
            ) : (
              <>
                <Lock className="w-4 h-4" aria-hidden="true" />
                <span>Voting Closed (Reopen)</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* KPI Metrics Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: 'Total Submissions', value: contributions.length, sub: 'Private family records' },
          { label: 'Food Ideas', value: recommendations.length, sub: 'Grouped dishes' },
          { label: 'Est. Servings', value: totalServings, sub: 'From community ideas' },
          { label: 'Total Votes', value: totalVotes, sub: 'Menu, dishes & ideas' },
          {
            label: 'Menu Approval',
            value: overallVotes > 0 ? `${approvalPercent}%` : '—',
            sub: `${publicSettings.overallMenuLikes} likes · ${publicSettings.overallMenuDislikes} dislikes`,
          },
        ].map((metric) => (
          <div
            key={metric.label}
            className="bg-white border border-[#E7E1D8] rounded-xl p-4 sm:p-5"
          >
            <p className="text-xs font-medium text-[#57534E]">{metric.label}</p>
            <p className="font-display text-2xl sm:text-3xl font-bold text-[#1C1917] tabular-nums mt-1">
              {metric.value}
            </p>
            <p className="text-xs text-[#57534E] mt-1">{metric.sub}</p>
          </div>
        ))}
      </div>

      {/* Most Liked Food Recommendations */}
      <div className="bg-white border border-[#E7E1D8] rounded-xl p-5 sm:p-6">
        <h3 className="text-base font-bold text-[#1C1917] mb-1">Most Liked Food Recommendations</h3>
        <p className="text-xs text-[#57534E] mb-5">
          Top community suggestions ranked by student and parent votes.
        </p>

        {topRecommendations.length === 0 ? (
          <p className="text-sm text-[#57534E] py-6 text-center">
            No community recommendations submitted yet. Share the public link to start gathering
            ideas.
          </p>
        ) : (
          <div className="divide-y divide-[#F0EAE1]">
            {topRecommendations.map((rec, index) => (
              <div
                key={rec.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div>
                  <p className="text-sm font-semibold text-[#1C1917]">
                    {index + 1}. {rec.foodGroupName}
                  </p>
                  <p className="text-xs text-[#57534E]">
                    {rec.category} · {rec.totalServings} servings · {rec.contributorCount}{' '}
                    {rec.contributorCount === 1 ? 'contributor' : 'contributors'}
                  </p>
                </div>
                <div className="text-xs font-mono tabular-nums text-[#57534E] flex items-center gap-3">
                  <span className="text-[#1B4332] font-semibold">{rec.likeCount} likes</span>
                  <span>·</span>
                  <span className="text-[#D95D1E] font-semibold">{rec.dislikeCount} dislikes</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

interface AnalyticsProps {
  menuItems: MenuItem[];
  recommendations: PublicRecommendation[];
  publicSettings: PublicSettings;
}

export function VotingAnalyticsTab({
  menuItems,
  recommendations,
  publicSettings,
}: AnalyticsProps) {
  const overallTotal = publicSettings.overallMenuLikes + publicSettings.overallMenuDislikes;
  const approvalPercent = getApprovalPercentage(
    publicSettings.overallMenuLikes,
    publicSettings.overallMenuDislikes,
  );

  const combinedVoteable = [
    ...menuItems.map((m) => ({
      id: m.id,
      name: m.foodName,
      source: 'Decided Menu',
      category: m.category,
      likes: m.likeCount,
      dislikes: m.dislikeCount,
      net: m.likeCount - m.dislikeCount,
    })),
    ...recommendations.map((r) => ({
      id: r.id,
      name: r.foodGroupName,
      source: 'Community Idea',
      category: r.category,
      likes: r.likeCount,
      dislikes: r.dislikeCount,
      net: r.likeCount - r.dislikeCount,
    })),
  ];

  const mostLiked = [...combinedVoteable]
    .sort((a, b) => b.likes - a.likes || b.net - a.net)
    .slice(0, 6);

  const leastLiked = [...combinedVoteable]
    .sort((a, b) => b.dislikes - a.dislikes || a.net - b.net)
    .slice(0, 6);

  const maxDishVote = Math.max(
    1,
    ...menuItems.map((m) => Math.max(m.likeCount, m.dislikeCount)),
  );
  const maxRecVote = Math.max(
    1,
    ...recommendations.map((r) => Math.max(r.likeCount, r.dislikeCount)),
  );

  return (
    <div className="space-y-8">
      <div className="pb-6 border-b border-[#E7E1D8]">
        <h2 className="font-display text-2xl font-bold text-[#1C1917]">Voting Analytics</h2>
        <p className="text-sm text-[#57534E] mt-0.5">
          Compare overall menu sentiment, individual dish performance, and recommendation demand.
        </p>
      </div>

      {/* Overall Menu Approval Chart */}
      <div className="bg-white border border-[#E7E1D8] rounded-xl p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
          <h3 className="text-base font-bold text-[#1C1917]">Overall Menu Approval</h3>
          <span className="font-mono text-lg font-bold text-[#1B4332] tabular-nums">
            {overallTotal > 0 ? `${approvalPercent}%` : 'No votes yet'}
          </span>
        </div>

        <div className="h-4 w-full rounded-full bg-[#F3EDE3] overflow-hidden flex">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${overallTotal > 0 ? (publicSettings.overallMenuLikes / overallTotal) * 100 : 0}%` }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="h-full bg-[#1B4332]"
          />
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${overallTotal > 0 ? (publicSettings.overallMenuDislikes / overallTotal) * 100 : 0}%` }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="h-full bg-[#D95D1E]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-6 mt-3 text-xs text-[#57534E] tabular-nums">
          <span>
            Likes: <strong className="text-[#1B4332]">{publicSettings.overallMenuLikes}</strong>
          </span>
          <span>
            Dislikes:{' '}
            <strong className="text-[#D95D1E]">{publicSettings.overallMenuDislikes}</strong>
          </span>
          <span>
            Total Votes: <strong className="text-[#1C1917]">{overallTotal}</strong>
          </span>
        </div>
      </div>

      {/* Individual Dish Voting Bar Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E7E1D8] rounded-xl p-5 sm:p-6">
          <h3 className="text-base font-bold text-[#1C1917] mb-1">Individual Dish Voting</h3>
          <p className="text-xs text-[#57534E] mb-5">Likes (green) vs dislikes (orange) per decided dish.</p>

          <div className="space-y-3.5">
            {menuItems.map((dish) => (
              <div key={dish.id} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#1C1917] truncate pr-2">{dish.foodName}</span>
                  <span className="font-mono tabular-nums text-[#57534E] shrink-0">
                    +{dish.likeCount} / -{dish.dislikeCount}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 h-2">
                  <div className="bg-[#F3EDE3] rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${(dish.likeCount / maxDishVote) * 100}%` }}
                      transition={{ duration: 0.45, ease: 'easeOut' }}
                      className="h-full bg-[#1B4332] rounded-full"
                    />
                  </div>
                  <div className="bg-[#F3EDE3] rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${(dish.dislikeCount / maxDishVote) * 100}%` }}
                      transition={{ duration: 0.45, ease: 'easeOut' }}
                      className="h-full bg-[#D95D1E] rounded-full"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Recommendation Popularity Chart */}
        <div className="bg-white border border-[#E7E1D8] rounded-xl p-5 sm:p-6">
          <h3 className="text-base font-bold text-[#1C1917] mb-1">Recommendation Popularity</h3>
          <p className="text-xs text-[#57534E] mb-5">Community demand across suggested dishes.</p>

          {recommendations.length === 0 ? (
            <p className="text-sm text-[#57534E] py-8 text-center">
              Recommendation popularity charts will appear once community ideas are submitted.
            </p>
          ) : (
            <div className="space-y-3.5">
              {recommendations.map((rec) => (
                <div key={rec.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#1C1917] truncate pr-2">
                      {rec.foodGroupName}
                    </span>
                    <span className="font-mono tabular-nums text-[#57534E] shrink-0">
                      +{rec.likeCount} / -{rec.dislikeCount}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 h-2">
                    <div className="bg-[#F3EDE3] rounded-full overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${(rec.likeCount / maxRecVote) * 100}%` }}
                        transition={{ duration: 0.45, ease: 'easeOut' }}
                        className="h-full bg-[#1B4332] rounded-full"
                      />
                    </div>
                    <div className="bg-[#F3EDE3] rounded-full overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${(rec.dislikeCount / maxRecVote) * 100}%` }}
                        transition={{ duration: 0.45, ease: 'easeOut' }}
                        className="h-full bg-[#D95D1E] rounded-full"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Most Liked vs Least Liked */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E7E1D8] rounded-xl p-5 sm:p-6">
          <h3 className="text-base font-bold text-[#1C1917] mb-3">Most Liked Items</h3>
          <div className="divide-y divide-[#F0EAE1]">
            {mostLiked.map((item) => (
              <div key={item.id} className="py-2.5 flex items-center justify-between text-sm">
                <div>
                  <p className="font-medium text-[#1C1917]">{item.name}</p>
                  <p className="text-xs text-[#57534E]">
                    {item.category} · {item.source}
                  </p>
                </div>
                <span className="font-mono text-xs font-semibold text-[#1B4332] tabular-nums">
                  {item.likes} likes
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-[#E7E1D8] rounded-xl p-5 sm:p-6">
          <h3 className="text-base font-bold text-[#1C1917] mb-3">Least Liked Items</h3>
          <div className="divide-y divide-[#F0EAE1]">
            {leastLiked.map((item) => (
              <div key={item.id} className="py-2.5 flex items-center justify-between text-sm">
                <div>
                  <p className="font-medium text-[#1C1917]">{item.name}</p>
                  <p className="text-xs text-[#57534E]">
                    {item.category} · {item.source}
                  </p>
                </div>
                <span className="font-mono text-xs font-semibold text-[#D95D1E] tabular-nums">
                  {item.dislikes} dislikes
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
