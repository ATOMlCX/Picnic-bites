import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import {
  DEFAULT_ORGANISER_SETTINGS,
  DEFAULT_PUBLIC_SETTINGS,
  INITIAL_DECIDED_MENU,
  INITIAL_ESSENTIAL_ARRANGEMENTS,
} from './src/data/initialData.ts';
import {
  FOOD_CATEGORIES,
  VALIDATION_LIMITS,
} from './src/types/picnic.ts';
import type {
  ConfirmationStatus,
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
  VoteRecord,
  VoteTargetType,
  VoteType,
  VotingStatus,
} from './src/types/picnic.ts';
import {
  findAutoMatchGroup,
  makeFoodGroupId,
  normalizeFoodKey,
  toDisplayFoodName,
} from './src/utils/foodGrouping.ts';

// ============================================================================
// SERVER CONFIGURATION & TEMPORARY ORGANISER CREDENTIAL VERIFICATION
// ============================================================================

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(process.cwd(), '.picnicbites-data');
const DATA_FILE = path.join(DATA_DIR, 'store.json');
const SUPABASE_URL = process.env.SUPABASE_URL?.replace(/\/$/, '');
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const SUPABASE_STORE_ENDPOINT = SUPABASE_URL
  ? `${SUPABASE_URL}/rest/v1/picnic_bites_store`
  : null;

// Temporary organiser credentials requested by owner (overridden immediately if
// ORGANISER_USERNAME / ORGANISER_PASSWORD are set in server environment).
const TEMP_ORGANISER_USERNAME = 'Admin';
const TEMP_PASSWORD_SALT = 'pb_temp_salt_v1_2026';
const TEMP_PASSWORD_SCRYPT_HEX =
  'f6e22bd18c293bb277039fbc2baecf90806501b5d82cef8d5291c966a902b55f';

const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const sessions = new Map<string, { username: string; expiresAt: number }>();

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_LOGIN_ATTEMPTS = 25;
const failedLoginTracker = new Map<string, { count: number; resetAt: number }>();
const REQUEST_TIMEOUT_MS = 15_000;
const startedAt = new Date().toISOString();

function timingSafeCompareStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function verifyOrganiserCredentials(username: string, password: string): { valid: boolean; canonicalUsername: string } {
  const envUser = process.env.ORGANISER_USERNAME?.trim();
  const envPass = process.env.ORGANISER_PASSWORD;

  const expectedUsername = envUser || TEMP_ORGANISER_USERNAME;
  const userMatches = timingSafeCompareStrings(
    username.trim().toLowerCase(),
    expectedUsername.toLowerCase(),
  );

  if (envPass && envPass.length > 0) {
    const passMatches = timingSafeCompareStrings(password, envPass);
    return { valid: userMatches && passMatches, canonicalUsername: expectedUsername };
  }

  const derived = crypto.scryptSync(password, TEMP_PASSWORD_SALT, 32);
  const expected = Buffer.from(TEMP_PASSWORD_SCRYPT_HEX, 'hex');
  const passMatches = derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
  return { valid: userMatches && passMatches, canonicalUsername: expectedUsername };
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token.length >= 32 ? token : null;
}

function getActiveSession(req: Request): { token: string; username: string } | null {
  const token = extractBearerToken(req);
  if (!token) return null;
  const session = sessions.get(token);
  if (!session) return null;
  if (Date.now() > session.expiresAt) {
    sessions.delete(token);
    return null;
  }
  return { token, username: session.username };
}

function requireOrganiserAuth(req: Request, res: Response, next: NextFunction): void {
  const session = getActiveSession(req);
  if (!session) {
    res.status(401).json({ error: 'Organiser authentication required.' });
    return;
  }
  (req as Request & { organiserUsername?: string }).organiserUsername = session.username;
  next();
}

function logRequest(req: Request, res: Response, durationMs: number): void {
  const entry = {
    event: 'http_request',
    method: req.method,
    path: req.path,
    status: res.statusCode,
    durationMs,
    requestId: res.getHeader('X-Request-Id'),
  };
  const output = JSON.stringify(entry);
  if (res.statusCode >= 500) console.error(output);
  else if (res.statusCode >= 400) console.warn(output);
  else console.info(output);
}

// ============================================================================
// VALIDATION & SANITIZATION HELPERS
// ============================================================================

function sanitizeString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/\s+/g, ' ').slice(0, maxLen);
}

function isValidCategory(value: unknown): value is FoodCategory {
  return typeof value === 'string' && (FOOD_CATEGORIES as readonly string[]).includes(value);
}

function isValidId(value: unknown): value is string {
  return typeof value === 'string' && VALIDATION_LIMITS.idPattern.test(value);
}

function sanitizeImageUrl(value: unknown): string {
  const cleaned = sanitizeString(value, VALIDATION_LIMITS.maxImageUrlLength);
  if (!cleaned) return '';
  if (
    cleaned.startsWith('/src/assets/') ||
    cleaned.startsWith('https://') ||
    cleaned.startsWith('http://')
  ) {
    return cleaned;
  }
  return '';
}

