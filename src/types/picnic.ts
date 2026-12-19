export type FoodCategory = 'Breakfast' | 'Snacks' | 'Lunch' | 'Desserts';

export const FOOD_CATEGORIES: readonly FoodCategory[] = [
  'Breakfast',
  'Snacks',
  'Lunch',
  'Desserts',
] as const;

export const VALIDATION_LIMITS = {
  maxNameLength: 80,
  maxDescriptionLength: 240,
  maxNotesLength: 300,
  maxImageUrlLength: 300,
  maxQuantity: 500,
  minQuantity: 1,
  maxAttendance: 2000,
  idPattern: /^[a-zA-Z0-9_-]{1,128}$/,
} as const;

export type VoteType = 'like' | 'dislike';
export type VoteTargetType = 'overall_menu' | 'menu_item' | 'recommendation';
export type VotingStatus = 'open' | 'closed';
export type VisibilityStatus = 'visible' | 'hidden';
export type ConfirmationStatus = 'pending' | 'confirmed';
export type FinalMenuConfirmationStatus = 'planned' | 'confirmed';

export interface MenuItem {
  id: string;
  foodName: string;
  category: FoodCategory;
  description: string;
  imageUrl: string;
  illustrationKey: string;
  isActive: boolean;
  likeCount: number;
  dislikeCount: number;
  sortOrder: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PublicRecommendation {
  id: string;
  foodGroupName: string;
  normalizedKey: string;
  category: FoodCategory;
  totalServings: number;
  contributorCount: number;
  likeCount: number;
  dislikeCount: number;
  visibilityStatus: VisibilityStatus;
  imageUrl: string;
  illustrationKey: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PrivateContribution {
  id: string;
  studentName: string;
  parentName: string;
  originalFoodName: string;
  category: FoodCategory;
  quantity: number;
  notes: string;
  foodGroupId: string;
  confirmationStatus: ConfirmationStatus;
  submissionTimestamp?: unknown;
}

export interface VoteRecord {
  id: string;
  voterUid: string;
  targetId: string;
  targetType: VoteTargetType;
  voteType: VoteType;
  updatedAt?: unknown;
}

export interface PublicSettings {
  votingStatus: VotingStatus;
  overallMenuLikes: number;
  overallMenuDislikes: number;
  seeded: boolean;
  updatedAt?: unknown;
}

export interface OrganiserSettings {
  expectedAttendance: number;
  votingStatus: VotingStatus;
  picnicTitle: string;
  picnicDate: string;
  picnicLocation: string;
  updatedAt?: unknown;
}

export interface FinalMenuItem {
  id: string;
  sourceType: 'decided_menu' | 'recommendation';
  sourceId: string;
  foodGroupId: string;
  foodName: string;
  category: FoodCategory;
  plannedQuantity: number;
  confirmationStatus: FinalMenuConfirmationStatus;
  updatedAt?: unknown;
}

export interface EssentialArrangement {
  id: string;
  itemName: string;
  isCompleted: boolean;
  notes: string;
  sortOrder: number;
  updatedAt?: unknown;
}

export interface SubmissionFoodDraft {
  id: string;
  foodName: string;
  category: FoodCategory;
  quantity: string;
  notes: string;
}

export interface GroupingSuggestion {
  primaryId: string;
  primaryName: string;
  secondaryId: string;
  secondaryName: string;
  category: FoodCategory;
  similarityScore: number;
  reason: string;
}

export type CoverageStatus = 'sufficient' | 'slightly_insufficient' | 'significantly_insufficient';

export interface ItemCoverage {
  itemId: string;
  foodName: string;
  category: FoodCategory;
  plannedQuantity: number;
  benchmarkPerItem: number;
  coveragePercent: number;
  status: CoverageStatus;
  contributorCount: number;
}

export interface CategoryCoverage {
  category: FoodCategory;
  itemCount: number;
  totalServings: number;
  contributorCount: number;
  coveragePercent: number;
  status: CoverageStatus;
}
