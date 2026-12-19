import { motion } from 'motion/react';
import { ArrowDown, Plus } from 'lucide-react';
import { GENERATED_IMAGES } from '../data/initialData';

interface HeroSectionProps {
  decidedCount: number;
  recommendationsCount: number;
  approvalPercent: number;
  totalVotes: number;
  onSuggestFood: () => void;
}

export function HeroSection({
  decidedCount,
  recommendationsCount,
  approvalPercent,
  totalVotes,
  onSuggestFood,
}: HeroSectionProps) {
  return (
    <section id="top" className="relative overflow-hidden pt-8 pb-12 sm:pt-12 sm:pb-16">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        {/* Balanced 2-Column Editorial Hero */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 flex flex-col justify-center py-2"
          >
            <p className="text-xs sm:text-sm font-medium text-[#1B4332] tracking-wide mb-4">
              Tuition Group Picnic · Collaborative Menu Planning
            </p>

            <h1 className="font-display font-bold text-[#1C1917] tracking-tight leading-[1.08] text-balance text-[clamp(2.25rem,4.3vw,3.65rem)] mb-5">
              Let&apos;s Make This Picnic Delicious!
            </h1>

            <p className="text-base sm:text-lg text-[#57534E] leading-relaxed max-w-xl mb-8">
              Explore the menu, share your food ideas and help us plan an amazing picnic together.
            </p>

            <div className="flex flex-wrap items-center gap-3.5">
              <motion.a
                whileTap={{ scale: 0.97 }}
                href="#decided-menu"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg bg-[#D95D1E] text-white text-sm sm:text-base font-semibold hover:bg-[#B94B14] transition-colors shadow-sm min-h-[48px] whitespace-nowrap"
              >
                <span>Explore Menu</span>
                <ArrowDown className="w-4 h-4" aria-hidden="true" />
              </motion.a>

              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={onSuggestFood}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg bg-[#1B4332] text-white text-sm sm:text-base font-semibold hover:bg-[#133124] transition-colors min-h-[48px] whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Suggest Food</span>
              </motion.button>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.55, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 relative"
          >
            {/* Subtle decorative editorial framing behind hero photo */}
            <div
              aria-hidden="true"
              className="hidden sm:block absolute -top-3 -right-3 w-24 h-24 rounded-tr-2xl border-t-2 border-r-2 border-[#D95D1E]/30 pointer-events-none"
            />
            <div
              aria-hidden="true"
              className="hidden sm:block absolute -bottom-3 -left-3 w-24 h-24 rounded-bl-2xl border-b-2 border-l-2 border-[#1B4332]/25 pointer-events-none"
            />

            <div className="relative w-full h-full min-h-[260px] sm:min-h-[340px] lg:min-h-[390px] rounded-2xl overflow-hidden bg-[#EFE9DF] shadow-md">
              <img
                src={GENERATED_IMAGES.heroPicnicSpread}
                alt="Sunlit Indian family picnic spread on a woven linen blanket with Veg Biryani, Paneer Butter Masala, Chole Bhature, Cheese Sandwiches, and Gulab Jamun"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/55 via-black/20 to-transparent pointer-events-none" />
              <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between text-white/95 text-xs sm:text-sm font-medium">
                <span>Breakfast · Snacks · Lunch · Desserts</span>
                <span className="tabular-nums">{decidedCount} Decided Dishes</span>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Full-Width 4-Column Voting & Planning Summary Strip */}
        <div className="mt-10 pt-7 border-t border-[#E7E1D8] grid grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
          <div>
            <p className="text-xs font-medium text-[#57534E] mb-1">Decided Menu</p>
            <p className="font-display text-2xl sm:text-3xl font-bold text-[#1C1917] tabular-nums">
              {decidedCount}
            </p>
            <p className="text-xs text-[#57534E] mt-0.5">Curated dishes across 4 courses</p>
          </div>
          <div>
            <p className="text-xs font-medium text-[#57534E] mb-1">Community Ideas</p>
            <p className="font-display text-2xl sm:text-3xl font-bold text-[#1C1917] tabular-nums">
              {recommendationsCount}
            </p>
            <p className="text-xs text-[#57534E] mt-0.5">Student &amp; parent food groups</p>
          </div>
          <div>
            <p className="text-xs font-medium text-[#57534E] mb-1">Menu Approval</p>
            <p className="font-display text-2xl sm:text-3xl font-bold text-[#1B4332] tabular-nums">
              {totalVotes > 0 ? `${approvalPercent}%` : '—'}
            </p>
            <p className="text-xs text-[#57534E] mt-0.5">
              {totalVotes > 0 ? 'Overall menu approval rate' : 'Be the first to vote below'}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-[#57534E] mb-1">Total Votes Cast</p>
            <p className="font-display text-2xl sm:text-3xl font-bold text-[#D95D1E] tabular-nums">
              {totalVotes}
            </p>
            <p className="text-xs text-[#57534E] mt-0.5">Overall &amp; dish votes combined</p>
          </div>
        </div>
      </div>
    </section>
  );
}