function inferIllustrationKey(foodName: string, category: FoodCategory): string {
  const lower = foodName.toLowerCase();
  if (lower.includes('biryani') || lower.includes('pulao') || lower.includes('rice')) return 'biryani';
  if (lower.includes('sandwich') || lower.includes('burger') || lower.includes('wrap')) return 'sandwich';
  if (lower.includes('cake') || lower.includes('pastry') || lower.includes('brownie')) return 'cake';
  if (lower.includes('noodle') || lower.includes('chowmein') || lower.includes('pasta') || lower.includes('manchurian')) return 'noodles';
  if (lower.includes('chip') || lower.includes('fries') || lower.includes('namkeen') || lower.includes('chaat')) return 'chips';
  if (lower.includes('drink') || lower.includes('juice') || lower.includes('shake') || lower.includes('lemonade') || lower.includes('lassi')) return 'drinks';
  if (lower.includes('paneer') || lower.includes('curry') || lower.includes('dal') || lower.includes('chole')) return 'paneer';
  if (lower.includes('mushroom') || lower.includes('sabzi')) return 'mushroom';
  if (lower.includes('chutney') || lower.includes('raita') || lower.includes('salad')) return 'chutney';
  if (lower.includes('gulab') || lower.includes('jamun') || lower.includes('sweet') || lower.includes('halwa') || lower.includes('kheer') || lower.includes('ice cream')) return 'gulab_jamun';
  switch (category) {
    case 'Breakfast':
      return 'sandwich';
    case 'Snacks':
      return 'chips';
    case 'Lunch':
      return 'biryani';
    case 'Desserts':
      return 'gulab_jamun';
  }
}

function makeSlugId(prefix: string, name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  const suffix = crypto.randomBytes(3).toString('hex');
  return `${prefix}-${slug || 'item'}-${suffix}`;
}

// ============================================================================
// PERSISTENT SERVER DATA STORE
// ============================================================================

interface PicnicStore {
  menuItems: MenuItem[];
  publicRecommendations: PublicRecommendation[];
  privateContributions: PrivateContribution[];
  votes: Record<string, VoteRecord>;
  publicSettings: PublicSettings;
  organiserSettings: OrganiserSettings;
  finalMenu: FinalMenuItem[];
  essentialArrangements: EssentialArrangement[];
}

function createDefaultStore(): PicnicStore {
  const now = new Date().toISOString();
  return {
    menuItems: INITIAL_DECIDED_MENU.map((item) => ({
      ...item,
      createdAt: now,
      updatedAt: now,
    })),
    publicRecommendations: [],
    privateContributions: [],
    votes: {},
    publicSettings: {
      ...DEFAULT_PUBLIC_SETTINGS,
      seeded: true,
      updatedAt: now,
    },
    organiserSettings: {
      ...DEFAULT_ORGANISER_SETTINGS,
      updatedAt: now,
    },
    finalMenu: [],
    essentialArrangements: INITIAL_ESSENTIAL_ARRANGEMENTS.map((arr) => ({
      ...arr,
      updatedAt: now,
    })),
  };
}

async function readLocalStore(): Promise<PicnicStore> {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PicnicStore>;
      const fallback = createDefaultStore();
      const defaultImageById = new Map(INITIAL_DECIDED_MENU.map((m) => [m.id, m.imageUrl]));
      const loadedMenu = Array.isArray(parsed.menuItems) && parsed.menuItems.length > 0
        ? parsed.menuItems.map((m) => ({
            ...m,
            imageUrl: m.imageUrl || defaultImageById.get(m.id) || '',
          }))
        : fallback.menuItems;
      return {
        menuItems: loadedMenu,
        publicRecommendations: Array.isArray(parsed.publicRecommendations) ? parsed.publicRecommendations : [],
        privateContributions: Array.isArray(parsed.privateContributions) ? parsed.privateContributions : [],
        votes: parsed.votes && typeof parsed.votes === 'object' ? parsed.votes : {},
        publicSettings: parsed.publicSettings ?? fallback.publicSettings,
        organiserSettings: parsed.organiserSettings ?? fallback.organiserSettings,
        finalMenu: Array.isArray(parsed.finalMenu) ? parsed.finalMenu : [],
        essentialArrangements:
          Array.isArray(parsed.essentialArrangements) && parsed.essentialArrangements.length > 0
            ? parsed.essentialArrangements
            : fallback.essentialArrangements,
      };
    }
  } catch (err) {
    console.error('Could not load saved local PicnicBites store:', err);
  }
  return createDefaultStore();
}

function writeLocalStore(state: PicnicStore): void {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tempFile = `${DATA_FILE}.${process.pid}.tmp`;
    fs.writeFileSync(tempFile, JSON.stringify(state, null, 2), 'utf8');
    fs.renameSync(tempFile, DATA_FILE);
  } catch (err) {
    console.error('Warning: could not persist local PicnicBites rollback snapshot:', err);
  }
}

function supabaseHeaders(): Record<string, string> {
  if (!SUPABASE_SERVICE_ROLE_KEY) throw new Error('SUPABASE_SERVICE_ROLE_KEY is not configured');
  return {
    apikey: SUPABASE_SERVICE_ROLE_KEY,
    Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
    'Content-Type': 'application/json',
  };
}

async function loadStore(): Promise<PicnicStore> {
  const local = await readLocalStore();
  if (!SUPABASE_STORE_ENDPOINT || !SUPABASE_SERVICE_ROLE_KEY) {
    console.warn('Supabase is not configured; using local store.');
    return local;
  }
  const response = await fetch(`${SUPABASE_STORE_ENDPOINT}?select=data&id=eq.live&limit=1`, {
    headers: supabaseHeaders(),
  });
  if (!response.ok) throw new Error(`Supabase store read failed (${response.status})`);
  const rows = (await response.json()) as { data?: PicnicStore }[];
  if (rows[0]?.data) {
    writeLocalStore(rows[0].data);
    return rows[0].data;
  }
  await saveStore(local);
  return local;
}

