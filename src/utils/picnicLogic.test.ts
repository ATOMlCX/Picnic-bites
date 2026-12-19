import test from 'node:test';
import assert from 'node:assert/strict';
import {
  areFoodNamesCompatible,
  calculateFoodSimilarity,
  findAutoMatchGroup,
  normalizeFoodKey,
  suggestPossibleGroupings,
} from './foodGrouping';
import {
  computeCategoryCoverages,
  computeItemCoverages,
  computeOverallServingSummary,
} from './servingCalculator';
import { buildContributionsCsv, buildWhatsAppFinalMenuSummary } from './exports';
import { INITIAL_DECIDED_MENU, INITIAL_ESSENTIAL_ARRANGEMENTS } from '../data/initialData';
import { FinalMenuItem, PrivateContribution, PublicRecommendation } from '../types/picnic';

test('preloaded menu matches exact specification and omits excluded items', () => {
  assert.equal(INITIAL_DECIDED_MENU.length, 11);
  const names = INITIAL_DECIDED_MENU.map((m) => m.foodName);
  assert.deepEqual(names, [
    'Chowmein & Manchurian',
    'Cheese Sandwich',
    'Christmas Cake',
    'Chips',
    'Cold Drinks',
    'Veg Biryani',
    'Chole Bhature',
    'Paneer Butter Masala',
    'Mushroom Masala',
    'Green Chutney',
    'Gulab Jamun',
  ]);

  const forbidden = ['samosa', 'kachori', 'biscuit', 'water'];
  for (const term of forbidden) {
    assert.equal(
      names.some((n) => n.toLowerCase().includes(term)),
      false,
      `Menu must not contain ${term}`,
    );
  }

  for (const item of INITIAL_DECIDED_MENU) {
    assert.ok(
      item.imageUrl.startsWith('/src/assets/images/') && item.imageUrl.endsWith('.jpg'),
      `Expected real photo URL for ${item.foodName}, got "${item.imageUrl}"`,
    );
  }

  for (const item of INITIAL_DECIDED_MENU) {
    assert.ok(
      item.imageUrl.startsWith('/src/assets/images/') && item.imageUrl.endsWith('.jpg'),
      `Expected real photo URL for ${item.foodName}, got "${item.imageUrl}"`,
    );
  }

  assert.equal(
    INITIAL_ESSENTIAL_ARRANGEMENTS.some((a) => a.itemName === 'Drinking water'),
    true,
  );
});

test('food grouping detects spacing, spelling, and plural matches', () => {
  assert.equal(normalizeFoodKey('Gulab Jamun'), normalizeFoodKey('Gulabjamun'));
  assert.equal(normalizeFoodKey('Puri'), normalizeFoodKey('Poori'));
  assert.equal(normalizeFoodKey('Samosas'), normalizeFoodKey('Samosa'));
  assert.ok(calculateFoodSimilarity('Gulab Jamun', 'Gulabjamun') >= 0.95);
  assert.ok(calculateFoodSimilarity('Puri', 'Poori') >= 0.95);
});

test('food grouping keeps distinct dish variants strictly separate', () => {
  assert.equal(areFoodNamesCompatible('Veg Sandwich', 'Chicken Sandwich'), false);
  assert.equal(areFoodNamesCompatible('Chocolate Cake', 'Vanilla Cake'), false);

  const existing: PublicRecommendation[] = [
    {
      id: 'rec-1',
      foodGroupName: 'Veg Sandwich',
      normalizedKey: 'veg sandwich',
      category: 'Breakfast',
      totalServings: 12,
      contributorCount: 1,
      likeCount: 2,
      dislikeCount: 0,
      visibilityStatus: 'visible',
      imageUrl: '',
      illustrationKey: 'sandwich',
    },
    {
      id: 'rec-2',
      foodGroupName: 'Chocolate Cake',
      normalizedKey: 'chocolate cake',
      category: 'Desserts',
      totalServings: 16,
      contributorCount: 1,
      likeCount: 4,
      dislikeCount: 0,
      visibilityStatus: 'visible',
      imageUrl: '',
      illustrationKey: 'cake',
    },
  ];

  assert.equal(findAutoMatchGroup('Chicken Sandwich', 'Breakfast', existing), null);
  assert.equal(findAutoMatchGroup('Vanilla Cake', 'Desserts', existing), null);
  assert.equal(findAutoMatchGroup('Veg Sandwiches', 'Breakfast', existing)?.id, 'rec-1');
});

