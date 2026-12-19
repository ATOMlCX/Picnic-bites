import type { FoodCategory, GroupingSuggestion, PublicRecommendation } from '../types/picnic.ts';

/**
 * Phonetic and spelling normalizations common in Indian & English food names.
 * Purely deterministic — requires zero external or paid AI calls.
 */
const TOKEN_SYNONYMS: Record<string, string> = {
  poori: 'puri',
  pooris: 'puri',
  puris: 'puri',
  chhole: 'chole',
  chholay: 'chole',
  choley: 'chole',
  bhatura: 'bhature',
  bhaturas: 'bhature',
  bhatoora: 'bhature',
  bhatoore: 'bhature',
  biriyani: 'biryani',
  briyani: 'biryani',
  pulav: 'pulao',
  pilaf: 'pulao',
  pulaav: 'pulao',
  panir: 'paneer',
  jilebi: 'jalebi',
  jalebis: 'jalebi',
  laddu: 'ladoo',
  laddoo: 'ladoo',
  ladoos: 'ladoo',
  laddus: 'ladoo',
  dokla: 'dhokla',
  dhoklas: 'dhokla',
  wada: 'vada',
  vadas: 'vada',
  wadas: 'vada',
  paav: 'pav',
  bhajji: 'bhaji',
  bhajia: 'pakora',
  pakoda: 'pakora',
  pakodas: 'pakora',
  pakoras: 'pakora',
  samose: 'samosa',
  samosas: 'samosa',
  kachoris: 'kachori',
  kachauri: 'kachori',
  paratha: 'paratha',
  parantha: 'paratha',
  parathas: 'paratha',
  paranthas: 'paratha',
  rotis: 'roti',
  chapatis: 'chapati',
  chappati: 'chapati',
  sandwiches: 'sandwich',
  burgers: 'burger',
  cakes: 'cake',
  pastries: 'pastry',
  brownies: 'brownie',
  cupcakes: 'cupcake',
  cookies: 'cookie',
  biscuits: 'biscuit',
  momos: 'momo',
  cutlets: 'cutlet',
  rolls: 'roll',
  wraps: 'wrap',
  noodles: 'noodle',
  chowmin: 'chowmein',
  chaumin: 'chowmein',
  manchurians: 'manchurian',
  gulabjamun: 'gulab jamun',
  gulabjamuns: 'gulab jamun',
  rasgullas: 'rasgulla',
  rosogolla: 'rasgulla',
  rasmalais: 'rasmalai',
  halwa: 'halwa',
  halva: 'halwa',
  kheers: 'kheer',
  payasam: 'kheer',
  icecream: 'ice cream',
  colddrink: 'cold drink',
  colddrinks: 'cold drink',
  softdrink: 'cold drink',
  softdrinks: 'cold drink',
  juices: 'juice',
  fruits: 'fruit',
  salads: 'salad',
  chaat: 'chaat',
  chat: 'chaat',
  veggie: 'veg',
  vegetable: 'veg',
  vegetables: 'veg',
  vegetarian: 'veg',
  aloo: 'aloo',
  alu: 'aloo',
  potato: 'aloo',
  potatoes: 'aloo',
  gobi: 'gobi',
  gobhi: 'gobi',
  cauliflower: 'gobi',
  matar: 'matar',
  mutter: 'matar',
  peas: 'matar',
  chutney: 'chutney',
  chatni: 'chutney',
};

/**
 * Distinct variant qualifiers that MUST NEVER be merged across different values.
 * Example: "Veg Sandwich" vs "Chicken Sandwich", "Chocolate Cake" vs "Vanilla Cake".
 */
