import { motion, AnimatePresence } from 'motion/react';
import { ThumbsDown, ThumbsUp } from 'lucide-react';
import { VoteType } from '../types/picnic';

interface VoteControlProps {
  itemName: string;
  likes: number;
  dislikes: number;
  activeVote: VoteType | null;
  disabled?: boolean;
  isBusy?: boolean;
  onVote: (vote: VoteType) => void;
  size?: 'compact' | 'large';
}

function AnimatedCounter({ value }: { value: number }) {
  return (
    <span className="inline-flex overflow-hidden h-5 items-center tabular-nums font-mono text-xs font-semibold">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={value}
          initial={{ y: -8, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 8, opacity: 0 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

export function VoteControl({
  itemName,
  likes,
  dislikes,
  activeVote,
  disabled = false,
  isBusy = false,
  onVote,
  size = 'compact',
}: VoteControlProps) {
  const isLarge = size === 'large';

  return (
    <div className={`flex items-center ${isLarge ? 'gap-3' : 'gap-2'}`}>
      <motion.button
        type="button"
        whileTap={disabled || isBusy ? undefined : { scale: 0.94 }}
        disabled={disabled || isBusy}
        aria-pressed={activeVote === 'like'}
        aria-label={`Like ${itemName}`}
        onClick={() => onVote('like')}
        className={`inline-flex items-center justify-center gap-2 rounded-lg border font-medium transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4332] ${
          isLarge ? 'px-5 py-3 text-sm min-h-[46px]' : 'px-3.5 py-2 text-xs min-h-[40px]'
        } ${
          activeVote === 'like'
            ? 'bg-[#1B4332] text-white border-[#1B4332]'
            : 'bg-white text-[#1C1917] border-[#E7E1D8] hover:border-[#1B4332]/50 hover:bg-[#EAF3EE]/60'
        } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
      >
        <ThumbsUp
          className={`${isLarge ? 'w-4 h-4' : 'w-3.5 h-3.5'} transition-transform duration-150 ${
            activeVote === 'like' ? 'scale-110' : ''
          }`}
          aria-hidden="true"
        />
        <span>{isLarge ? 'Like the Menu' : 'Like'}</span>
        <AnimatedCounter value={likes} />
      </motion.button>

      <motion.button
        type="button"
        whileTap={disabled || isBusy ? undefined : { scale: 0.94 }}
        disabled={disabled || isBusy}
        aria-pressed={activeVote === 'dislike'}
        aria-label={`Dislike ${itemName}`}
        onClick={() => onVote('dislike')}
        className={`inline-flex items-center justify-center gap-2 rounded-lg border font-medium transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D95D1E] ${
          isLarge ? 'px-5 py-3 text-sm min-h-[46px]' : 'px-3.5 py-2 text-xs min-h-[40px]'
        } ${
          activeVote === 'dislike'
            ? 'bg-[#D95D1E] text-white border-[#D95D1E]'
            : 'bg-white text-[#57534E] border-[#E7E1D8] hover:border-[#D95D1E]/50 hover:text-[#1C1917] hover:bg-[#D95D1E]/5'
        } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
      >
        <ThumbsDown
          className={`${isLarge ? 'w-4 h-4' : 'w-3.5 h-3.5'} transition-transform duration-150 ${
            activeVote === 'dislike' ? 'scale-110' : ''
          }`}
          aria-hidden="true"
        />
        <span>{isLarge ? 'Dislike the Menu' : 'Dislike'}</span>
        <AnimatedCounter value={dislikes} />
      </motion.button>
    </div>
  );
}
