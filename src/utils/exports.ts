import {
  FOOD_CATEGORIES,
  FinalMenuItem,
  OrganiserSettings,
  PrivateContribution,
  PublicRecommendation,
} from '../types/picnic';

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Organiser-only CSV export of all private contributions.
 */
export function buildContributionsCsv(
  contributions: PrivateContribution[],
  recommendations: PublicRecommendation[],
): string {
  const groupNameMap = new Map(recommendations.map((r) => [r.id, r.foodGroupName]));
  const headers = [
    'Student Name',
    'Parent Name',
    'Original Food Name',
    'Grouped Food Item',
    'Category',
    'Servings (Children)',
    'Status',
    'Notes',
  ];

  const rows = contributions.map((c) => [
    escapeCsvCell(c.studentName),
    escapeCsvCell(c.parentName || ''),
    escapeCsvCell(c.originalFoodName),
    escapeCsvCell(groupNameMap.get(c.foodGroupId) || c.originalFoodName),
    escapeCsvCell(c.category),
    escapeCsvCell(c.quantity),
    escapeCsvCell(c.confirmationStatus),
    escapeCsvCell(c.notes || ''),
  ]);

  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

/**
 * Public-safe WhatsApp-formatted summary of the final menu.
 * NEVER includes student names, parent names, or private contributor notes.
 */
export function buildWhatsAppFinalMenuSummary(
  finalMenuItems: FinalMenuItem[],
  settings: Pick<OrganiserSettings, 'picnicTitle' | 'picnicDate' | 'picnicLocation' | 'expectedAttendance'>,
  publicUrl?: string,
): string {
  const lines: string[] = [];
  lines.push(`*${settings.picnicTitle || 'PicnicBites'} — Final Picnic Menu*`);
  if (settings.picnicDate) lines.push(`Date: ${settings.picnicDate}`);
  if (settings.picnicLocation) lines.push(`Location: ${settings.picnicLocation}`);
  lines.push(`Expected Attendance: ${settings.expectedAttendance} people`);
  lines.push('');

  for (const category of FOOD_CATEGORIES) {
    const items = finalMenuItems.filter((item) => item.category === category);
    if (items.length === 0) continue;
    lines.push(`*${category.toUpperCase()}*`);
    for (const item of items) {
      const qtyPart = item.plannedQuantity > 0 ? ` — ${item.plannedQuantity} servings` : '';
      const statusPart = item.confirmationStatus === 'confirmed' ? ' (Confirmed)' : '';
      lines.push(`• ${item.foodName}${qtyPart}${statusPart}`);
    }
    lines.push('');
  }

  if (publicUrl) {
    lines.push(`View & vote on PicnicBites: ${publicUrl}`);
  }

  return lines.join('\n').trim();
}

export function triggerCsvDownload(csvContent: string, filename: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
