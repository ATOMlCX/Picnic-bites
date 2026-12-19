import type {
  EssentialArrangement,
  FinalMenuConfirmationStatus,
  FinalMenuItem,
  FoodCategory,
  MenuItem,
  OrganiserSettings,
  PrivateContribution,
  PublicRecommendation,
  PublicSettings,
  VisibilityStatus,
  VoteTargetType,
  VoteType,
  VotingStatus,
} from '../types/picnic';

// In-memory organiser Bearer session token (never stored in localStorage or sessionStorage)
let organiserBearerToken: string | null = null;

type StoreListener = () => void;
const storeListeners = new Set<StoreListener>();

export function subscribeStoreUpdates(listener: StoreListener): () => void {
  storeListeners.add(listener);
  return () => {
    storeListeners.delete(listener);
  };
}

function notifyStoreUpdated(): void {
  storeListeners.forEach((cb) => {
    try {
      cb();
    } catch {
      // Ignore individual subscriber errors
    }
  });
}

export function setOrganiserToken(token: string | null): void {
  organiserBearerToken = token;
}

export function getOrganiserToken(): string | null {
  return organiserBearerToken;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function apiRequest<T>(
  url: string,
  options: RequestInit & { requireAuth?: boolean } = {},
): Promise<T> {
  const { requireAuth = false, headers: customHeaders, ...rest } = options;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(customHeaders as Record<string, string> | undefined),
  };

  if (requireAuth) {
    if (!organiserBearerToken) {
      throw new ApiError('Organiser authentication required.', 401);
    }
    headers.Authorization = `Bearer ${organiserBearerToken}`;
  }

  const response = await fetch(url, { ...rest, headers });
  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : null;

  if (!response.ok) {
    const message =
      (data && typeof data.error === 'string' && data.error) ||
      `Request failed (${response.status}).`;
    throw new ApiError(message, response.status);
  }

  return data as T;
}

// ============================================================================
// PUBLIC API
// ============================================================================

export interface PublicStateResponse {
  menuItems: MenuItem[];
  recommendations: PublicRecommendation[];
  publicSettings: PublicSettings;
  userVotes: Record<string, VoteType>;
}

export async function fetchPublicState(voterUid: string): Promise<PublicStateResponse> {
  const qs = voterUid ? `?voterUid=${encodeURIComponent(voterUid)}` : '';
  return apiRequest<PublicStateResponse>(`/api/public/state${qs}`, { method: 'GET' });
}

export async function castVote(
  targetType: VoteTargetType,
  targetId: string,
  desiredVote: VoteType,
  voterUid: string,
): Promise<{ activeVote: VoteType | null; likes: number; dislikes: number }> {
  const result = await apiRequest<{ activeVote: VoteType | null; likes: number; dislikes: number }>(
    '/api/public/vote',
    {
      method: 'POST',
      body: JSON.stringify({ targetType, targetId, desiredVote, voterUid }),
    },
  );
  notifyStoreUpdated();
  return result;
}

export interface SubmitContributionInput {
  studentName: string;
  parentName: string;
  items: {
    foodName: string;
    category: FoodCategory;
    quantity: number;
    notes: string;
  }[];
}

export interface SubmitContributionResult {
  submittedCount: number;
  matchedGroups: string[];
  createdGroups: string[];
}

