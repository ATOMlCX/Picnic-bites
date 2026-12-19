import { useEffect, useState } from 'react';
import { GENERATED_IMAGES } from '../data/initialData';
import { FoodCategory } from '../types/picnic';

interface DishVisualProps {
  foodName: string;
  category: FoodCategory;
  imageUrl?: string;
  illustrationKey?: string;
  className?: string;
}

function isSafeImageUrl(url?: string): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  return (
    trimmed.startsWith('/src/assets/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://')
  );
}

/**
 * Resolves a real editorial food photograph for any menu dish or community
 * recommendation so cards always display authentic photography rather than
 * placeholder drawings.
 */
export function resolveDishPhoto(
  foodName: string,
  category: FoodCategory,
  illustrationKey?: string,
): string {
  const lower = foodName.toLowerCase();

  if (lower.includes('chowmein') || lower.includes('manchurian') || lower.includes('noodle') || lower.includes('pasta')) {
    return GENERATED_IMAGES.chowmeinManchurian;
  }
  if (lower.includes('sandwich') || lower.includes('burger') || lower.includes('wrap') || lower.includes('toast')) {
    return GENERATED_IMAGES.cheeseSandwich;
  }
  if (lower.includes('cake') || lower.includes('pastry') || lower.includes('brownie') || lower.includes('muffin')) {
    return GENERATED_IMAGES.christmasCake;
  }
  if (lower.includes('chip') || lower.includes('fries') || lower.includes('wafer') || lower.includes('namkeen') || lower.includes('samosa')) {
    return GENERATED_IMAGES.chips;
  }
  if (
    lower.includes('drink') ||
    lower.includes('juice') ||
    lower.includes('soda') ||
    lower.includes('lemonade') ||
    lower.includes('shake') ||
    lower.includes('lassi') ||
    lower.includes('cola')
  ) {
    return GENERATED_IMAGES.coldDrinks;
  }
  if (lower.includes('biryani') || lower.includes('pulao') || lower.includes('rice')) {
    return GENERATED_IMAGES.vegBiryani;
  }
  if (lower.includes('chole') || lower.includes('bhature') || lower.includes('puri') || lower.includes('poori')) {
    return GENERATED_IMAGES.choleBhature;
  }
  if (lower.includes('paneer') || lower.includes('butter masala') || lower.includes('dal') || lower.includes('curry')) {
    return GENERATED_IMAGES.paneerButterMasala;
  }
  if (lower.includes('mushroom') || lower.includes('sabzi')) {
    return GENERATED_IMAGES.mushroomMasala;
  }
  if (lower.includes('chutney') || lower.includes('raita') || lower.includes('mint') || lower.includes('coriander')) {
    return GENERATED_IMAGES.greenChutney;
  }
  if (
    lower.includes('gulab') ||
    lower.includes('jamun') ||
    lower.includes('halwa') ||
    lower.includes('kheer') ||
    lower.includes('ladoo') ||
    lower.includes('barfi') ||
    lower.includes('sweet') ||
    lower.includes('ice cream')
  ) {
    return GENERATED_IMAGES.gulabJamun;
  }

  switch (illustrationKey) {
    case 'noodles':
      return GENERATED_IMAGES.chowmeinManchurian;
    case 'sandwich':
      return GENERATED_IMAGES.cheeseSandwich;
    case 'cake':
      return GENERATED_IMAGES.christmasCake;
    case 'chips':
      return GENERATED_IMAGES.chips;
    case 'drinks':
      return GENERATED_IMAGES.coldDrinks;
    case 'biryani':
      return GENERATED_IMAGES.vegBiryani;
    case 'chole':
      return GENERATED_IMAGES.choleBhature;
    case 'paneer':
      return GENERATED_IMAGES.paneerButterMasala;
    case 'mushroom':
      return GENERATED_IMAGES.mushroomMasala;
    case 'chutney':
      return GENERATED_IMAGES.greenChutney;
    case 'gulab_jamun':
      return GENERATED_IMAGES.gulabJamun;
    default:
      break;
  }

  switch (category) {
    case 'Breakfast':
      return GENERATED_IMAGES.cheeseSandwich;
    case 'Snacks':
      return GENERATED_IMAGES.chips;
    case 'Lunch':
      return GENERATED_IMAGES.heroPicnicSpread;
    case 'Desserts':
      return GENERATED_IMAGES.gulabJamun;
  }
}

export function DishVisual({
  foodName,
  category,
  imageUrl,
  illustrationKey,
  className = '',
}: DishVisualProps) {
  const fallbackPhoto = resolveDishPhoto(foodName, category, illustrationKey);
  const preferredSrc = isSafeImageUrl(imageUrl) ? imageUrl!.trim() : fallbackPhoto;
  const [src, setSrc] = useState(preferredSrc);

  useEffect(() => {
    setSrc(preferredSrc);
  }, [preferredSrc]);

  return (
    <div className={`relative overflow-hidden bg-[#F3EDE3] ${className}`}>
      <img
        src={src}
        alt={`${foodName} — ${category}`}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => {
          if (src !== fallbackPhoto) {
            setSrc(fallbackPhoto);
          } else if (src !== GENERATED_IMAGES.heroPicnicSpread) {
            setSrc(GENERATED_IMAGES.heroPicnicSpread);
          }
        }}
        className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
      />
    </div>
  );
}