async function saveStore(state: PicnicStore): Promise<void> {
  writeLocalStore(state);
  if (!SUPABASE_STORE_ENDPOINT || !SUPABASE_SERVICE_ROLE_KEY) return;
  const response = await fetch(SUPABASE_STORE_ENDPOINT, {
    method: 'POST',
    headers: { ...supabaseHeaders(), Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ id: 'live', data: state, updated_at: new Date().toISOString() }),
  });
  if (!response.ok) throw new Error(`Supabase store write failed (${response.status})`);
}

let store: PicnicStore = createDefaultStore();

function recalculateGroupTotals(groupId: string): void {
  const matching = store.privateContributions.filter((c) => c.foodGroupId === groupId);
  const groupIdx = store.publicRecommendations.findIndex((r) => r.id === groupId);
  if (groupIdx === -1) return;

  const totalServings = matching.reduce((sum, c) => sum + c.quantity, 0);
  store.publicRecommendations[groupIdx] = {
    ...store.publicRecommendations[groupIdx],
    totalServings,
    contributorCount: matching.length,
    updatedAt: new Date().toISOString(),
  };
}

// ============================================================================
// EXPRESS APP & API ROUTES
// ============================================================================

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use((req, res, next) => {
  const requestId = crypto.randomUUID();
  const started = Date.now();
  res.setHeader('X-Request-Id', requestId);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setTimeout(REQUEST_TIMEOUT_MS);
  res.on('finish', () => logRequest(req, res, Date.now() - started));
  next();
});
app.use(express.json({ limit: '100kb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    ok: true,
    service: 'picnic-bites',
    storage: SUPABASE_STORE_ENDPOINT && SUPABASE_SERVICE_ROLE_KEY ? 'supabase' : 'local-fallback',
    startedAt,
    uptimeSeconds: Math.floor(process.uptime()),
  });
});

// --- PUBLIC ROUTES (Zero Private PII) ---

app.get('/api/public/state', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const voterUid = sanitizeString(req.query.voterUid, 80);
  const userVotes: Record<string, VoteType> = {};

  if (voterUid && VALIDATION_LIMITS.idPattern.test(voterUid)) {
    for (const vote of Object.values(store.votes)) {
      if (vote.voterUid === voterUid) {
        userVotes[vote.targetId] = vote.voteType;
      }
    }
  }

  res.json({
    menuItems: store.menuItems.filter((item) => item.isActive),
    recommendations: store.publicRecommendations.filter(
      (rec) => rec.visibilityStatus === 'visible',
    ),
    publicSettings: store.publicSettings,
    userVotes,
  });
});

app.post('/api/public/vote', async (req, res) => {
  if (store.publicSettings.votingStatus === 'closed') {
    res.status(403).json({ error: 'Voting is currently closed by the picnic organisers.' });
    return;
  }

  const targetType = req.body?.targetType as VoteTargetType;
  const targetId = sanitizeString(req.body?.targetId, 80);
  const desiredVote = req.body?.desiredVote as VoteType;
  const voterUid = sanitizeString(req.body?.voterUid, 80);

  if (!['overall_menu', 'menu_item', 'recommendation'].includes(targetType)) {
    res.status(400).json({ error: 'Invalid vote target type.' });
    return;
  }
  if (!isValidId(targetId) || !isValidId(voterUid) || voterUid.length < 4) {
    res.status(400).json({ error: 'Invalid voter or target identifier.' });
    return;
  }
  if (desiredVote !== 'like' && desiredVote !== 'dislike') {
    res.status(400).json({ error: 'Vote must be like or dislike.' });
    return;
  }

  const voteDocId = `${targetId}__${voterUid}`;
  const existing = store.votes[voteDocId] ?? null;
  const now = new Date().toISOString();

  let likes = 0;
  let dislikes = 0;
  let applyUpdate: (nextLikes: number, nextDislikes: number) => void;

  if (targetType === 'overall_menu') {
    likes = store.publicSettings.overallMenuLikes;
    dislikes = store.publicSettings.overallMenuDislikes;
    applyUpdate = (nextLikes, nextDislikes) => {
      store.publicSettings = {
        ...store.publicSettings,
        overallMenuLikes: nextLikes,
        overallMenuDislikes: nextDislikes,
        updatedAt: now,
      };
    };
  } else if (targetType === 'menu_item') {
    const idx = store.menuItems.findIndex((m) => m.id === targetId && m.isActive);
    if (idx === -1) {
      res.status(404).json({ error: 'The dish you are voting on is no longer available.' });
      return;
    }
    likes = store.menuItems[idx].likeCount;
    dislikes = store.menuItems[idx].dislikeCount;
    applyUpdate = (nextLikes, nextDislikes) => {
      store.menuItems[idx] = {
        ...store.menuItems[idx],
        likeCount: nextLikes,
        dislikeCount: nextDislikes,
        updatedAt: now,
      };
    };
  } else {
    const idx = store.publicRecommendations.findIndex(
      (r) => r.id === targetId && r.visibilityStatus === 'visible',
    );
    if (idx === -1) {
      res.status(404).json({ error: 'The food idea you are voting on is no longer available.' });
      return;
    }
    likes = store.publicRecommendations[idx].likeCount;
    dislikes = store.publicRecommendations[idx].dislikeCount;
    applyUpdate = (nextLikes, nextDislikes) => {
      store.publicRecommendations[idx] = {
        ...store.publicRecommendations[idx],
        likeCount: nextLikes,
        dislikeCount: nextDislikes,
        updatedAt: now,
      };
    };
  }

  let activeVote: VoteType | null = desiredVote;

  if (existing && existing.voteType === desiredVote) {
    activeVote = null;
    if (desiredVote === 'like') likes = Math.max(0, likes - 1);
    else dislikes = Math.max(0, dislikes - 1);
    delete store.votes[voteDocId];
  } else if (!existing) {
    if (desiredVote === 'like') likes += 1;
    else dislikes += 1;
    store.votes[voteDocId] = {
      id: voteDocId,
      voterUid,
      targetId,
      targetType,
      voteType: desiredVote,
      updatedAt: now,
    };
  } else {
    if (desiredVote === 'like') {
      likes += 1;
      dislikes = Math.max(0, dislikes - 1);
    } else {
      dislikes += 1;
      likes = Math.max(0, likes - 1);
    }
    store.votes[voteDocId] = {
      ...existing,
      voteType: desiredVote,
      updatedAt: now,
    };
  }

  applyUpdate(likes, dislikes);
  await saveStore(store);

  res.json({ activeVote, likes, dislikes });
});

