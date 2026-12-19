import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckSquare,
  Copy,
  Download,
  Plus,
  Printer,
  Square,
  Trash2,
} from 'lucide-react';
import {
  CoverageStatus,
  EssentialArrangement,
  FinalMenuItem,
  MenuItem,
  OrganiserSettings,
  PrivateContribution,
  PublicRecommendation,
  VALIDATION_LIMITS,
} from '../../types/picnic';
import {
  addEssentialArrangement,
  deleteEssentialArrangement,
  deleteFinalMenuItem,
  toggleEssentialArrangement,
  updateOrganiserSettings,
  upsertFinalMenuItem,
} from '../../services/picnicService';
import {
  computeOverallServingSummary,
  getCoverageLabel,
} from '../../utils/servingCalculator';
import {
  buildContributionsCsv,
  buildWhatsAppFinalMenuSummary,
  triggerCsvDownload,
} from '../../utils/exports';

function statusColorClass(status: CoverageStatus): string {
  switch (status) {
    case 'sufficient':
      return 'text-[#1B4332]';
    case 'slightly_insufficient':
      return 'text-[#B45309]';
    case 'significantly_insufficient':
      return 'text-[#B91C1C]';
  }
}

function statusBarClass(status: CoverageStatus): string {
  switch (status) {
    case 'sufficient':
      return 'bg-[#1B4332]';
    case 'slightly_insufficient':
      return 'bg-[#D97706]';
    case 'significantly_insufficient':
      return 'bg-[#DC2626]';
  }
}

interface FinalMenuTabProps {
  menuItems: MenuItem[];
  recommendations: PublicRecommendation[];
  finalMenu: FinalMenuItem[];
  organiserSettings: OrganiserSettings;
}

