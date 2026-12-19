import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Lock } from 'lucide-react';
import {
  FOOD_CATEGORIES,
  FoodCategory,
  MenuItem,
  PublicSettings,
  VoteType,
} from '../types/picnic';
import { getApprovalPercentage } from '../services/picnicService';
import { DishVisual } from './DishVisual';
import { VoteControl } from './VoteControl';

interface DecidedMenuSectionProps {
  menuItems: MenuItem[];
  publicSettings: PublicSettings;
  userVotes: Record<string, VoteType>;
  busyTargets: Record<string, boolean>;
  loading: boolean;
  onVoteOverall: (vote: VoteType) => void;
  onVoteDish: (itemId: string, vote: VoteType) => void;
}

type FilterCategory = 'All' | FoodCategory;

export function DecidedMenuSection({
  menuItems,
  publicSettings,
  userVotes,
  busyTargets,
  loading,
  onVoteOverall,
  onVoteDish,
}: DecidedMenuSectionProps) {
  const [selectedCategory, setSelectedCategory] = useState<FilterCategory>('All');
  const votingClosed = publicSettings.votingStatus === 'closed';

  const overallTotal = publicSettings.overallMenuLikes + publicSettings.overallMenuDislikes;
  const approvalPercent = getApprovalPercentage(
    publicSettings.overallMenuLikes,
    publicSettings.overallMenuDislikes,
  );

  const countsByCategory = useMemo(() => {
    const counts: Record<FilterCategory, number> = {
      All: menuItems.length,
      Breakfast: 0,
      Snacks: 0,
      Lunch: 0,
      Desserts: 0,
    };
    for (const item of menuItems) {
      counts[item.category] = (counts[item.category] ?? 0) + 1;
    }
    return counts;
  }, [menuItems]);

  const filteredItems = useMemo(() => {
    const sorted = [...menuItems].sort((a, b) => a.sortOrder - b.sortOrder);
    if (selectedCategory === 'All') return sorted;
    return sorted.filter((item) => item.category === selectedCategory);
  }, [menuItems, selectedCategory]);

  const tabs: FilterCategory[] = ['All', ...FOOD_CATEGORIES];

  return (
    <section id="decided-menu" className="py-12 sm:py-16 border-t border-[#E7E1D8]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        {/* Section Header */}
        <div className="max-w-2xl mb-8">
          <p className="text-xs font-semibold tracking-wide text-[#D95D1E] mb-2">
            Confirmed Picnic Lineup
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#1C1917] tracking-tight text-balance">
            Our Decided Menu
          </h2>
          <p className="text-sm sm:text-base text-[#57534E] mt-2 leading-relaxed">
            These dishes are already planned for the picnic. Let us know what you think of the
            overall menu and vote for your favourite dishes below.
          </p>
        </div>

        {/* Overall Menu Voting Bar (Separate from Individual Dish Voting) */}
        <div className="bg-white border border-[#E7E1D8] rounded-xl p-5 sm:p-6 mb-9 shadow-[0_1px_3px_rgba(28,25,23,0.04)]">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="space-y-3 flex-1">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <h3 className="text-base sm:text-lg font-bold text-[#1C1917]">
                  Overall Menu Sentiment
                </h3>
                {votingClosed && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#D95D1E]">
                    <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                    Voting currently closed
                  </span>
                )}
              </div>

              {/* Clean unboxed metrics */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-[#57534E] tabular-nums">
                <span>
                  <strong className="text-[#1B4332] font-semibold">
                    {publicSettings.overallMenuLikes}
                  </strong>{' '}
                  Likes
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <strong className="text-[#D95D1E] font-semibold">
                    {publicSettings.overallMenuDislikes}
                  </strong>{' '}
                  Dislikes
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <strong className="text-[#1C1917] font-semibold">{overallTotal}</strong> Total
                  Votes
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <strong className="text-[#1B4332] font-semibold">
                    {overallTotal > 0 ? `${approvalPercent}%` : '0%'}
                  </strong>{' '}
                  Approval
                </span>
              </div>

              {/* Animated Approval Progress Bar */}
              <div
                className="w-full max-w-lg h-2 rounded-full bg-[#F3EDE3] overflow-hidden"
                role="progressbar"
                aria-label="Overall menu approval percentage"
                aria-valuenow={approvalPercent}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${overallTotal > 0 ? approvalPercent : 0}%` }}
                  transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                  className="h-full bg-[#1B4332] rounded-full"
                />
              </div>
            </div>

            <div className="flex flex-col items-start lg:items-end gap-2">
              <VoteControl
                itemName="Overall Decided Menu"
                likes={publicSettings.overallMenuLikes}
                dislikes={publicSettings.overallMenuDislikes}
                activeVote={userVotes['overall_menu'] ?? null}
                disabled={votingClosed}
                isBusy={Boolean(busyTargets['overall_menu'])}
                onVote={onVoteOverall}
                size="large"
              />
              <p className="text-xs text-[#57534E]">
                One vote per visitor · You can change your vote anytime
              </p>
            </div>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div
          role="tablist"
          aria-label="Filter decided menu by category"
          className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-7 -mx-1 px-1"
        >
          {tabs.map((tab) => {
            const active = selectedCategory === tab;
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedCategory(tab)}
                className={`px-4 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 min-h-[42px] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D95D1E] ${
                  active
                    ? 'bg-[#1C1917] text-white'
                    : 'bg-[#F3EDE3] text-[#57534E] hover:text-[#1C1917] hover:bg-[#EAE2D6]'
                }`}
              >
                <span>{tab}</span>{' '}
                <span
                  className={`ml-1.5 text-xs tabular-nums ${
                    active ? 'text-white/75' : 'text-[#57534E]/80'
                  }`}
                >
                  {countsByCategory[tab]}
                </span>
              </button>
            );
          })}
        </div>

        {/* Loading Skeletons */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="bg-white border border-[#E7E1D8] rounded-xl overflow-hidden"
              >
                <div className="aspect-[4/3] skeleton-shimmer" />
                <div className="p-5 space-y-3">
                  <div className="h-3 w-20 rounded skeleton-shimmer" />
                  <div className="h-5 w-2/3 rounded skeleton-shimmer" />
                  <div className="h-4 w-full rounded skeleton-shimmer" />
                  <div className="h-10 w-44 rounded skeleton-shimmer" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="bg-white border border-[#E7E1D8] rounded-xl p-10 text-center">
            <p className="text-base font-semibold text-[#1C1917]">No dishes in {selectedCategory} yet</p>
            <p className="text-sm text-[#57534E] mt-1">
              Check another category or suggest a dish for this course below.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredItems.map((item, idx) => (
              <motion.article
                key={item.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.24,
                  delay: Math.min(idx * 0.03, 0.18),
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="group bg-white border border-[#E7E1D8] rounded-xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_8px_24px_rgba(28,25,23,0.06)]"
              >
                <DishVisual
                  foodName={item.foodName}
                  category={item.category}
                  imageUrl={item.imageUrl}
                  illustrationKey={item.illustrationKey}
                  className="aspect-[4/3] w-full"
                />

                <div className="p-5 flex flex-col flex-1">
                  <p className="text-xs font-medium text-[#57534E] mb-1">
                    {item.category} · Decided Menu
                  </p>
                  <h3 className="text-lg font-bold text-[#1C1917] leading-snug mb-1.5">
                    {item.foodName}
                  </h3>
                  {item.description && (
                    <p className="text-sm text-[#57534E] leading-relaxed mb-5 flex-1">
                      {item.description}
                    </p>
                  )}

                  <div className="pt-3 border-t border-[#F0EAE1] flex items-center justify-between gap-2 mt-auto">
                    <VoteControl
                      itemName={item.foodName}
                      likes={item.likeCount}
                      dislikes={item.dislikeCount}
                      activeVote={userVotes[item.id] ?? null}
                      disabled={votingClosed}
                      isBusy={Boolean(busyTargets[item.id])}
                      onVote={(vote) => onVoteDish(item.id, vote)}
                    />
                  </div>
                </div>
              </motion.article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