app.post('/api/public/recommendations', async (req, res) => {
  const studentName = sanitizeString(req.body?.studentName, VALIDATION_LIMITS.maxNameLength);
  const parentName = sanitizeString(req.body?.parentName, VALIDATION_LIMITS.maxNameLength);
  const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];

  if (!studentName) {
    res.status(400).json({ error: "Please enter the student's name." });
    return;
  }
  if (rawItems.length === 0 || rawItems.length > 6) {
    res.status(400).json({ error: 'Please submit between 1 and 6 food items.' });
    return;
  }

  const validatedItems: {
    displayFoodName: string;
    category: FoodCategory;
    quantity: number;
    notes: string;
  }[] = [];

  for (const rawItem of rawItems) {
    const cleanFoodName = sanitizeString(rawItem?.foodName, VALIDATION_LIMITS.maxNameLength);
    const displayFoodName = toDisplayFoodName(cleanFoodName);
    const category = rawItem?.category;
    const quantity = Math.round(Number(rawItem?.quantity));
    const notes = sanitizeString(rawItem?.notes ?? '', VALIDATION_LIMITS.maxNotesLength);

    if (!displayFoodName) {
      res.status(400).json({ error: 'Every food item must have a valid food name.' });
      return;
    }
    if (!isValidCategory(category)) {
      res.status(400).json({ error: `Invalid category for "${displayFoodName}".` });
      return;
    }
    if (
      !Number.isInteger(quantity) ||
      quantity < VALIDATION_LIMITS.minQuantity ||
      quantity > VALIDATION_LIMITS.maxQuantity
    ) {
      res.status(400).json({
        error: `Servings for "${displayFoodName}" must be between 1 and ${VALIDATION_LIMITS.maxQuantity}.`,
      });
      return;
    }

    validatedItems.push({ displayFoodName, category, quantity, notes });
  }

  const matchedGroups: string[] = [];
  const createdGroups: string[] = [];
  const now = new Date().toISOString();

  for (const item of validatedItems) {
    const visibleGroups = store.publicRecommendations.filter(
      (r) => r.visibilityStatus === 'visible',
    );
    const existingMatch = findAutoMatchGroup(item.displayFoodName, item.category, visibleGroups);
    const contributionId = makeSlugId('contrib', item.displayFoodName);

    if (existingMatch) {
      const groupIdx = store.publicRecommendations.findIndex((r) => r.id === existingMatch.id);
      store.publicRecommendations[groupIdx] = {
        ...store.publicRecommendations[groupIdx],
        totalServings: store.publicRecommendations[groupIdx].totalServings + item.quantity,
        contributorCount: store.publicRecommendations[groupIdx].contributorCount + 1,
        updatedAt: now,
      };
      store.privateContributions.push({
        id: contributionId,
        studentName,
        parentName,
        originalFoodName: item.displayFoodName,
        category: item.category,
        quantity: item.quantity,
        notes: item.notes,
        foodGroupId: existingMatch.id,
        confirmationStatus: 'pending',
        submissionTimestamp: now,
      });
      matchedGroups.push(existingMatch.foodGroupName);
    } else {
      const newGroupId = makeFoodGroupId(item.displayFoodName, item.category);
      const normalizedKey =
        normalizeFoodKey(item.displayFoodName) || item.displayFoodName.toLowerCase();
      const illustrationKey = inferIllustrationKey(item.displayFoodName, item.category);

      store.publicRecommendations.push({
        id: newGroupId,
        foodGroupName: item.displayFoodName,
        normalizedKey,
        category: item.category,
        totalServings: item.quantity,
        contributorCount: 1,
        likeCount: 0,
        dislikeCount: 0,
        visibilityStatus: 'visible',
        imageUrl: '',
        illustrationKey,
        createdAt: now,
        updatedAt: now,
      });
      store.privateContributions.push({
        id: contributionId,
        studentName,
        parentName,
        originalFoodName: item.displayFoodName,
        category: item.category,
        quantity: item.quantity,
        notes: item.notes,
        foodGroupId: newGroupId,
        confirmationStatus: 'pending',
        submissionTimestamp: now,
      });
      createdGroups.push(item.displayFoodName);
    }
  }

  await saveStore(store);

  res.status(201).json({
    submittedCount: validatedItems.length,
    matchedGroups,
    createdGroups,
  });
});