const DISTINCT_QUALIFIERS = new Set<string>([
  // Dietary / primary ingredients
  'veg',
  'chicken',
  'egg',
  'mutton',
  'fish',
  'prawn',
  'paneer',
  'cheese',
  'corn',
  'mushroom',
  'aloo',
  'gobi',
  'matar',
  'palak',
  'spinach',
  'dal',
  'soya',
  'chana',
  'rajma',
  'mix',
  'mixed',
  // Flavors / sweets / fruits
  'chocolate',
  'choco',
  'vanilla',
  'strawberry',
  'butterscotch',
  'pineapple',
  'mango',
  'orange',
  'lemon',
  'lime',
  'mint',
  'pudina',
  'coconut',
  'banana',
  'apple',
  'berry',
  'blueberry',
  'coffee',
  'caramel',
  'pistachio',
  'pista',
  'badam',
  'almond',
  'kaju',
  'cashew',
  'kesar',
  'saffron',
  'rose',
  'plum',
  'christmas',
  'blackforest',
  'redvelvet',
  'oreo',
  'kitkat',
  'fruit',
  'dryfruit',
  // Styles / preparations / sauces
  'white',
  'red',
  'green',
  'pink',
  'hakka',
  'schezwan',
  'tandoori',
  'grilled',
  'fried',
  'steamed',
  'baked',
  'dry',
  'gravy',
  'sweet',
  'spicy',
  'hot',
  'cold',
  'iced',
  'butter',
  'garlic',
  'peri',
  'mayo',
  'club',
  'masala',
  'plain',
  'salted',
  'stuffed',
]);

const STOP_WORDS = new Set(['and', 'with', 'of', 'the', 'for', 'in', 'homemade', 'home', 'made', 'fresh', 'special']);

function stemSimplePlural(token: string): string {
  if (token.length <= 3) return token;
  if (token.endsWith('ies') && token.length > 4) {
    return token.slice(0, -3) + 'y';
  }
  if (token.endsWith('es') && (token.endsWith('ches') || token.endsWith('shes') || token.endsWith('xes') || token.endsWith('ses'))) {
    return token.slice(0, -2);
  }
  if (token.endsWith('s') && !token.endsWith('ss') && !token.endsWith('us') && !token.endsWith('is')) {
    return token.slice(0, -1);
  }
  return token;
}

export function tokenizeFoodName(rawName: string): string[] {
  const cleaned = rawName
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return [];

  // Handle compound known phrases before splitting
  const phraseNormalized = cleaned
    .replace(/\bgulab\s*jamuns?\b/g, 'gulab jamun')
    .replace(/\bice\s*creams?\b/g, 'ice cream')
    .replace(/\bcold\s*drinks?\b/g, 'cold drink')
    .replace(/\bblack\s*forest\b/g, 'blackforest')
    .replace(/\bred\s*velvet\b/g, 'redvelvet')
    .replace(/\bdry\s*fruits?\b/g, 'dryfruit');

  const rawTokens = phraseNormalized.split(' ').filter(Boolean);
  const result: string[] = [];

  for (const raw of rawTokens) {
    if (STOP_WORDS.has(raw)) continue;
    const direct = TOKEN_SYNONYMS[raw];
    if (direct) {
      result.push(...direct.split(' '));
      continue;
    }
    const stemmed = stemSimplePlural(raw);
    const mapped = TOKEN_SYNONYMS[stemmed] ?? stemmed;
    result.push(...mapped.split(' '));
  }

  return result;
}

export function normalizeFoodKey(rawName: string): string {
  const tokens = tokenizeFoodName(rawName);
  if (tokens.length === 0) return '';
  return tokens.join(' ');
}

export function normalizeCompactKey(rawName: string): string {
  return tokenizeFoodName(rawName).join('');
}

export function toDisplayFoodName(rawName: string): string {
  const trimmed = rawName.trim().replace(/\s+/g, ' ');
  if (!trimmed) return '';
  return trimmed
    .split(' ')
    .map((word) => {
      if (word === '&') return '&';
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(' ');
}

export function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);

  for (let j = 0; j <= b.length; j++) prev[j] = j;

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }

  return prev[b.length];
}

function extractQualifiers(tokens: string[]): Set<string> {
  const qualifiers = new Set<string>();
  for (const token of tokens) {
    if (DISTINCT_QUALIFIERS.has(token)) {
      qualifiers.add(token);
    }
  }
  return qualifiers;
}

/**
 * Returns false if the two food names carry conflicting flavor, ingredient,
 * dietary, or preparation qualifiers (e.g., Veg Sandwich vs Chicken Sandwich,
 * Chocolate Cake vs Vanilla Cake).
 */
export function areFoodNamesCompatible(nameA: string, nameB: string): boolean {
  const tokensA = tokenizeFoodName(nameA);
  const tokensB = tokenizeFoodName(nameB);
  if (tokensA.length === 0 || tokensB.length === 0) return false;

  const qualA = extractQualifiers(tokensA);
  const qualB = extractQualifiers(tokensB);

  // If either side specifies a distinct qualifier that the other side lacks,
  // treat them as distinct variants (prevents merging "Veg Sandwich" with "Chicken Sandwich"
  // or "Chocolate Cake" with "Cake" or "Vanilla Cake").
  for (const q of qualA) {
    if (!qualB.has(q)) return false;
  }
  for (const q of qualB) {
    if (!qualA.has(q)) return false;
  }

  return true;
}

