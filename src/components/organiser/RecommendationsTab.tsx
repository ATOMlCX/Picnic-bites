import { useMemo, useState } from 'react';
import {
  Check,
  Edit2,
  Eye,
  EyeOff,
  GitMerge,
  Split,
  Trash2,
  X,
} from 'lucide-react';
import {
  FOOD_CATEGORIES,
  FoodCategory,
  PrivateContribution,
  PublicRecommendation,
  VALIDATION_LIMITS,
} from '../../types/picnic';
import {
  deletePrivateContribution,
  mergeRecommendationGroups,
  renameRecommendationGroup,
  separateContributionToNewGroup,
  setRecommendationVisibility,
  updatePrivateContribution,
} from '../../services/picnicService';
import { suggestPossibleGroupings } from '../../utils/foodGrouping';

interface RecommendationsTabProps {
  recommendations: PublicRecommendation[];
  contributions: PrivateContribution[];
}

export function RecommendationsTab({
  recommendations,
  contributions,
}: RecommendationsTabProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [renameGroupId, setRenameGroupId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [renameCategory, setRenameCategory] = useState<FoodCategory>('Snacks');

  const [mergePrimaryId, setMergePrimaryId] = useState('');
  const [mergeSecondaryId, setMergeSecondaryId] = useState('');

  const [editingContribId, setEditingContribId] = useState<string | null>(null);
  const [editStudent, setEditStudent] = useState('');
  const [editParent, setEditParent] = useState('');
  const [editFood, setEditFood] = useState('');
  const [editQty, setEditQty] = useState('10');
  const [editNotes, setEditNotes] = useState('');
  const [editGroupId, setEditGroupId] = useState('');
  const [confirmDeleteContribId, setConfirmDeleteContribId] = useState<string | null>(null);

  const suggestions = useMemo(() => suggestPossibleGroupings(recommendations), [recommendations]);
  const recMap = useMemo(
    () => new Map(recommendations.map((r) => [r.id, r])),
    [recommendations],
  );

  const handleMerge = async (primaryId: string, secondaryId: string) => {
    if (!primaryId || !secondaryId || primaryId === secondaryId) return;
    setBusyId(secondaryId);
    try {
      await mergeRecommendationGroups(primaryId, secondaryId);
      setMergePrimaryId('');
      setMergeSecondaryId('');
    } finally {
      setBusyId(null);
    }
  };

  const startEditContribution = (c: PrivateContribution) => {
    setEditingContribId(c.id);
    setEditStudent(c.studentName);
    setEditParent(c.parentName);
    setEditFood(c.originalFoodName);
    setEditQty(String(c.quantity));
    setEditNotes(c.notes);
    setEditGroupId(c.foodGroupId);
  };

  const saveEditContribution = async (c: PrivateContribution) => {
    const parsedQty = Math.max(1, Math.min(VALIDATION_LIMITS.maxQuantity, Math.round(Number(editQty) || 1)));
    setBusyId(c.id);
    try {
      await updatePrivateContribution(c.id, c.foodGroupId, {
        studentName: editStudent.trim() || c.studentName,
        parentName: editParent.trim(),
        originalFoodName: editFood.trim() || c.originalFoodName,
        quantity: parsedQty,
        notes: editNotes.trim(),
        foodGroupId: editGroupId || c.foodGroupId,
      });
      setEditingContribId(null);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-8">
      <div className="pb-6 border-b border-[#E7E1D8]">
        <h2 className="font-display text-2xl font-bold text-[#1C1917]">
          Recommendation &amp; Contribution Management
        </h2>
        <p className="text-sm text-[#57534E] mt-0.5">
          Private student and parent contributor records are visible strictly inside this organiser
          dashboard. Merge similar foods, separate groups, or moderate public visibility below.
        </p>
      </div>

      {/* Intelligent Grouping Suggestions */}
      {suggestions.length > 0 && (
        <div className="bg-[#EAF3EE]/70 border border-[#1B4332]/20 rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-[#1B4332]">
            <GitMerge className="w-4 h-4" aria-hidden="true" />
            <span>Suggested Food Group Merges ({suggestions.length})</span>
          </div>
          <div className="space-y-2.5">
            {suggestions.map((s) => (
              <div
                key={`${s.primaryId}-${s.secondaryId}`}
                className="bg-white border border-[#E7E1D8] rounded-lg p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-semibold text-[#1C1917]">
                    Combine &ldquo;{s.secondaryName}&rdquo; into &ldquo;{s.primaryName}&rdquo;
                  </p>
                  <p className="text-xs text-[#57534E]">
                    {s.category} · {s.similarityScore}% match · {s.reason}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busyId === s.secondaryId}
                  onClick={() => void handleMerge(s.primaryId, s.secondaryId)}
                  className="px-3.5 py-2 rounded-lg bg-[#1B4332] text-white text-xs font-semibold hover:bg-[#133124] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {busyId === s.secondaryId ? 'Merging...' : 'Merge Groups'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Manual Merge Bar */}
      {recommendations.length >= 2 && (
        <div className="bg-white border border-[#E7E1D8] rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-[#1C1917]">Manual Group Merge</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div>
              <label htmlFor="merge-primary" className="block text-xs font-medium text-[#57534E] mb-1">
                Keep Group (Target)
              </label>
              <select
                id="merge-primary"
                value={mergePrimaryId}
                onChange={(e) => setMergePrimaryId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#FAF7F2] border border-[#E7E1D8] text-sm min-h-[42px]"
              >
                <option value="">Select primary group...</option>
                {recommendations.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.foodGroupName} ({r.category})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="merge-secondary" className="block text-xs font-medium text-[#57534E] mb-1">
                Merge Into Target (Will Be Combined)
              </label>
              <select
                id="merge-secondary"
                value={mergeSecondaryId}
                onChange={(e) => setMergeSecondaryId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#FAF7F2] border border-[#E7E1D8] text-sm min-h-[42px]"
              >
                <option value="">Select duplicate group...</option>
                {recommendations
                  .filter((r) => r.id !== mergePrimaryId)
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.foodGroupName} ({r.category})
                    </option>
                  ))}
              </select>
            </div>
            <button
              type="button"
              disabled={!mergePrimaryId || !mergeSecondaryId || mergePrimaryId === mergeSecondaryId}
              onClick={() => void handleMerge(mergePrimaryId, mergeSecondaryId)}
              className="px-4 py-2.5 rounded-lg bg-[#1C1917] text-white text-sm font-semibold hover:bg-[#332E2B] disabled:opacity-40 min-h-[42px] cursor-pointer"
            >
              Merge Selected Groups
            </button>
          </div>
        </div>
      )}

      {/* Public Food Groups Moderation */}
      <div className="bg-white border border-[#E7E1D8] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E7E1D8]">
          <h3 className="text-base font-bold text-[#1C1917]">
            Grouped Public Recommendations ({recommendations.length})
          </h3>
          <p className="text-xs text-[#57534E] mt-0.5">
            Rename groups, adjust categories, or hide/restore visibility on the public homepage.
          </p>
        </div>

        {recommendations.length === 0 ? (
          <p className="text-sm text-[#57534E] p-8 text-center">
            No food recommendations have been submitted yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E7E1D8] bg-[#FAF7F2] text-xs font-semibold text-[#57534E]">
                  <th className="py-3 px-4">Food Group</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4 text-right">Servings</th>
                  <th className="py-3 px-4 text-right">Contributors</th>
                  <th className="py-3 px-4 text-right">Votes</th>
                  <th className="py-3 px-4">Visibility</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EAE1]">
                {recommendations.map((rec) => {
                  const isRenaming = renameGroupId === rec.id;
                  return (
                    <tr key={rec.id} className="hover:bg-[#FAF7F2]/60">
                      <td className="py-3 px-4 font-semibold text-[#1C1917]">
                        {isRenaming ? (
                          <input
                            type="text"
                            aria-label="Rename food group"
                            value={renameValue}
                            onChange={(e) => setRenameValue(e.target.value)}
                            className="px-2.5 py-1.5 rounded border border-[#E7E1D8] text-sm w-44"
                          />
                        ) : (
                          rec.foodGroupName
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#57534E]">
                        {isRenaming ? (
                          <select
                            aria-label="Change group category"
                            value={renameCategory}
                            onChange={(e) => setRenameCategory(e.target.value as FoodCategory)}
                            className="px-2 py-1.5 rounded border border-[#E7E1D8] bg-white text-xs"
                          >
                            {FOOD_CATEGORIES.map((cat) => (
                              <option key={cat} value={cat}>
                                {cat}
                              </option>
                            ))}
                          </select>
                        ) : (
                          rec.category
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">{rec.totalServings}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {rec.contributorCount}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                        <span className="text-[#1B4332]">+{rec.likeCount}</span> /{' '}
                        <span className="text-[#D95D1E]">-{rec.dislikeCount}</span>
                      </td>
                      <td className="py-3 px-4 text-xs font-semibold">
                        <span
                          className={
                            rec.visibilityStatus === 'visible' ? 'text-[#1B4332]' : 'text-[#9A3412]'
                          }
                        >
                          {rec.visibilityStatus === 'visible' ? 'Visible' : 'Hidden'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {isRenaming ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={async () => {
                                await renameRecommendationGroup(rec.id, renameValue, renameCategory);
                                setRenameGroupId(null);
                              }}
                              aria-label={`Save rename for ${rec.foodGroupName}`}
                              className="p-2 rounded-lg bg-[#1B4332] text-white cursor-pointer"
                            >
                              <Check className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setRenameGroupId(null)}
                              aria-label="Cancel rename"
                              className="p-2 rounded-lg border border-[#E7E1D8] text-[#57534E] cursor-pointer"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setRenameGroupId(rec.id);
                                setRenameValue(rec.foodGroupName);
                                setRenameCategory(rec.category);
                              }}
                              aria-label={`Rename ${rec.foodGroupName}`}
                              className="p-2 rounded-lg text-[#57534E] hover:bg-[#F3EDE3] cursor-pointer"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void setRecommendationVisibility(
                                  rec.id,
                                  rec.visibilityStatus === 'visible' ? 'hidden' : 'visible',
                                )
                              }
                              aria-label={
                                rec.visibilityStatus === 'visible'
                                  ? `Hide ${rec.foodGroupName}`
                                  : `Restore ${rec.foodGroupName}`
                              }
                              className="p-2 rounded-lg text-[#57534E] hover:bg-[#F3EDE3] cursor-pointer"
                            >
                              {rec.visibilityStatus === 'visible' ? (
                                <EyeOff className="w-4 h-4" />
                              ) : (
                                <Eye className="w-4 h-4 text-[#1B4332]" />
                              )}
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Private Submissions Table (Organiser-Only PII) */}
      <div className="bg-white border border-[#E7E1D8] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E7E1D8]">
          <h3 className="text-base font-bold text-[#1C1917]">
            Private Individual Submissions ({contributions.length})
          </h3>
          <p className="text-xs text-[#57534E] mt-0.5">
            Original student and parent entries. Edit details, confirm, separate into a new group,
            move between groups, or delete inappropriate items.
          </p>
        </div>

        {contributions.length === 0 ? (
          <p className="text-sm text-[#57534E] p-8 text-center">No private submissions recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E7E1D8] bg-[#FAF7F2] text-xs font-semibold text-[#57534E]">
                  <th className="py-3 px-4">Student / Parent</th>
                  <th className="py-3 px-4">Original Food</th>
                  <th className="py-3 px-4">Grouped Item</th>
                  <th className="py-3 px-4 text-right">Qty</th>
                  <th className="py-3 px-4">Notes</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EAE1]">
                {contributions.map((c) => {
                  const group = recMap.get(c.foodGroupId);
                  const isEditing = editingContribId === c.id;
                  const canSeparate = Boolean(group && group.contributorCount > 1);

                  return (
                    <tr key={c.id} className="hover:bg-[#FAF7F2]/60 align-top">
                      <td className="py-3 px-4">
                        {isEditing ? (
                          <div className="space-y-1.5">
                            <input
                              type="text"
                              aria-label="Edit student name"
                              value={editStudent}
                              onChange={(e) => setEditStudent(e.target.value)}
                              className="w-36 px-2 py-1 rounded border border-[#E7E1D8] text-xs"
                            />
                            <input
                              type="text"
                              aria-label="Edit parent name"
                              value={editParent}
                              onChange={(e) => setEditParent(e.target.value)}
                              placeholder="Parent (optional)"
                              className="w-36 px-2 py-1 rounded border border-[#E7E1D8] text-xs"
                            />
                          </div>
                        ) : (
                          <div>
                            <p className="font-semibold text-[#1C1917]">{c.studentName}</p>
                            {c.parentName && (
                              <p className="text-xs text-[#57534E]">Parent: {c.parentName}</p>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4">
                        {isEditing ? (
                          <input
                            type="text"
                            aria-label="Edit original food name"
                            value={editFood}
                            onChange={(e) => setEditFood(e.target.value)}
                            className="w-36 px-2 py-1 rounded border border-[#E7E1D8] text-xs"
                          />
                        ) : (
                          <div>
                            <p className="font-medium text-[#1C1917]">{c.originalFoodName}</p>
                            <p className="text-xs text-[#57534E]">{c.category}</p>
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4">
                        {isEditing ? (
                          <select
                            aria-label="Move to food group"
                            value={editGroupId}
                            onChange={(e) => setEditGroupId(e.target.value)}
                            className="px-2 py-1 rounded border border-[#E7E1D8] bg-white text-xs max-w-[150px]"
                          >
                            {recommendations.map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.foodGroupName}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <div>
                            <p className="text-xs font-medium text-[#1B4332]">
                              {group?.foodGroupName ?? 'Unlinked'}
                            </p>
                            {group && (
                              <p className="text-[11px] font-mono text-[#57534E] tabular-nums">
                                +{group.likeCount} / -{group.dislikeCount}
                              </p>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {isEditing ? (
                          <input
                            type="number"
                            aria-label="Edit quantity"
                            min={1}
                            max={VALIDATION_LIMITS.maxQuantity}
                            value={editQty}
                            onChange={(e) => setEditQty(e.target.value)}
                            className="w-16 px-2 py-1 rounded border border-[#E7E1D8] text-xs text-right"
                          />
                        ) : (
                          c.quantity
                        )}
                      </td>

                      <td className="py-3 px-4 text-xs text-[#57534E] max-w-[180px]">
                        {isEditing ? (
                          <input
                            type="text"
                            aria-label="Edit notes"
                            value={editNotes}
                            onChange={(e) => setEditNotes(e.target.value)}
                            className="w-36 px-2 py-1 rounded border border-[#E7E1D8] text-xs"
                          />
                        ) : (
                          c.notes || '—'
                        )}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            void updatePrivateContribution(c.id, c.foodGroupId, {
                              confirmationStatus:
                                c.confirmationStatus === 'confirmed' ? 'pending' : 'confirmed',
                            })
                          }
                          className={`text-xs font-semibold px-2.5 py-1 rounded-md border transition-colors cursor-pointer ${
                            c.confirmationStatus === 'confirmed'
                              ? 'bg-[#EAF3EE] text-[#1B4332] border-[#1B4332]/20'
                              : 'bg-[#FAF7F2] text-[#57534E] border-[#E7E1D8] hover:text-[#1C1917]'
                          }`}
                        >
                          {c.confirmationStatus === 'confirmed' ? 'Confirmed' : 'Pending'}
                        </button>
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {isEditing ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={busyId === c.id}
                              onClick={() => void saveEditContribution(c)}
                              aria-label="Save contribution edit"
                              className="p-2 rounded-lg bg-[#1B4332] text-white cursor-pointer"
                            >
                              <Check className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingContribId(null)}
                              aria-label="Cancel edit"
                              className="p-2 rounded-lg border border-[#E7E1D8] text-[#57534E] cursor-pointer"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ) : confirmDeleteContribId === c.id ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={async () => {
                                await deletePrivateContribution(c.id, c.foodGroupId);
                                setConfirmDeleteContribId(null);
                              }}
                              className="px-2 py-1 rounded bg-[#D95D1E] text-white text-xs font-semibold cursor-pointer"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteContribId(null)}
                              className="px-2 py-1 rounded border border-[#E7E1D8] text-xs cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => startEditContribution(c)}
                              aria-label={`Edit submission by ${c.studentName}`}
                              className="p-2 rounded-lg text-[#57534E] hover:bg-[#F3EDE3] cursor-pointer"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            {canSeparate && (
                              <button
                                type="button"
                                onClick={() => void separateContributionToNewGroup(c)}
                                aria-label={`Separate ${c.originalFoodName} into its own group`}
                                title="Separate into its own food group"
                                className="p-2 rounded-lg text-[#57534E] hover:bg-[#F3EDE3] cursor-pointer"
                              >
                                <Split className="w-4 h-4" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteContribId(c.id)}
                              aria-label={`Delete submission by ${c.studentName}`}
                              className="p-2 rounded-lg text-[#57534E] hover:text-[#D95D1E] hover:bg-[#D95D1E]/10 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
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