// --- ORGANISER AUTH ROUTES ---

app.post('/api/organiser/login', async (req, res) => {
  const ip = req.ip || 'unknown';
  const now = Date.now();
  const tracker = failedLoginTracker.get(ip);

  if (tracker && now < tracker.resetAt && tracker.count >= MAX_LOGIN_ATTEMPTS) {
    res.status(429).json({
      error: 'Too many login attempts. Please wait a few minutes and try again.',
    });
    return;
  }

  const username = typeof req.body?.username === 'string' ? req.body.username : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!username.trim() || !password) {
    res.status(400).json({ error: 'Please enter both username and password.' });
    return;
  }

  const { valid, canonicalUsername } = verifyOrganiserCredentials(username, password);
  if (!valid) {
    const nextCount = tracker && now < tracker.resetAt ? tracker.count + 1 : 1;
    failedLoginTracker.set(ip, { count: nextCount, resetAt: now + LOGIN_WINDOW_MS });
    res.status(401).json({ error: 'Invalid username or password.' });
    return;
  }

  failedLoginTracker.delete(ip);
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, { username: canonicalUsername, expiresAt: now + SESSION_TTL_MS });

  res.json({
    token,
    username: canonicalUsername,
  });
});

app.post('/api/organiser/logout', async (req, res) => {
  const token = extractBearerToken(req);
  if (token) {
    sessions.delete(token);
  }
  res.json({ ok: true });
});

app.get('/api/organiser/session', requireOrganiserAuth, (req, res) => {
  res.json({
    authenticated: true,
    username: (req as Request & { organiserUsername?: string }).organiserUsername,
  });
});

// --- ORGANISER PROTECTED ROUTES ---

app.get('/api/organiser/dashboard', requireOrganiserAuth, (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    menuItems: store.menuItems,
    recommendations: store.publicRecommendations,
    contributions: store.privateContributions,
    finalMenu: store.finalMenu,
    arrangements: store.essentialArrangements,
    publicSettings: store.publicSettings,
    organiserSettings: store.organiserSettings,
  });
});

app.post('/api/organiser/menu', requireOrganiserAuth, async (req, res) => {
  const foodName = sanitizeString(req.body?.foodName, VALIDATION_LIMITS.maxNameLength);
  const category = req.body?.category;
  const description = sanitizeString(req.body?.description ?? '', VALIDATION_LIMITS.maxDescriptionLength);
  const imageUrl = sanitizeImageUrl(req.body?.imageUrl ?? '');
  const sortOrder = Number.isFinite(Number(req.body?.sortOrder))
    ? Math.max(0, Math.min(1000, Math.round(Number(req.body.sortOrder))))
    : store.menuItems.length + 1;

  if (!foodName) {
    res.status(400).json({ error: 'Dish name is required.' });
    return;
  }
  if (!isValidCategory(category)) {
    res.status(400).json({ error: 'Please select a valid category.' });
    return;
  }

  const now = new Date().toISOString();
  const id = makeSlugId('menu', foodName);
  const created: MenuItem = {
    id,
    foodName,
    category,
    description,
    imageUrl,
    illustrationKey: inferIllustrationKey(foodName, category),
    isActive: true,
    likeCount: 0,
    dislikeCount: 0,
    sortOrder,
    createdAt: now,
    updatedAt: now,
  };

  store.menuItems.push(created);
  await saveStore(store);
  res.status(201).json({ id, item: created });
});

app.patch('/api/organiser/menu/:id', requireOrganiserAuth, async (req, res) => {
  const itemId = req.params.id;
  if (!isValidId(itemId)) {
    res.status(400).json({ error: 'Invalid menu item ID.' });
    return;
  }
  const idx = store.menuItems.findIndex((m) => m.id === itemId);
  if (idx === -1) {
    res.status(404).json({ error: 'Menu item not found.' });
    return;
  }

  const existing = store.menuItems[idx];
  const updated: MenuItem = { ...existing, updatedAt: new Date().toISOString() };

  if (req.body?.foodName !== undefined) {
    const clean = sanitizeString(req.body.foodName, VALIDATION_LIMITS.maxNameLength);
    if (!clean) {
      res.status(400).json({ error: 'Dish name cannot be empty.' });
      return;
    }
    updated.foodName = clean;
  }
  if (req.body?.category !== undefined) {
    if (!isValidCategory(req.body.category)) {
      res.status(400).json({ error: 'Invalid category.' });
      return;
    }
    updated.category = req.body.category;
  }
  if (req.body?.description !== undefined) {
    updated.description = sanitizeString(req.body.description, VALIDATION_LIMITS.maxDescriptionLength);
  }
  if (req.body?.imageUrl !== undefined) {
    updated.imageUrl = sanitizeImageUrl(req.body.imageUrl);
  }
  if (typeof req.body?.isActive === 'boolean') {
    updated.isActive = req.body.isActive;
  }
  if (req.body?.sortOrder !== undefined && Number.isFinite(Number(req.body.sortOrder))) {
    updated.sortOrder = Math.max(0, Math.min(1000, Math.round(Number(req.body.sortOrder))));
  }

  store.menuItems[idx] = updated;
  await saveStore(store);
  res.json({ item: updated });
});