export function calculateFoodSimilarity(nameA: string, nameB: string): number {
  if (!areFoodNamesCompatible(nameA, nameB)) return 0;

  const normA = normalizeFoodKey(nameA);
  const normB = normalizeFoodKey(nameB);
  if (!normA || !normB) return 0;
  if (normA === normB) return 1;

  const compactA = normalizeCompactKey(nameA);
  const compactB = normalizeCompactKey(nameB);
  if (compactA === compactB) return 0.98;

  // Check sorted token equality (e.g., "Pasta White Sauce" vs "White Sauce Pasta")
  const sortedA = [...tokenizeFoodName(nameA)].sort().join(' ');
  const sortedB = [...tokenizeFoodName(nameB)].sort().join(' ');
  if (sortedA === sortedB) return 0.96;

  // Compact Levenshtein similarity for minor typos / transliterations
  const maxLen = Math.max(compactA.length, compactB.length);
  const dist = levenshteinDistance(compactA, compactB);
  const charSimilarity = 1 - dist / maxLen;

  // Token overlap (Jaccard)
  const setA = new Set(tokenizeFoodName(nameA));
  const setB = new Set(tokenizeFoodName(nameB));
  let intersection = 0;
  for (const t of setA) {
    if (setB.has(t)) intersection++;
  }
  const union = new Set([...setA, ...setB]).size;
  const jaccard = union > 0 ? intersection / union : 0;

  return Math.max(charSimilarity, jaccard * 0.92);
}

/**
 * Automatically matches a newly submitted food item to an existing public recommendation group
 * ONLY when category matches, variants are compatible, and similarity is very high (>= 0.88).
 */
export function findAutoMatchGroup(
  foodName: string,
  category: FoodCategory,
  existingGroups: PublicRecommendation[],
): PublicRecommendation | null {
  let bestMatch: PublicRecommendation | null = null;
  let bestScore = 0;

  for (const group of existingGroups) {
    if (group.category !== category) continue;
    if (group.visibilityStatus !== 'visible') continue;

    const score = calculateFoodSimilarity(foodName, group.foodGroupName);
    if (score >= 0.88 && score > bestScore) {
      bestScore = score;
      bestMatch = group;
    }
  }

  return bestMatch;
}

/**
 * Suggests potential manual merges for organisers (similarity between 0.68 and 0.99)
 * while respecting distinct flavor/ingredient boundaries.
 */
export function suggestPossibleGroupings(groups: PublicRecommendation[]): GroupingSuggestion[] {
  const suggestions: GroupingSuggestion[] = [];
  const seenPairs = new Set<string>();

  for (let i = 0; i < groups.length; i++) {
    for (let j = i + 1; j < groups.length; j++) {
      const a = groups[i];
      const b = groups[j];
      if (a.category !== b.category) continue;

      const pairKey = [a.id, b.id].sort().join('::');
      if (seenPairs.has(pairKey)) continue;

      const score = calculateFoodSimilarity(a.foodGroupName, b.foodGroupName);
      if (score >= 0.68) {
        seenPairs.add(pairKey);
        const primary = a.totalServings >= b.totalServings ? a : b;
        const secondary = primary.id === a.id ? b : a;
        const reason =
          score >= 0.95
            ? 'Same dish with spacing or spelling variation'
            : 'Close spelling match within the same category';

        suggestions.push({
          primaryId: primary.id,
          primaryName: primary.foodGroupName,
          secondaryId: secondary.id,
          secondaryName: secondary.foodGroupName,
          category: a.category,
          similarityScore: Math.round(score * 100),
          reason,
        });
      }
    }
  }

  return suggestions.sort((a, b) => b.similarityScore - a.similarityScore);
}

export function makeFoodGroupId(foodName: string, category: FoodCategory): string {
  const slug = normalizeFoodKey(foodName)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const catSlug = category.toLowerCase();
  const suffix = Math.random().toString(36).slice(2, 7);
  return `rec-${catSlug}-${slug || 'dish'}-${suffix}`;
}