test('merge suggestions pair transliteration duplicates without pairing distinct flavors', () => {
  const groups: PublicRecommendation[] = [
    {
      id: 'a',
      foodGroupName: 'Puri',
      normalizedKey: 'puri',
      category: 'Lunch',
      totalServings: 20,
      contributorCount: 2,
      likeCount: 3,
      dislikeCount: 0,
      visibilityStatus: 'visible',
      imageUrl: '',
      illustrationKey: 'default',
    },
    {
      id: 'b',
      foodGroupName: 'Poori',
      normalizedKey: 'poori',
      category: 'Lunch',
      totalServings: 15,
      contributorCount: 1,
      likeCount: 1,
      dislikeCount: 0,
      visibilityStatus: 'visible',
      imageUrl: '',
      illustrationKey: 'default',
    },
    {
      id: 'c',
      foodGroupName: 'Chocolate Cake',
      normalizedKey: 'chocolate cake',
      category: 'Desserts',
      totalServings: 10,
      contributorCount: 1,
      likeCount: 2,
      dislikeCount: 0,
      visibilityStatus: 'visible',
      imageUrl: '',
      illustrationKey: 'cake',
    },
    {
      id: 'd',
      foodGroupName: 'Vanilla Cake',
      normalizedKey: 'vanilla cake',
      category: 'Desserts',
      totalServings: 10,
      contributorCount: 1,
      likeCount: 2,
      dislikeCount: 0,
      visibilityStatus: 'visible',
      imageUrl: '',
      illustrationKey: 'cake',
    },
  ];

  const suggestions = suggestPossibleGroupings(groups);
  assert.equal(suggestions.length, 1);
  assert.equal(suggestions[0].primaryId, 'a');
  assert.equal(suggestions[0].secondaryId, 'b');
});

test('serving calculator evaluates shared category benchmarks and traffic-light coverage', () => {
  const plan: FinalMenuItem[] = [
    {
      id: 'f1',
      sourceType: 'decided_menu',
      sourceId: 'menu-veg-biryani',
      foodGroupId: 'menu-veg-biryani',
      foodName: 'Veg Biryani',
      category: 'Lunch',
      plannedQuantity: 20,
      confirmationStatus: 'confirmed',
    },
    {
      id: 'f2',
      sourceType: 'decided_menu',
      sourceId: 'menu-chole-bhature',
      foodGroupId: 'menu-chole-bhature',
      foodName: 'Chole Bhature',
      category: 'Lunch',
      plannedQuantity: 20,
      confirmationStatus: 'confirmed',
    },
    {
      id: 'f3',
      sourceType: 'decided_menu',
      sourceId: 'menu-gulab-jamun',
      foodGroupId: 'menu-gulab-jamun',
      foodName: 'Gulab Jamun',
      category: 'Desserts',
      plannedQuantity: 30,
      confirmationStatus: 'planned',
    },
    {
      id: 'f4',
      sourceType: 'decided_menu',
      sourceId: 'menu-chips',
      foodGroupId: 'menu-chips',
      foodName: 'Chips',
      category: 'Snacks',
      plannedQuantity: 10,
      confirmationStatus: 'planned',
    },
  ];

  const itemCov = computeItemCoverages(plan, 40, []);
  assert.equal(itemCov[0].status, 'sufficient');
  assert.equal(itemCov[2].status, 'slightly_insufficient');
  assert.equal(itemCov[3].status, 'significantly_insufficient');

  const catCov = computeCategoryCoverages(plan, 40, []);
  assert.equal(catCov.find((c) => c.category === 'Lunch')?.status, 'sufficient');

  const summary = computeOverallServingSummary(plan, 40, []);
  assert.equal(summary.totalPlannedServings, 80);
  assert.equal(summary.confirmedCount, 2);
});

test('exports preserve CSV formatting and omit private names from public WhatsApp summaries', () => {
  const contributions: PrivateContribution[] = [
    {
      id: 'c1',
      studentName: 'Student One',
      parentName: 'Parent One',
      originalFoodName: 'Fruit Bowl',
      category: 'Snacks',
      quantity: 18,
      notes: 'Cut fresh, chilled',
      foodGroupId: 'rec-fruit',
      confirmationStatus: 'confirmed',
    },
  ];
  const recs: PublicRecommendation[] = [
    {
      id: 'rec-fruit',
      foodGroupName: 'Fruit Bowl',
      normalizedKey: 'fruit bowl',
      category: 'Snacks',
      totalServings: 18,
      contributorCount: 1,
      likeCount: 3,
      dislikeCount: 0,
      visibilityStatus: 'visible',
      imageUrl: '',
      illustrationKey: 'default',
    },
  ];

  const csv = buildContributionsCsv(contributions, recs);
  assert.ok(csv.includes('Student One'));
  assert.ok(csv.includes('"Cut fresh, chilled"'));

  const finalMenu: FinalMenuItem[] = [
    {
      id: 'fm1',
      sourceType: 'recommendation',
      sourceId: 'rec-fruit',
      foodGroupId: 'rec-fruit',
      foodName: 'Fruit Bowl',
      category: 'Snacks',
      plannedQuantity: 18,
      confirmationStatus: 'confirmed',
    },
  ];
  const summary = buildWhatsAppFinalMenuSummary(finalMenu, {
    picnicTitle: 'Group Picnic',
    picnicDate: 'Sunday',
    picnicLocation: 'Park',
    expectedAttendance: 40,
  });
  assert.ok(summary.includes('Fruit Bowl'));
  assert.equal(summary.includes('Student One'), false);
  assert.equal(summary.includes('Parent One'), false);
});