app.delete('/api/organiser/menu/:id', requireOrganiserAuth, async (req, res) => {
  const itemId = req.params.id;
  if (!isValidId(itemId)) {
    res.status(400).json({ error: 'Invalid menu item ID.' });
    return;
  }
  const prevLen = store.menuItems.length;
  store.menuItems = store.menuItems.filter((m) => m.id !== itemId);
  if (store.menuItems.length === prevLen) {
    res.status(404).json({ error: 'Menu item not found.' });
    return;
  }
  await saveStore(store);
  res.json({ ok: true });
});

app.patch('/api/organiser/voting-status', requireOrganiserAuth, async (req, res) => {
  const status = req.body?.status as VotingStatus;
  if (status !== 'open' && status !== 'closed') {
    res.status(400).json({ error: 'Voting status must be open or closed.' });
    return;
  }
  const now = new Date().toISOString();
  store.publicSettings = { ...store.publicSettings, votingStatus: status, updatedAt: now };
  store.organiserSettings = { ...store.organiserSettings, votingStatus: status, updatedAt: now };
  await saveStore(store);
  res.json({ votingStatus: status });
});

app.patch('/api/organiser/settings', requireOrganiserAuth, async (req, res) => {
  const now = new Date().toISOString();
  const next: OrganiserSettings = { ...store.organiserSettings, updatedAt: now };

  if (req.body?.expectedAttendance !== undefined) {
    const val = Math.round(Number(req.body.expectedAttendance));
    if (!Number.isFinite(val) || val < 1 || val > VALIDATION_LIMITS.maxAttendance) {
      res.status(400).json({ error: `Attendance must be between 1 and ${VALIDATION_LIMITS.maxAttendance}.` });
      return;
    }
    next.expectedAttendance = val;
  }
  if (req.body?.picnicTitle !== undefined) {
    next.picnicTitle = sanitizeString(req.body.picnicTitle, 100) || 'PicnicBites Picnic';
  }
  if (req.body?.picnicDate !== undefined) {
    next.picnicDate = sanitizeString(req.body.picnicDate, 40);
  }
  if (req.body?.picnicLocation !== undefined) {
    next.picnicLocation = sanitizeString(req.body.picnicLocation, 120);
  }
  if (req.body?.votingStatus === 'open' || req.body?.votingStatus === 'closed') {
    next.votingStatus = req.body.votingStatus;
    store.publicSettings = {
      ...store.publicSettings,
      votingStatus: req.body.votingStatus,
      updatedAt: now,
    };
  }

  store.organiserSettings = next;
  await saveStore(store);
  res.json({ organiserSettings: next });
});

app.patch('/api/organiser/contributions/:id', requireOrganiserAuth, async (req, res) => {
  const contribId = req.params.id;
  if (!isValidId(contribId)) {
    res.status(400).json({ error: 'Invalid contribution ID.' });
    return;
  }
  const idx = store.privateContributions.findIndex((c) => c.id === contribId);
  if (idx === -1) {
    res.status(404).json({ error: 'Contribution not found.' });
    return;
  }

  const existing = store.privateContributions[idx];
  const oldGroupId = existing.foodGroupId;
  const updated: PrivateContribution = { ...existing };

  if (req.body?.studentName !== undefined) {
    const clean = sanitizeString(req.body.studentName, VALIDATION_LIMITS.maxNameLength);
    if (clean) updated.studentName = clean;
  }
  if (req.body?.parentName !== undefined) {
    updated.parentName = sanitizeString(req.body.parentName, VALIDATION_LIMITS.maxNameLength);
  }
  if (req.body?.originalFoodName !== undefined) {
    const clean = sanitizeString(req.body.originalFoodName, VALIDATION_LIMITS.maxNameLength);
    if (clean) updated.originalFoodName = clean;
  }
  if (req.body?.category !== undefined && isValidCategory(req.body.category)) {
    updated.category = req.body.category;
  }
  if (req.body?.quantity !== undefined) {
    const qty = Math.round(Number(req.body.quantity));
    if (Number.isFinite(qty) && qty >= 1 && qty <= VALIDATION_LIMITS.maxQuantity) {
      updated.quantity = qty;
    }
  }
  if (req.body?.notes !== undefined) {
    updated.notes = sanitizeString(req.body.notes, VALIDATION_LIMITS.maxNotesLength);
  }
  if (req.body?.confirmationStatus === 'pending' || req.body?.confirmationStatus === 'confirmed') {
    updated.confirmationStatus = req.body.confirmationStatus as ConfirmationStatus;
  }
  if (req.body?.foodGroupId !== undefined && isValidId(req.body.foodGroupId)) {
    updated.foodGroupId = req.body.foodGroupId;
  }

  store.privateContributions[idx] = updated;
  recalculateGroupTotals(oldGroupId);
  if (updated.foodGroupId !== oldGroupId) {
    recalculateGroupTotals(updated.foodGroupId);
  }
  await saveStore(store);
  res.json({ contribution: updated });
});

