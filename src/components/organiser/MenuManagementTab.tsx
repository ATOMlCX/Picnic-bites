import React, { useState } from 'react';
import { Check, Edit2, Lock, Plus, Trash2, Unlock, X } from 'lucide-react';
import {
  FOOD_CATEGORIES,
  FoodCategory,
  MenuItem,
  PublicSettings,
  VALIDATION_LIMITS,
} from '../../types/picnic';
import {
  addMenuItem,
  deleteMenuItem,
  getApprovalPercentage,
  updateMenuItem,
} from '../../services/picnicService';

interface MenuManagementTabProps {
  menuItems: MenuItem[];
  publicSettings: PublicSettings;
  onToggleVoting: () => void;
}

export function MenuManagementTab({
  menuItems,
  publicSettings,
  onToggleVoting,
}: MenuManagementTabProps) {
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<FoodCategory>('Snacks');
  const [newDesc, setNewDesc] = useState('');
  const [adding, setAdding] = useState(false);
  const [formError, setFormError] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editCategory, setEditCategory] = useState<FoodCategory>('Lunch');
  const [editDesc, setEditDesc] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const overallTotal = publicSettings.overallMenuLikes + publicSettings.overallMenuDislikes;
  const approvalPct = getApprovalPercentage(
    publicSettings.overallMenuLikes,
    publicSettings.overallMenuDislikes,
  );

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      setFormError('Please enter a dish name.');
      return;
    }
    setFormError('');
    setAdding(true);
    try {
      await addMenuItem({
        foodName: newName.trim(),
        category: newCategory,
        description: newDesc.trim(),
        sortOrder: menuItems.length + 1,
      });
      setNewName('');
      setNewDesc('');
    } catch {
      setFormError('Unable to add menu item right now.');
    } finally {
      setAdding(false);
    }
  };

  const startEdit = (item: MenuItem) => {
    setEditingId(item.id);
    setEditName(item.foodName);
    setEditCategory(item.category);
    setEditDesc(item.description);
  };

  const saveEdit = async (itemId: string) => {
    if (!editName.trim()) return;
    await updateMenuItem(itemId, {
      foodName: editName.trim(),
      category: editCategory,
      description: editDesc.trim(),
    });
    setEditingId(null);
  };

  const sortedItems = [...menuItems].sort((a, b) => a.sortOrder - b.sortOrder);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[#E7E1D8]">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#1C1917]">Menu Management</h2>
          <p className="text-sm text-[#57534E] mt-0.5">
            Add, edit, recategorise, or remove decided dishes and control public voting.
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleVoting}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-colors min-h-[44px] cursor-pointer ${
            publicSettings.votingStatus === 'open'
              ? 'bg-[#1B4332] text-white hover:bg-[#133124]'
              : 'bg-[#D95D1E] text-white hover:bg-[#B94B14]'
          }`}
        >
          {publicSettings.votingStatus === 'open' ? (
            <>
              <Unlock className="w-4 h-4" aria-hidden="true" />
              <span>Voting Open — Click to Close</span>
            </>
          ) : (
            <>
              <Lock className="w-4 h-4" aria-hidden="true" />
              <span>Voting Closed — Click to Open</span>
            </>
          )}
        </button>
      </div>

      {/* Overall Voting Summary Strip */}
      <div className="bg-white border border-[#E7E1D8] rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#57534E]">Overall Menu Voting Summary</p>
          <p className="text-sm text-[#1C1917] mt-1 tabular-nums">
            <strong className="text-[#1B4332]">{publicSettings.overallMenuLikes} likes</strong> ·{' '}
            <strong className="text-[#D95D1E]">{publicSettings.overallMenuDislikes} dislikes</strong>{' '}
            · <strong>{overallTotal} total votes</strong> ({overallTotal > 0 ? `${approvalPct}%` : '0%'}{' '}
            approval)
          </p>
        </div>
        <span className="text-xs font-semibold text-[#57534E]">
          Status:{' '}
          <strong className={publicSettings.votingStatus === 'open' ? 'text-[#1B4332]' : 'text-[#D95D1E]'}>
            {publicSettings.votingStatus === 'open' ? 'Open for Visitors' : 'Closed'}
          </strong>
        </span>
      </div>

      {/* Add Decided Dish Form */}
      <form
        onSubmit={handleAdd}
        className="bg-white border border-[#E7E1D8] rounded-xl p-5 sm:p-6 space-y-4"
      >
        <h3 className="text-base font-bold text-[#1C1917]">Add Decided Menu Item</h3>
        {formError && <p className="text-xs font-medium text-[#9A3412]">{formError}</p>}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="new-dish-name" className="block text-xs font-semibold text-[#1C1917] mb-1">
              Dish Name
            </label>
            <input
              id="new-dish-name"
              type="text"
              maxLength={VALIDATION_LIMITS.maxNameLength}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Veg Pulao"
              className="w-full px-3 py-2.5 rounded-lg bg-[#FAF7F2] border border-[#E7E1D8] text-sm min-h-[42px]"
            />
          </div>

          <div>
            <label htmlFor="new-dish-cat" className="block text-xs font-semibold text-[#1C1917] mb-1">
              Category
            </label>
            <select
              id="new-dish-cat"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value as FoodCategory)}
              className="w-full px-3 py-2.5 rounded-lg bg-[#FAF7F2] border border-[#E7E1D8] text-sm min-h-[42px]"
            >
              {FOOD_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="new-dish-desc" className="block text-xs font-semibold text-[#1C1917] mb-1">
              Short Description
            </label>
            <input
              id="new-dish-desc"
              type="text"
              maxLength={VALIDATION_LIMITS.maxDescriptionLength}
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Brief menu note"
              className="w-full px-3 py-2.5 rounded-lg bg-[#FAF7F2] border border-[#E7E1D8] text-sm min-h-[42px]"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={adding}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#D95D1E] text-white text-sm font-semibold hover:bg-[#B94B14] transition-colors min-h-[42px] disabled:opacity-60 cursor-pointer"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>{adding ? 'Adding...' : 'Add to Decided Menu'}</span>
        </button>
      </form>

      {/* Existing Menu Table */}
      <div className="bg-white border border-[#E7E1D8] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E7E1D8] bg-[#FAF7F2] text-xs font-semibold text-[#57534E]">
                <th className="py-3 px-4">Dish</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4 text-right">Votes</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EAE1] text-sm">
              {sortedItems.map((item) => {
                const isEditing = editingId === item.id;
                return (
                  <tr key={item.id} className="hover:bg-[#FAF7F2]/60">
                    <td className="py-3.5 px-4">
                      {isEditing ? (
                        <div className="space-y-2">
                          <input
                            type="text"
                            aria-label="Edit dish name"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded border border-[#E7E1D8] text-sm"
                          />
                          <input
                            type="text"
                            aria-label="Edit dish description"
                            value={editDesc}
                            onChange={(e) => setEditDesc(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded border border-[#E7E1D8] text-xs text-[#57534E]"
                          />
                        </div>
                      ) : (
                        <div>
                          <p className="font-semibold text-[#1C1917]">{item.foodName}</p>
                          {item.description && (
                            <p className="text-xs text-[#57534E] line-clamp-1">{item.description}</p>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {isEditing ? (
                        <select
                          aria-label="Edit dish category"
                          value={editCategory}
                          onChange={(e) => setEditCategory(e.target.value as FoodCategory)}
                          className="px-2.5 py-1.5 rounded border border-[#E7E1D8] text-xs bg-white"
                        >
                          {FOOD_CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-xs font-medium text-[#57534E]">{item.category}</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                      <span className="text-[#1B4332] font-semibold">+{item.likeCount}</span>
                      <span className="text-[#A8A29E] mx-1.5">/</span>
                      <span className="text-[#D95D1E] font-semibold">-{item.dislikeCount}</span>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      {isEditing ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void saveEdit(item.id)}
                            aria-label={`Save changes to ${item.foodName}`}
                            className="p-2 rounded-lg bg-[#1B4332] text-white hover:bg-[#133124] cursor-pointer"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            aria-label="Cancel editing"
                            className="p-2 rounded-lg border border-[#E7E1D8] text-[#57534E] hover:bg-[#F3EDE3] cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ) : confirmDeleteId === item.id ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={async () => {
                              await deleteMenuItem(item.id);
                              setConfirmDeleteId(null);
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-[#D95D1E] text-white text-xs font-semibold cursor-pointer"
                          >
                            Confirm Remove
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2.5 py-1.5 rounded-lg border border-[#E7E1D8] text-xs text-[#57534E] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => startEdit(item)}
                            aria-label={`Edit ${item.foodName}`}
                            className="p-2 rounded-lg text-[#57534E] hover:text-[#1C1917] hover:bg-[#F3EDE3] cursor-pointer"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(item.id)}
                            aria-label={`Remove ${item.foodName}`}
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
      </div>
    </div>
  );
}
