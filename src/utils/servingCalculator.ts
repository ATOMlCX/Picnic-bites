import {
  CategoryCoverage,
  CoverageStatus,
  FOOD_CATEGORIES,
  FinalMenuItem,
  FoodCategory,
  ItemCoverage,
  PublicRecommendation,
} from '../types/picnic';

export function getCoverageStatus(coveragePercent: number): CoverageStatus {
  if (coveragePercent >= 95) return 'sufficient';
  if (coveragePercent >= 65) return 'slightly_insufficient';
  return 'significantly_insufficient';
}

export function getCoverageLabel(status: CoverageStatus): string {
  switch (status) {
    case 'sufficient':
      return 'Sufficient';
    case 'slightly_insufficient':
      return 'Slightly insufficient';
    case 'significantly_insufficient':
      return 'Significantly insufficient';
  }
}

/**
 * Computes per-item serving coverage without assuming every individual dish
 * must feed 100% of attendees when multiple complementary dishes share a category.
 */
export function computeItemCoverages(
  finalMenuItems: FinalMenuItem[],
  expectedAttendance: number,
  recommendations: PublicRecommendation[],
): ItemCoverage[] {
  const safeAttendance = Math.max(1, Math.round(expectedAttendance));
  const recMap = new Map(recommendations.map((r) => [r.id, r]));

  const countByCategory = new Map<FoodCategory, number>();
  for (const cat of FOOD_CATEGORIES) countByCategory.set(cat, 0);
  for (const item of finalMenuItems) {
    countByCategory.set(item.category, (countByCategory.get(item.category) ?? 0) + 1);
  }

  return finalMenuItems.map((item) => {
    const itemsInCategory = countByCategory.get(item.category) ?? 1;
    // Shared buffet divisor: up to 3 dishes split the expected headcount cleanly
    const shareDivisor = Math.max(1, Math.min(itemsInCategory, 3));
    const benchmarkPerItem = Math.max(1, Math.ceil(safeAttendance / shareDivisor));
    const coveragePercent = Math.round((item.plannedQuantity / benchmarkPerItem) * 100);
    const linkedRec = recMap.get(item.foodGroupId);

    return {
      itemId: item.id,
      foodName: item.foodName,
      category: item.category,
      plannedQuantity: item.plannedQuantity,
      benchmarkPerItem,
      coveragePercent,
      status: getCoverageStatus(coveragePercent),
      contributorCount: linkedRec ? linkedRec.contributorCount : item.sourceType === 'decided_menu' ? 1 : 0,
    };
  });
}

/**
 * Computes category-level serving totals and coverage against expected attendance.
 */
export function computeCategoryCoverages(
  finalMenuItems: FinalMenuItem[],
  expectedAttendance: number,
  recommendations: PublicRecommendation[],
): CategoryCoverage[] {
  const safeAttendance = Math.max(1, Math.round(expectedAttendance));
  const recMap = new Map(recommendations.map((r) => [r.id, r]));

  return FOOD_CATEGORIES.map((category) => {
    const items = finalMenuItems.filter((item) => item.category === category);
    const totalServings = items.reduce((sum, item) => sum + Math.max(0, item.plannedQuantity), 0);
    const contributorCount = items.reduce((sum, item) => {
      const rec = recMap.get(item.foodGroupId);
      if (rec) return sum + rec.contributorCount;
      return sum + (item.plannedQuantity > 0 ? 1 : 0);
    }, 0);

    const coveragePercent = Math.round((totalServings / safeAttendance) * 100);
    return {
      category,
      itemCount: items.length,
      totalServings,
      contributorCount,
      coveragePercent,
      status: getCoverageStatus(coveragePercent),
    };
  });
}

export function computeOverallServingSummary(
  finalMenuItems: FinalMenuItem[],
  expectedAttendance: number,
  recommendations: PublicRecommendation[],
) {
  const categories = computeCategoryCoverages(finalMenuItems, expectedAttendance, recommendations);
  const items = computeItemCoverages(finalMenuItems, expectedAttendance, recommendations);
  const totalPlannedServings = finalMenuItems.reduce((sum, i) => sum + Math.max(0, i.plannedQuantity), 0);
  const confirmedCount = finalMenuItems.filter((i) => i.confirmationStatus === 'confirmed').length;
  const averageCategoryCoverage =
    categories.length > 0
      ? Math.round(categories.reduce((sum, c) => sum + Math.min(c.coveragePercent, 100), 0) / categories.length)
      : 0;

  return {
    expectedAttendance: Math.max(1, Math.round(expectedAttendance)),
    totalItems: finalMenuItems.length,
    confirmedCount,
    totalPlannedServings,
    averageCategoryCoverage,
    overallStatus: getCoverageStatus(averageCategoryCoverage),
    categories,
    items,
  };
}