app.delete('/api/organiser/contributions/:id', requireOrganiserAuth, async (req, res) => {
  const contribId = req.params.id;
  if (!isValidId(contribId)) {
    res.status(400).json({ error: 'Invalid contribution ID.' });
    return;
  }
  const existing = store.privateContributions.find((c) => c.id === contribId);
  if (!existing) {
    res.status(404).json({ error: 'Contribution not found.' });
    return;
  }

  const groupId = existing.foodGroupId;
  store.privateContributions = store.privateContributions.filter((c) => c.id !== contribId);

  const remaining = store.privateContributions.filter((c) => c.foodGroupId === groupId);
  if (remaining.length === 0) {
    store.publicRecommendations = store.publicRecommendations.filter((r) => r.id !== groupId);
  } else {
    recalculateGroupTotals(groupId);
  }

  await saveStore(store);
  res.json({ ok: true });
});

app.post('/api/organiser/contributions/:id/separate', requireOrganiserAuth, async (req, res) => {
  const contribId = req.params.id;
  if (!isValidId(contribId)) {
    res.status(400).json({ error: 'Invalid contribution ID.' });
    return;
  }
  const idx = store.privateContributions.findIndex((c) => c.id === contribId);
  if (idx === -1) {
    res.status(404).json({ error: 'Contribution not found.' });
    return;
  }

  const contrib = store.privateContributions[idx];
  const oldGroupId = contrib.foodGroupId;
  const displayName = toDisplayFoodName(
    sanitizeString(req.body?.newGroupName || contrib.originalFoodName, VALIDATION_LIMITS.maxNameLength),
  );
  const newGroupId = makeFoodGroupId(displayName, contrib.category);
  const now = new Date().toISOString();

  store.publicRecommendations.push({
    id: newGroupId,
    foodGroupName: displayName,
    normalizedKey: normalizeFoodKey(displayName) || displayName.toLowerCase(),
    category: contrib.category,
    totalServings: contrib.quantity,
    contributorCount: 1,
    likeCount: 0,
    dislikeCount: 0,
    visibilityStatus: 'visible',
    imageUrl: '',
    illustrationKey: inferIllustrationKey(displayName, contrib.category),
    createdAt: now,
    updatedAt: now,
  });

  store.privateContributions[idx] = { ...contrib, foodGroupId: newGroupId };
  recalculateGroupTotals(oldGroupId);
  await saveStore(store);
  res.status(201).json({ newGroupId });
});

app.patch('/api/organiser/recommendations/:id', requireOrganiserAuth, async (req, res) => {
  const recId = req.params.id;
  if (!isValidId(recId)) {
    res.status(400).json({ error: 'Invalid recommendation ID.' });
    return;
  }
  const idx = store.publicRecommendations.findIndex((r) => r.id === recId);
  if (idx === -1) {
    res.status(404).json({ error: 'Recommendation group not found.' });
    return;
  }

  const existing = store.publicRecommendations[idx];
  const updated: PublicRecommendation = { ...existing, updatedAt: new Date().toISOString() };

  if (req.body?.visibilityStatus === 'visible' || req.body?.visibilityStatus === 'hidden') {
    updated.visibilityStatus = req.body.visibilityStatus as VisibilityStatus;
  }
  if (req.body?.foodGroupName !== undefined) {
    const clean = sanitizeString(req.body.foodGroupName, VALIDATION_LIMITS.maxNameLength);
    if (!clean) {
      res.status(400).json({ error: 'Food group name cannot be empty.' });
      return;
    }
    updated.foodGroupName = clean;
    updated.normalizedKey = normalizeFoodKey(clean) || clean.toLowerCase();
  }
  if (req.body?.category !== undefined) {
    if (!isValidCategory(req.body.category)) {
      res.status(400).json({ error: 'Invalid category.' });
      return;
    }
    updated.category = req.body.category;
  }

  store.publicRecommendations[idx] = updated;
  await saveStore(store);
  res.json({ recommendation: updated });
});

app.post('/api/organiser/recommendations/merge', requireOrganiserAuth, async (req, res) => {
  const primaryId = sanitizeString(req.body?.primaryId, 128);
  const secondaryId = sanitizeString(req.body?.secondaryId, 128);

  if (!isValidId(primaryId) || !isValidId(secondaryId) || primaryId === secondaryId) {
    res.status(400).json({ error: 'Select two distinct recommendation groups to merge.' });
    return;
  }

  const pIdx = store.publicRecommendations.findIndex((r) => r.id === primaryId);
  const sIdx = store.publicRecommendations.findIndex((r) => r.id === secondaryId);
  if (pIdx === -1 || sIdx === -1) {
    res.status(404).json({ error: 'One of the food groups no longer exists.' });
    return;
  }

  const primary = store.publicRecommendations[pIdx];
  const secondary = store.publicRecommendations[sIdx];

  store.privateContributions = store.privateContributions.map((c) =>
    c.foodGroupId === secondaryId ? { ...c, foodGroupId: primaryId } : c,
  );

  store.publicRecommendations[pIdx] = {
    ...primary,
    totalServings: primary.totalServings + secondary.totalServings,
    contributorCount: primary.contributorCount + secondary.contributorCount,
    likeCount: primary.likeCount + secondary.likeCount,
    dislikeCount: primary.dislikeCount + secondary.dislikeCount,
    updatedAt: new Date().toISOString(),
  };

  store.publicRecommendations = store.publicRecommendations.filter((r) => r.id !== secondaryId);
  await saveStore(store);
  res.json({ ok: true });
});

