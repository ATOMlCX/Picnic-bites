import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Plus, Utensils } from 'lucide-react';
import {
  FOOD_CATEGORIES,
  FoodCategory,
  PublicRecommendation,
  VoteType,
} from '../types/picnic';
import { DishVisual } from './DishVisual';
import { VoteControl } from './VoteControl';

interface CommunityIdeasSectionProps {
  recommendations: PublicRecommendation[];
  votingClosed: boolean;
  userVotes: Record<string, VoteType>;
  busyTargets: Record<string, boolean>;
  loading: boolean;
  onVoteRecommendation: (recId: string, vote: VoteType) => void;
  onSuggestFood: () => void;
}

type FilterCategory = 'All' | FoodCategory;

export function CommunityIdeasSection({
  recommendations,
  votingClosed,
  userVotes,
  busyTargets,
  loading,
  onVoteRecommendation,
  onSuggestFood,
}: CommunityIdeasSectionProps) {
  const [selectedCategory, setSelectedCategory] = useState<FilterCategory>('All');

  const visibleRecommendations = useMemo(
    () => recommendations.filter((r) => r.visibilityStatus === 'visible'),
    [recommendations],
  );

  const countsByCategory = useMemo(() => {
    const counts: Record<FilterCategory, number> = {
      All: visibleRecommendations.length,
      Breakfast: 0,
      Snacks: 0,
      Lunch: 0,
      Desserts: 0,
    };
    for (const r of visibleRecommendations) {
      counts[r.category] = (counts[r.category] ?? 0) + 1;
    }
    return counts;
  }, [visibleRecommendations]);

  const filtered = useMemo(() => {
    const base =
      selectedCategory === 'All'
        ? visibleRecommendations
        : visibleRecommendations.filter((r) => r.category === selectedCategory);
    return [...base].sort((a, b) => b.likeCount - a.likeCount || b.totalServings - a.totalServings);
  }, [visibleRecommendations, selectedCategory]);

  const tabs: FilterCategory[] = ['All', ...FOOD_CATEGORIES];

  return (
    <section id="food-ideas" className="py-12 sm:py-16 border-t border-[#E7E1D8] bg-[#F5F0E7]/55">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-wide text-[#1B4332] mb-2">
              Shared by Students &amp; Parents
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#1C1917] tracking-tight text-balance">
              Your Food Ideas
            </h2>
            <p className="text-sm sm:text-base text-[#57534E] mt-2 leading-relaxed">
              Browse dishes suggested by fellow families and vote on what you would love to see at
              the picnic. Contributor names always stay private.
            </p>
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={onSuggestFood}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#D95D1E] text-white text-sm font-semibold hover:bg-[#B94B14] transition-colors shadow-sm min-h-[46px] whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Suggest a Dish</span>
          </motion.button>
        </div>

        {/* Category Switcher */}
        <div
          role="tablist"
          aria-label="Filter community food ideas by category"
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
                className={`px-4 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 min-h-[42px] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4332] ${
                  active
                    ? 'bg-[#1B4332] text-white'
                    : 'bg-white text-[#57534E] border border-[#E7E1D8] hover:text-[#1C1917]'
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

        {/* Content */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className="bg-white border border-[#E7E1D8] rounded-xl overflow-hidden"
              >
                <div className="aspect-[4/3] skeleton-shimmer" />
                <div className="p-5 space-y-3">
                  <div className="h-3 w-36 rounded skeleton-shimmer" />
                  <div className="h-5 w-1/2 rounded skeleton-shimmer" />
                  <div className="h-4 w-3/4 rounded skeleton-shimmer" />
                </div>
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white border border-[#E7E1D8] rounded-xl p-10 sm:p-12 text-center max-w-xl mx-auto">
            <div className="w-12 h-12 rounded-xl bg-[#EAF3EE] text-[#1B4332] flex items-center justify-center mx-auto mb-4">
              <Utensils className="w-6 h-6" aria-hidden="true" />
            </div>
            <h3 className="font-display text-xl font-bold text-[#1C1917] mb-2">
              {selectedCategory === 'All'
                ? 'No community food ideas yet'
                : `No ${selectedCategory.toLowerCase()} suggestions yet`}
            </h3>
            <p className="text-sm text-[#57534E] leading-relaxed mb-6">
              Have a homemade favourite you can prepare for the group? Share your idea and let
              everyone vote on it.
            </p>
            <button
              type="button"
              onClick={onSuggestFood}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#1B4332] text-white text-sm font-semibold hover:bg-[#133124] transition-colors min-h-[44px] cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Share the First Food Idea</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((rec, idx) => (
              <motion.article
                key={rec.id}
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
                  foodName={rec.foodGroupName}
                  category={rec.category}
                  imageUrl={rec.imageUrl}
                  illustrationKey={rec.illustrationKey}
                  className="aspect-[4/3] w-full"
                />

                <div className="p-5 flex flex-col flex-1">
                  {/* Privacy-safe attribution: NEVER displays student/parent names */}
                  <p className="text-xs font-medium text-[#1B4332] mb-1">
                    {rec.category} · Community Contribution
                  </p>
                  <h3 className="text-lg font-bold text-[#1C1917] leading-snug mb-2">
                    {rec.foodGroupName}
                  </h3>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-[#57534E] tabular-nums mb-5">
                    <span>
                      Est. <strong className="text-[#1C1917]">{rec.totalServings}</strong> servings
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      <strong className="text-[#1C1917]">{rec.contributorCount}</strong>{' '}
                      {rec.contributorCount === 1 ? 'contributor' : 'contributors'}
                    </span>
                  </div>

                  <div className="pt-3 border-t border-[#F0EAE1] mt-auto">
                    <VoteControl
                      itemName={rec.foodGroupName}
                      likes={rec.likeCount}
                      dislikes={rec.dislikeCount}
                      activeVote={userVotes[rec.id] ?? null}
                      disabled={votingClosed}
                      isBusy={Boolean(busyTargets[rec.id])}
                      onVote={(vote) => onVoteRecommendation(rec.id, vote)}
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
