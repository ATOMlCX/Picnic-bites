import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Lock, Menu, X } from 'lucide-react';

interface NavbarProps {
  isAdmin: boolean;
  onOpenSuggest: () => void;
  onOpenOrganiser: () => void;
}

export function Navbar({ isAdmin, onOpenSuggest, onOpenOrganiser }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 bg-[#FAF7F2]/95 backdrop-blur-sm border-b border-[#E7E1D8] no-print">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href="#top"
          className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#1C1917] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D95D1E]"
        >
          PicnicBites
        </a>

        {/* Zone 2: Clean Single-Line Nav Links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#57534E]"
        >
          <a
            href="#decided-menu"
            className="hover:text-[#1C1917] transition-colors py-1 whitespace-nowrap shrink-0"
          >
            Decided Menu
          </a>
          <a
            href="#food-ideas"
            className="hover:text-[#1C1917] transition-colors py-1 whitespace-nowrap shrink-0"
          >
            Food Ideas
          </a>
          <button
            type="button"
            onClick={onOpenSuggest}
            className="hover:text-[#D95D1E] transition-colors py-1 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Suggest Food
          </button>
        </nav>

        {/* Zone 3: Discreet Organiser Login Button + Mobile Toggle */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenOrganiser}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium text-[#57534E] hover:text-[#1C1917] border border-[#E7E1D8] hover:border-[#1C1917]/25 bg-white/80 hover:bg-white transition-colors whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4332]"
          >
            <Lock className="w-3.5 h-3.5 text-[#1B4332]" aria-hidden="true" />
            <span>{isAdmin ? 'Organiser Dashboard' : 'Organiser Login'}</span>
          </button>

          <button
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border border-[#E7E1D8] bg-white text-[#1C1917] hover:bg-[#F3EDE3] transition-colors"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.nav
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            aria-label="Mobile navigation"
            className="md:hidden border-t border-[#E7E1D8] bg-[#FAF7F2] px-4 py-3 space-y-1 shadow-sm"
          >
            <a
              href="#decided-menu"
              onClick={() => setMobileOpen(false)}
              className="flex items-center min-h-[46px] px-3 rounded-lg text-base font-medium text-[#1C1917] hover:bg-[#F3EDE3]"
            >
              Our Decided Menu
            </a>
            <a
              href="#food-ideas"
              onClick={() => setMobileOpen(false)}
              className="flex items-center min-h-[46px] px-3 rounded-lg text-base font-medium text-[#1C1917] hover:bg-[#F3EDE3]"
            >
              Your Food Ideas
            </a>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenSuggest();
              }}
              className="w-full text-left flex items-center min-h-[46px] px-3 rounded-lg text-base font-semibold text-[#D95D1E] hover:bg-[#D95D1E]/10"
            >
              Suggest a Food Item
            </button>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