app.put('/api/organiser/final-menu/:id', requireOrganiserAuth, async (req, res) => {
  const itemId = req.params.id;
  if (!isValidId(itemId)) {
    res.status(400).json({ error: 'Invalid final menu item ID.' });
    return;
  }

  const sourceType = req.body?.sourceType;
  const sourceId = sanitizeString(req.body?.sourceId, 128);
  const foodGroupId = sanitizeString(req.body?.foodGroupId, 128);
  const foodName = sanitizeString(req.body?.foodName, VALIDATION_LIMITS.maxNameLength);
  const category = req.body?.category;
  const plannedQuantity = Math.max(0, Math.min(2000, Math.round(Number(req.body?.plannedQuantity ?? 0))));
  const confirmationStatus = req.body?.confirmationStatus as FinalMenuConfirmationStatus;

  if (sourceType !== 'decided_menu' && sourceType !== 'recommendation') {
    res.status(400).json({ error: 'Invalid source type.' });
    return;
  }
  if (!isValidId(sourceId) || !isValidId(foodGroupId) || !foodName || !isValidCategory(category)) {
    res.status(400).json({ error: 'Missing or invalid final menu item fields.' });
    return;
  }
  if (confirmationStatus !== 'planned' && confirmationStatus !== 'confirmed') {
    res.status(400).json({ error: 'Invalid confirmation status.' });
    return;
  }

  const record: FinalMenuItem = {
    id: itemId,
    sourceType,
    sourceId,
    foodGroupId,
    foodName,
    category,
    plannedQuantity,
    confirmationStatus,
    updatedAt: new Date().toISOString(),
  };

  const idx = store.finalMenu.findIndex((f) => f.id === itemId);
  if (idx === -1) store.finalMenu.push(record);
  else store.finalMenu[idx] = record;

  await saveStore(store);
  res.json({ id: itemId, item: record });
});

app.delete('/api/organiser/final-menu/:id', requireOrganiserAuth, async (req, res) => {
  const itemId = req.params.id;
  if (!isValidId(itemId)) {
    res.status(400).json({ error: 'Invalid final menu item ID.' });
    return;
  }
  store.finalMenu = store.finalMenu.filter((f) => f.id !== itemId);
  await saveStore(store);
  res.json({ ok: true });
});

app.post('/api/organiser/arrangements', requireOrganiserAuth, async (req, res) => {
  const itemName = sanitizeString(req.body?.itemName, VALIDATION_LIMITS.maxNameLength);
  const notes = sanitizeString(req.body?.notes ?? '', 200);
  const sortOrder = Number.isFinite(Number(req.body?.sortOrder))
    ? Math.max(0, Math.min(500, Math.round(Number(req.body.sortOrder))))
    : store.essentialArrangements.length + 1;

  if (!itemName) {
    res.status(400).json({ error: 'Arrangement name is required.' });
    return;
  }

  const id = makeSlugId('arr', itemName);
  const created: EssentialArrangement = {
    id,
    itemName,
    isCompleted: false,
    notes,
    sortOrder,
    updatedAt: new Date().toISOString(),
  };
  store.essentialArrangements.push(created);
  await saveStore(store);
  res.status(201).json({ id, item: created });
});

app.patch('/api/organiser/arrangements/:id', requireOrganiserAuth, async (req, res) => {
  const itemId = req.params.id;
  if (!isValidId(itemId)) {
    res.status(400).json({ error: 'Invalid arrangement ID.' });
    return;
  }
  const idx = store.essentialArrangements.findIndex((a) => a.id === itemId);
  if (idx === -1) {
    res.status(404).json({ error: 'Arrangement not found.' });
    return;
  }
  if (typeof req.body?.isCompleted !== 'boolean') {
    res.status(400).json({ error: 'isCompleted must be a boolean.' });
    return;
  }
  store.essentialArrangements[idx] = {
    ...store.essentialArrangements[idx],
    isCompleted: req.body.isCompleted,
    updatedAt: new Date().toISOString(),
  };
  await saveStore(store);
  res.json({ item: store.essentialArrangements[idx] });
});

app.delete('/api/organiser/arrangements/:id', requireOrganiserAuth, async (req, res) => {
  const itemId = req.params.id;
  if (!isValidId(itemId)) {
    res.status(400).json({ error: 'Invalid arrangement ID.' });
    return;
  }
  store.essentialArrangements = store.essentialArrangements.filter((a) => a.id !== itemId);
  await saveStore(store);
  res.json({ ok: true });
});

// ============================================================================
// VITE MIDDLEWARE (DEV) OR STATIC BUNDLE (PROD)
// ============================================================================

async function startServer(): Promise<void> {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.info(JSON.stringify({
      event: 'server_started',
      service: 'picnic-bites',
      host: '0.0.0.0',
      port: PORT,
      storage: SUPABASE_STORE_ENDPOINT && SUPABASE_SERVICE_ROLE_KEY ? 'supabase' : 'local-fallback',
    }));
  });
}

async function bootstrap(): Promise<void> {
  store = await loadStore();
  await startServer();
}

setInterval(() => {
  const now = Date.now();
  for (const [ip, tracker] of failedLoginTracker) {
    if (now >= tracker.resetAt) failedLoginTracker.delete(ip);
  }
  for (const [token, session] of sessions) {
    if (now >= session.expiresAt) sessions.delete(token);
  }
}, LOGIN_WINDOW_MS).unref();

void bootstrap();