export function FinalMenuPlannerTab({
  menuItems,
  recommendations,
  finalMenu,
  organiserSettings,
}: FinalMenuTabProps) {
  const [attendanceDraft, setAttendanceDraft] = useState(
    String(organiserSettings.expectedAttendance || 40),
  );
  const [titleDraft, setTitleDraft] = useState(organiserSettings.picnicTitle);
  const [dateDraft, setDateDraft] = useState(organiserSettings.picnicDate);
  const [locationDraft, setLocationDraft] = useState(organiserSettings.picnicLocation);
  const [savingSettings, setSavingSettings] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const effectiveAttendance = Math.max(
    1,
    Math.min(VALIDATION_LIMITS.maxAttendance, Math.round(Number(attendanceDraft) || 40)),
  );

  const summary = useMemo(
    () => computeOverallServingSummary(finalMenu, effectiveAttendance, recommendations),
    [finalMenu, effectiveAttendance, recommendations],
  );

  const finalSourceIds = useMemo(() => new Set(finalMenu.map((f) => f.sourceId)), [finalMenu]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await updateOrganiserSettings({
        expectedAttendance: effectiveAttendance,
        picnicTitle: titleDraft.trim() || 'Tuition Group Annual Picnic',
        picnicDate: dateDraft.trim(),
        picnicLocation: locationDraft.trim(),
      });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2000);
    } finally {
      setSavingSettings(false);
    }
  };

  const addDecidedToFinal = async (dish: MenuItem) => {
    await upsertFinalMenuItem({
      sourceType: 'decided_menu',
      sourceId: dish.id,
      foodGroupId: dish.id,
      foodName: dish.foodName,
      category: dish.category,
      plannedQuantity: effectiveAttendance,
      confirmationStatus: 'confirmed',
    });
  };

  const addRecToFinal = async (rec: PublicRecommendation) => {
    await upsertFinalMenuItem({
      sourceType: 'recommendation',
      sourceId: rec.id,
      foodGroupId: rec.id,
      foodName: rec.foodGroupName,
      category: rec.category,
      plannedQuantity: rec.totalServings,
      confirmationStatus: 'planned',
    });
  };

  return (
    <div className="space-y-8">
      <div className="pb-6 border-b border-[#E7E1D8]">
        <h2 className="font-display text-2xl font-bold text-[#1C1917]">
          Final Menu Planner &amp; Serving Calculator
        </h2>
        <p className="text-sm text-[#57534E] mt-0.5">
          Select dishes from the decided menu or approved community suggestions, adjust planned
          servings, and monitor coverage by category.
        </p>
      </div>

      {/* Picnic Details & Expected Attendance */}
      <form
        onSubmit={handleSaveSettings}
        className="bg-white border border-[#E7E1D8] rounded-xl p-5 sm:p-6 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label htmlFor="expected-attendance" className="block text-xs font-semibold text-[#1C1917] mb-1">
              Expected Attendance (People)
            </label>
            <input
              id="expected-attendance"
              type="number"
              min={1}
              max={VALIDATION_LIMITS.maxAttendance}
              value={attendanceDraft}
              onChange={(e) => setAttendanceDraft(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg bg-[#FAF7F2] border border-[#E7E1D8] text-sm font-mono tabular-nums min-h-[42px]"
            />
          </div>
          <div>
            <label htmlFor="picnic-title" className="block text-xs font-semibold text-[#1C1917] mb-1">
              Picnic Title
            </label>
            <input
              id="picnic-title"
              type="text"
              maxLength={100}
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg bg-[#FAF7F2] border border-[#E7E1D8] text-sm min-h-[42px]"
            />
          </div>
          <div>
            <label htmlFor="picnic-date" className="block text-xs font-semibold text-[#1C1917] mb-1">
              Date (Optional)
            </label>
            <input
              id="picnic-date"
              type="text"
              maxLength={40}
              value={dateDraft}
              onChange={(e) => setDateDraft(e.target.value)}
              placeholder="e.g. Sunday, 20 Dec"
              className="w-full px-3 py-2.5 rounded-lg bg-[#FAF7F2] border border-[#E7E1D8] text-sm min-h-[42px]"
            />
          </div>
          <div>
            <label htmlFor="picnic-location" className="block text-xs font-semibold text-[#1C1917] mb-1">
              Location (Optional)
            </label>
            <input
              id="picnic-location"
              type="text"
              maxLength={120}
              value={locationDraft}
              onChange={(e) => setLocationDraft(e.target.value)}
              placeholder="e.g. Central Botanical Park"
              className="w-full px-3 py-2.5 rounded-lg bg-[#FAF7F2] border border-[#E7E1D8] text-sm min-h-[42px]"
            />
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={savingSettings}
            className="px-4 py-2.5 rounded-lg bg-[#1B4332] text-white text-xs sm:text-sm font-semibold hover:bg-[#133124] min-h-[42px] cursor-pointer"
          >
            {savingSettings ? 'Saving...' : 'Save Picnic Settings'}
          </button>
          {savedNotice && (
            <span className="text-xs font-semibold text-[#1B4332]">Settings saved</span>
          )}
        </div>
      </form>

      {/* Serving Coverage by Category (Color + Explicit Text Label) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {summary.categories.map((cat) => (
          <div key={cat.category} className="bg-white border border-[#E7E1D8] rounded-xl p-4 space-y-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-bold text-[#1C1917]">{cat.category}</h3>
              <span className={`text-xs font-semibold ${statusColorClass(cat.status)}`}>
                {getCoverageLabel(cat.status)}
              </span>
            </div>
            <p className="font-mono text-2xl font-bold text-[#1C1917] tabular-nums">
              {cat.totalServings}{' '}
              <span className="text-xs font-sans font-normal text-[#57534E]">
                / {effectiveAttendance} target
              </span>
            </p>
            <div className="h-2 w-full rounded-full bg-[#F3EDE3] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${statusBarClass(cat.status)}`}
                style={{ width: `${Math.min(100, cat.coveragePercent)}%` }}
              />
            </div>
            <p className="text-xs text-[#57534E] tabular-nums">
              {cat.itemCount} {cat.itemCount === 1 ? 'dish' : 'dishes'} · {cat.contributorCount}{' '}
              {cat.contributorCount === 1 ? 'source' : 'sources'} · {cat.coveragePercent}%
            </p>
          </div>
        ))}
      </div>

      {/* Add Dishes into Final Menu */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E7E1D8] rounded-xl p-5">
          <h3 className="text-sm font-bold text-[#1C1917] mb-3">Add from Decided Menu</h3>
          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
            {menuItems.map((dish) => {
              const added = finalSourceIds.has(dish.id);
              return (
                <div
                  key={dish.id}
                  className="flex items-center justify-between gap-2 py-2 border-b border-[#F0EAE1] last:border-b-0"
                >
                  <div>
                    <p className="text-sm font-medium text-[#1C1917]">{dish.foodName}</p>
                    <p className="text-xs text-[#57534E]">{dish.category}</p>
                  </div>
                  <button
                    type="button"
                    disabled={added}
                    onClick={() => void addDecidedToFinal(dish)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold min-h-[36px] whitespace-nowrap cursor-pointer ${
                      added
                        ? 'bg-[#EAF3EE] text-[#1B4332] cursor-default'
                        : 'bg-[#1C1917] text-white hover:bg-[#332E2B]'
                    }`}
                  >
                    {added ? 'Added' : '+ Add'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white border border-[#E7E1D8] rounded-xl p-5">
          <h3 className="text-sm font-bold text-[#1C1917] mb-3">
            Add Approved Community Recommendations
          </h3>
          {recommendations.filter((r) => r.visibilityStatus === 'visible').length === 0 ? (
            <p className="text-sm text-[#57534E] py-6 text-center">
              No visible community recommendations yet.
            </p>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {recommendations
                .filter((r) => r.visibilityStatus === 'visible')
                .map((rec) => {
                  const added = finalSourceIds.has(rec.id);
                  return (
                    <div
                      key={rec.id}
                      className="flex items-center justify-between gap-2 py-2 border-b border-[#F0EAE1] last:border-b-0"
                    >
                      <div>
                        <p className="text-sm font-medium text-[#1C1917]">{rec.foodGroupName}</p>
                        <p className="text-xs text-[#57534E] tabular-nums">
                          {rec.category} · {rec.totalServings} servings · +{rec.likeCount} likes
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={added}
                        onClick={() => void addRecToFinal(rec)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold min-h-[36px] whitespace-nowrap cursor-pointer ${
                          added
                            ? 'bg-[#EAF3EE] text-[#1B4332] cursor-default'
                            : 'bg-[#D95D1E] text-white hover:bg-[#B94B14]'
                        }`}
                      >
                        {added ? 'Added' : '+ Add'}
                      </button>
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      </div>

      {/* Selected Final Menu Table */}
      <div className="bg-white border border-[#E7E1D8] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E7E1D8] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-[#1C1917]">
              Final Picnic Menu ({finalMenu.length} items)
            </h3>
            <p className="text-xs text-[#57534E]">
              {summary.confirmedCount} confirmed · {summary.totalPlannedServings} total planned
              servings
            </p>
          </div>
        </div>

        {finalMenu.length === 0 ? (
          <p className="text-sm text-[#57534E] p-8 text-center">
            Select dishes above to assemble your final picnic menu.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E7E1D8] bg-[#FAF7F2] text-xs font-semibold text-[#57534E]">
                  <th className="py-3 px-4">Dish</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Planned Servings</th>
                  <th className="py-3 px-4">Coverage</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EAE1]">
                {finalMenu.map((item) => {
                  const cov = summary.items.find((c) => c.itemId === item.id);
                  return (
                    <tr key={item.id} className="hover:bg-[#FAF7F2]/60">
                      <td className="py-3 px-4">
                        <p className="font-semibold text-[#1C1917]">{item.foodName}</p>
                        <p className="text-xs text-[#57534E]">
                          {item.sourceType === 'decided_menu' ? 'Decided Menu' : 'Community Idea'}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-xs text-[#57534E]">{item.category}</td>
                      <td className="py-3 px-4">
                        <input
                          type="number"
                          aria-label={`Planned servings for ${item.foodName}`}
                          min={0}
                          max={2000}
                          defaultValue={item.plannedQuantity}
                          onBlur={(e) => {
                            const val = Math.max(0, Math.min(2000, Math.round(Number(e.target.value) || 0)));
                            if (val !== item.plannedQuantity) {
                              void upsertFinalMenuItem({ ...item, plannedQuantity: val });
                            }
                          }}
                          className="w-24 px-2.5 py-1.5 rounded border border-[#E7E1D8] text-sm font-mono tabular-nums bg-white"
                        />
                      </td>
                      <td className="py-3 px-4 text-xs">
                        {cov && (
                          <span className={`font-semibold ${statusColorClass(cov.status)}`}>
                            {getCoverageLabel(cov.status)} ({cov.coveragePercent}%)
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() =>
                            void upsertFinalMenuItem({
                              ...item,
                              confirmationStatus:
                                item.confirmationStatus === 'confirmed' ? 'planned' : 'confirmed',
                            })
                          }
                          className={`px-2.5 py-1.5 rounded-md text-xs font-semibold border cursor-pointer ${
                            item.confirmationStatus === 'confirmed'
                              ? 'bg-[#EAF3EE] text-[#1B4332] border-[#1B4332]/25'
                              : 'bg-[#FAF7F2] text-[#57534E] border-[#E7E1D8]'
                          }`}
                        >
                          {item.confirmationStatus === 'confirmed' ? 'Confirmed' : 'Planned'}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => void deleteFinalMenuItem(item.id)}
                          aria-label={`Remove ${item.foodName} from final menu`}
                          className="p-2 rounded-lg text-[#57534E] hover:text-[#D95D1E] hover:bg-[#D95D1E]/10 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

interface EssentialsAndExportsProps {
  arrangements: EssentialArrangement[];
  contributions: PrivateContribution[];
  recommendations: PublicRecommendation[];
  finalMenu: FinalMenuItem[];
  organiserSettings: OrganiserSettings;
}

export function EssentialsAndExportsTab({
  arrangements,
  contributions,
  recommendations,
  finalMenu,
  organiserSettings,
}: EssentialsAndExportsProps) {
  const [newItemName, setNewItemName] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [adding, setAdding] = useState(false);
  const [copiedWhatsApp, setCopiedWhatsApp] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const sortedArrangements = [...arrangements].sort((a, b) => a.sortOrder - b.sortOrder);
  const completedCount = sortedArrangements.filter((a) => a.isCompleted).length;

  const publicUrl = `${window.location.origin}${window.location.pathname}`;
  const whatsAppPreview = useMemo(
    () => buildWhatsAppFinalMenuSummary(finalMenu, organiserSettings, publicUrl),
    [finalMenu, organiserSettings, publicUrl],
  );

  const handleAddArrangement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemName.trim()) return;
    setAdding(true);
    try {
      await addEssentialArrangement(newItemName.trim(), newNotes.trim(), arrangements.length + 1);
      setNewItemName('');
      setNewNotes('');
    } finally {
      setAdding(false);
    }
  };

  const handleDownloadCsv = () => {
    const csv = buildContributionsCsv(contributions, recommendations);
    triggerCsvDownload(csv, 'picnicbites-private-contributions.csv');
  };

  const handleCopyWhatsApp = async () => {
    try {
      await navigator.clipboard.writeText(whatsAppPreview);
      setCopiedWhatsApp(true);
      setTimeout(() => setCopiedWhatsApp(false), 2200);
    } catch {
      // Ignore clipboard fallback
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      // Ignore clipboard fallback
    }
  };

  return (
    <div className="space-y-8">
      <div className="pb-6 border-b border-[#E7E1D8]">
        <h2 className="font-display text-2xl font-bold text-[#1C1917]">
          Essential Arrangements &amp; Exports
        </h2>
        <p className="text-sm text-[#57534E] mt-0.5">
          Track non-food essentials like drinking water separately from food voting, and export your
          final picnic lists safely.
        </p>
      </div>

      {/* Essential Arrangements Checklist */}
      <div className="bg-white border border-[#E7E1D8] rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-[#1C1917]">
              Essential Picnic Arrangements (Organiser Checklist)
            </h3>
            <p className="text-xs text-[#57534E] mt-0.5">
              Drinking water and supplies are managed here and never appear in public food voting.
            </p>
          </div>
          <span className="font-mono text-xs font-semibold text-[#1B4332] tabular-nums">
            {completedCount} / {sortedArrangements.length} arranged
          </span>
        </div>

        <div className="divide-y divide-[#F0EAE1]">
          {sortedArrangements.map((item) => (
            <div
              key={item.id}
              className="py-3 flex items-start justify-between gap-3"
            >
              <button
                type="button"
                onClick={() => void toggleEssentialArrangement(item.id, !item.isCompleted)}
                className="flex items-start gap-3 text-left flex-1 cursor-pointer min-h-[40px]"
              >
                {item.isCompleted ? (
                  <CheckSquare className="w-5 h-5 text-[#1B4332] shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <Square className="w-5 h-5 text-[#A8A29E] shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <div>
                  <p
                    className={`text-sm font-semibold ${
                      item.isCompleted ? 'line-through text-[#57534E]' : 'text-[#1C1917]'
                    }`}
                  >
                    {item.itemName}
                  </p>
                  {item.notes && <p className="text-xs text-[#57534E] mt-0.5">{item.notes}</p>}
                </div>
              </button>

              <button
                type="button"
                onClick={() => void deleteEssentialArrangement(item.id)}
                aria-label={`Remove ${item.itemName}`}
                className="p-2 rounded-lg text-[#57534E] hover:text-[#D95D1E] hover:bg-[#D95D1E]/10 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>

        <form onSubmit={handleAddArrangement} className="pt-4 border-t border-[#F0EAE1] grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            aria-label="New arrangement item name"
            maxLength={VALIDATION_LIMITS.maxNameLength}
            value={newItemName}
            onChange={(e) => setNewItemName(e.target.value)}
            placeholder="Add essential item (e.g. Serving spoons)"
            className="px-3 py-2.5 rounded-lg bg-[#FAF7F2] border border-[#E7E1D8] text-sm min-h-[42px]"
          />
          <input
            type="text"
            aria-label="Arrangement notes"
            maxLength={200}
            value={newNotes}
            onChange={(e) => setNewNotes(e.target.value)}
            placeholder="Optional notes"
            className="px-3 py-2.5 rounded-lg bg-[#FAF7F2] border border-[#E7E1D8] text-sm min-h-[42px]"
          />
          <button
            type="submit"
            disabled={adding || !newItemName.trim()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#1B4332] text-white text-sm font-semibold hover:bg-[#133124] disabled:opacity-50 min-h-[42px] cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add Item</span>
          </button>
        </form>
      </div>

      {/* Exports & Sharing Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E7E1D8] rounded-xl p-5 sm:p-6 space-y-4">
          <h3 className="text-base font-bold text-[#1C1917]">Exports &amp; Links</h3>
          <p className="text-xs text-[#57534E] leading-relaxed">
            Private CSV exports include contributor names for organiser coordination. Printable PDF
            and WhatsApp summaries strictly exclude student and parent names.
          </p>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="w-full inline-flex items-center justify-between px-4 py-3 rounded-lg border border-[#E7E1D8] bg-[#FAF7F2] hover:bg-[#F3EDE3] text-sm font-semibold text-[#1C1917] transition-colors min-h-[46px] cursor-pointer"
            >
              <span>Download Contributions CSV (Organiser Only)</span>
              <Download className="w-4 h-4 text-[#1B4332]" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="w-full inline-flex items-center justify-between px-4 py-3 rounded-lg border border-[#E7E1D8] bg-[#FAF7F2] hover:bg-[#F3EDE3] text-sm font-semibold text-[#1C1917] transition-colors min-h-[46px] cursor-pointer"
            >
              <span>Printable PDF of Final Menu (Public Safe)</span>
              <Printer className="w-4 h-4 text-[#D95D1E]" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={handleCopyLink}
              className="w-full inline-flex items-center justify-between px-4 py-3 rounded-lg border border-[#E7E1D8] bg-[#FAF7F2] hover:bg-[#F3EDE3] text-sm font-semibold text-[#1C1917] transition-colors min-h-[46px] cursor-pointer"
            >
              <span>{copiedLink ? 'Public Website Link Copied!' : 'Copy Public Website Link'}</span>
              {copiedLink ? (
                <Check className="w-4 h-4 text-[#1B4332]" aria-hidden="true" />
              ) : (
                <Copy className="w-4 h-4 text-[#57534E]" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* WhatsApp Summary */}
        <div className="bg-white border border-[#E7E1D8] rounded-xl p-5 sm:p-6 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h3 className="text-base font-bold text-[#1C1917]">WhatsApp Final Menu Summary</h3>
            <button
              type="button"
              onClick={handleCopyWhatsApp}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1B4332] text-white text-xs font-semibold hover:bg-[#133124] min-h-[38px] cursor-pointer"
            >
              {copiedWhatsApp ? (
                <>
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Copy for WhatsApp</span>
                </>
              )}
            </button>
          </div>
          <pre className="flex-1 whitespace-pre-wrap font-mono text-xs text-[#1C1917] bg-[#FAF7F2] border border-[#E7E1D8] rounded-lg p-3.5 max-h-60 overflow-y-auto">
            {whatsAppPreview}
          </pre>
        </div>
      </div>
    </div>
  );
}