export async function submitFoodRecommendations(
  input: SubmitContributionInput,
): Promise<SubmitContributionResult> {
  const result = await apiRequest<SubmitContributionResult>('/api/public/recommendations', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  notifyStoreUpdated();
  return result;
}

// ============================================================================
// ORGANISER AUTH API
// ============================================================================

export interface OrganiserLoginResult {
  token: string;
  username: string;
}

export async function loginOrganiser(
  username: string,
  password: string,
): Promise<OrganiserLoginResult> {
  const result = await apiRequest<OrganiserLoginResult>('/api/organiser/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
  setOrganiserToken(result.token);
  return result;
}

export async function logoutOrganiser(): Promise<void> {
  const token = organiserBearerToken;
  setOrganiserToken(null);
  if (!token) return;
  try {
    await fetch('/api/organiser/logout', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
    });
  } catch {
    // Token is already cleared client-side
  }
}

// ============================================================================
// ORGANISER PROTECTED API
// ============================================================================

export interface OrganiserDashboardData {
  menuItems: MenuItem[];
  recommendations: PublicRecommendation[];
  contributions: PrivateContribution[];
  finalMenu: FinalMenuItem[];
  arrangements: EssentialArrangement[];
  publicSettings: PublicSettings;
  organiserSettings: OrganiserSettings;
}

export async function fetchOrganiserDashboard(): Promise<OrganiserDashboardData> {
  return apiRequest<OrganiserDashboardData>('/api/organiser/dashboard', {
    method: 'GET',
    requireAuth: true,
  });
}

export async function addMenuItem(input: {
  foodName: string;
  category: FoodCategory;
  description: string;
  imageUrl?: string;
  sortOrder?: number;
}): Promise<string> {
  const res = await apiRequest<{ id: string }>('/api/organiser/menu', {
    method: 'POST',
    requireAuth: true,
    body: JSON.stringify(input),
  });
  notifyStoreUpdated();
  return res.id;
}

export async function updateMenuItem(
  itemId: string,
  updates: Partial<Pick<MenuItem, 'foodName' | 'category' | 'description' | 'imageUrl' | 'isActive' | 'sortOrder'>>,
): Promise<void> {
  await apiRequest(`/api/organiser/menu/${encodeURIComponent(itemId)}`, {
    method: 'PATCH',
    requireAuth: true,
    body: JSON.stringify(updates),
  });
  notifyStoreUpdated();
}

export async function deleteMenuItem(itemId: string): Promise<void> {
  await apiRequest(`/api/organiser/menu/${encodeURIComponent(itemId)}`, {
    method: 'DELETE',
    requireAuth: true,
  });
  notifyStoreUpdated();
}

export async function setVotingStatus(status: VotingStatus): Promise<void> {
  await apiRequest('/api/organiser/voting-status', {
    method: 'PATCH',
    requireAuth: true,
    body: JSON.stringify({ status }),
  });
  notifyStoreUpdated();
}

export async function updateOrganiserSettings(
  updates: Partial<Pick<OrganiserSettings, 'expectedAttendance' | 'picnicTitle' | 'picnicDate' | 'picnicLocation' | 'votingStatus'>>,
): Promise<void> {
  await apiRequest('/api/organiser/settings', {
    method: 'PATCH',
    requireAuth: true,
    body: JSON.stringify(updates),
  });
  notifyStoreUpdated();
}

export async function updatePrivateContribution(
  contributionId: string,
  _oldFoodGroupId: string,
  updates: Partial<Pick<PrivateContribution, 'studentName' | 'parentName' | 'originalFoodName' | 'category' | 'quantity' | 'notes' | 'confirmationStatus' | 'foodGroupId'>>,
): Promise<void> {
  await apiRequest(`/api/organiser/contributions/${encodeURIComponent(contributionId)}`, {
    method: 'PATCH',
    requireAuth: true,
    body: JSON.stringify(updates),
  });
  notifyStoreUpdated();
}

export async function deletePrivateContribution(
  contributionId: string,
  _foodGroupId: string,
): Promise<void> {
  await apiRequest(`/api/organiser/contributions/${encodeURIComponent(contributionId)}`, {
    method: 'DELETE',
    requireAuth: true,
  });
  notifyStoreUpdated();
}

export async function setRecommendationVisibility(
  recId: string,
  visibilityStatus: VisibilityStatus,
): Promise<void> {
  await apiRequest(`/api/organiser/recommendations/${encodeURIComponent(recId)}`, {
    method: 'PATCH',
    requireAuth: true,
    body: JSON.stringify({ visibilityStatus }),
  });
  notifyStoreUpdated();
}

export async function renameRecommendationGroup(
  recId: string,
  newName: string,
  newCategory?: FoodCategory,
): Promise<void> {
  await apiRequest(`/api/organiser/recommendations/${encodeURIComponent(recId)}`, {
    method: 'PATCH',
    requireAuth: true,
    body: JSON.stringify({ foodGroupName: newName, category: newCategory }),
  });
  notifyStoreUpdated();
}

export async function mergeRecommendationGroups(
  primaryId: string,
  secondaryId: string,
): Promise<void> {
  if (primaryId === secondaryId) return;
  await apiRequest('/api/organiser/recommendations/merge', {
    method: 'POST',
    requireAuth: true,
    body: JSON.stringify({ primaryId, secondaryId }),
  });
  notifyStoreUpdated();
}

export async function separateContributionToNewGroup(
  contribution: PrivateContribution,
  newGroupName?: string,
): Promise<string> {
  const res = await apiRequest<{ newGroupId: string }>(
    `/api/organiser/contributions/${encodeURIComponent(contribution.id)}/separate`,
    {
      method: 'POST',
      requireAuth: true,
      body: JSON.stringify({ newGroupName }),
    },
  );
  notifyStoreUpdated();
  return res.newGroupId;
}

export async function upsertFinalMenuItem(input: {
  id?: string;
  sourceType: 'decided_menu' | 'recommendation';
  sourceId: string;
  foodGroupId: string;
  foodName: string;
  category: FoodCategory;
  plannedQuantity: number;
  confirmationStatus: FinalMenuConfirmationStatus;
}): Promise<string> {
  const id = input.id || `final-${input.sourceId}`;
  const res = await apiRequest<{ id: string }>(`/api/organiser/final-menu/${encodeURIComponent(id)}`, {
    method: 'PUT',
    requireAuth: true,
    body: JSON.stringify(input),
  });
  notifyStoreUpdated();
  return res.id;
}

export async function deleteFinalMenuItem(itemId: string): Promise<void> {
  await apiRequest(`/api/organiser/final-menu/${encodeURIComponent(itemId)}`, {
    method: 'DELETE',
    requireAuth: true,
  });
  notifyStoreUpdated();
}

export async function addEssentialArrangement(
  itemName: string,
  notes: string,
  sortOrder: number,
): Promise<string> {
  const res = await apiRequest<{ id: string }>('/api/organiser/arrangements', {
    method: 'POST',
    requireAuth: true,
    body: JSON.stringify({ itemName, notes, sortOrder }),
  });
  notifyStoreUpdated();
  return res.id;
}

export async function toggleEssentialArrangement(
  itemId: string,
  isCompleted: boolean,
): Promise<void> {
  await apiRequest(`/api/organiser/arrangements/${encodeURIComponent(itemId)}`, {
    method: 'PATCH',
    requireAuth: true,
    body: JSON.stringify({ isCompleted }),
  });
  notifyStoreUpdated();
}

export async function deleteEssentialArrangement(itemId: string): Promise<void> {
  await apiRequest(`/api/organiser/arrangements/${encodeURIComponent(itemId)}`, {
    method: 'DELETE',
    requireAuth: true,
  });
  notifyStoreUpdated();
}

export function getApprovalPercentage(likes: number, dislikes: number): number {
  const total = likes + dislikes;
  if (total === 0) return 0;
  return Math.round((likes / total) * 100);
}
