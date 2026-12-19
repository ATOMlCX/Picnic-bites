import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, Loader2, Lock, Plus, Trash2, X } from 'lucide-react';
import {
  FOOD_CATEGORIES,
  FoodCategory,
  SubmissionFoodDraft,
  VALIDATION_LIMITS,
} from '../types/picnic';
import {
  submitFoodRecommendations,
  SubmitContributionResult,
} from '../services/picnicService';

interface SuggestFoodModalProps {
  open: boolean;
  onClose: () => void;
  onSubmitted?: () => void;
}

function createEmptyDraft(): SubmissionFoodDraft {
  return {
    id: `draft_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    foodName: '',
    category: 'Snacks',
    quantity: '',
    notes: '',
  };
}

export function SuggestFoodModal({ open, onClose, onSubmitted }: SuggestFoodModalProps) {
  const [studentName, setStudentName] = useState('');
  const [parentName, setParentName] = useState('');
  const [items, setItems] = useState<SubmissionFoodDraft[]>([createEmptyDraft()]);
  const [errors, setErrors] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<SubmitContributionResult | null>(null);

  const resetForm = () => {
    setItems([createEmptyDraft()]);
    setErrors([]);
    setResult(null);
  };

  const handleClose = () => {
    if (submitting) return;
    setErrors([]);
    if (result) {
      setResult(null);
      setItems([createEmptyDraft()]);
    }
    onClose();
  };

  const updateDraft = (id: string, field: keyof SubmissionFoodDraft, value: string) => {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, [field]: value } : item)));
  };

  const addDraft = () => {
    if (items.length >= 6) return;
    setItems((prev) => [...prev, createEmptyDraft()]);
  };

  const removeDraft = (id: string) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const validate = (): string[] => {
    const found: string[] = [];
    if (!studentName.trim()) {
      found.push("Student's name is required.");
    } else if (studentName.trim().length > VALIDATION_LIMITS.maxNameLength) {
      found.push(`Student's name must be under ${VALIDATION_LIMITS.maxNameLength} characters.`);
    }

    if (parentName.trim().length > VALIDATION_LIMITS.maxNameLength) {
      found.push(`Parent's name must be under ${VALIDATION_LIMITS.maxNameLength} characters.`);
    }

    items.forEach((item, index) => {
      const label = items.length > 1 ? `Dish #${index + 1}` : 'Food item';
      if (!item.foodName.trim()) {
        found.push(`${label}: please enter a food name.`);
      } else if (item.foodName.trim().length > VALIDATION_LIMITS.maxNameLength) {
        found.push(`${label}: food name must be under ${VALIDATION_LIMITS.maxNameLength} characters.`);
      }

      const qtyNum = Number(item.quantity);
      if (!item.quantity.trim() || !Number.isInteger(qtyNum) || qtyNum < 1 || qtyNum > VALIDATION_LIMITS.maxQuantity) {
        found.push(
          `${label}: enter a whole number of children between 1 and ${VALIDATION_LIMITS.maxQuantity}.`,
        );
      }

      if (item.notes.trim().length > VALIDATION_LIMITS.maxNotesLength) {
        found.push(`${label}: notes must be under ${VALIDATION_LIMITS.maxNotesLength} characters.`);
      }
    });

    return found;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationErrors = validate();
    if (validationErrors.length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors([]);
    setSubmitting(true);
    try {
      const res = await submitFoodRecommendations({
        studentName: studentName.trim(),
        parentName: parentName.trim(),
        items: items.map((item) => ({
          foodName: item.foodName.trim(),
          category: item.category,
          quantity: Number(item.quantity),
          notes: item.notes.trim(),
        })),
      });
      setResult(res);
      onSubmitted?.();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to save your recommendation right now.';
      setErrors([msg.startsWith('{') ? 'Could not submit right now. Please check your connection and try again.' : msg]);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="suggest-food-title"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={handleClose}
            className="fixed inset-0 bg-[#1C1917]/50 backdrop-blur-[2px]"
          />

          {/* Modal Card */}
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full sm:max-w-xl max-h-[92vh] overflow-y-auto bg-[#FAF7F2] sm:rounded-2xl rounded-t-2xl border border-[#E7E1D8] shadow-xl"
          >
            {/* Header */}
            <div className="sticky top-0 z-10 bg-[#FAF7F2]/95 backdrop-blur-sm border-b border-[#E7E1D8] px-5 sm:px-6 py-4 flex items-center justify-between gap-4">
              <div>
                <h2 id="suggest-food-title" className="font-display text-xl sm:text-2xl font-bold text-[#1C1917]">
                  Suggest Food for the Picnic
                </h2>
                <p className="text-xs text-[#57534E] mt-0.5 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-[#1B4332]" aria-hidden="true" />
                  <span>Names stay private for organisers and never appear publicly.</span>
                </p>
              </div>
              <button
                type="button"
                aria-label="Close suggestion form"
                onClick={handleClose}
                className="w-10 h-10 rounded-lg border border-[#E7E1D8] bg-white flex items-center justify-center text-[#57534E] hover:text-[#1C1917] transition-colors shrink-0 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {result ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                className="p-6 sm:p-8 text-center"
              >
                <motion.div
                  initial={{ scale: 0.6 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 320, damping: 20 }}
                  className="w-14 h-14 rounded-2xl bg-[#EAF3EE] text-[#1B4332] flex items-center justify-center mx-auto mb-4"
                >
                  <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
                </motion.div>
                <h3 className="font-display text-2xl font-bold text-[#1C1917] mb-2">
                  Thank you for sharing!
                </h3>
                <p className="text-sm text-[#57534E] leading-relaxed max-w-md mx-auto mb-5">
                  We recorded your {result.submittedCount}{' '}
                  {result.submittedCount === 1 ? 'food idea' : 'food ideas'}. It is now live under{' '}
                  <strong className="text-[#1C1917]">Your Food Ideas</strong> as a Community
                  Contribution while your name stays completely private.
                </p>

                {(result.matchedGroups.length > 0 || result.createdGroups.length > 0) && (
                  <div className="bg-white border border-[#E7E1D8] rounded-xl p-4 text-left text-xs text-[#57534E] space-y-1.5 mb-6 max-w-md mx-auto">
                    {result.createdGroups.length > 0 && (
                      <p>
                        <strong className="text-[#1C1917]">Added:</strong>{' '}
                        {result.createdGroups.join(', ')}
                      </p>
                    )}
                    {result.matchedGroups.length > 0 && (
                      <p>
                        <strong className="text-[#1B4332]">Combined with existing group:</strong>{' '}
                        {result.matchedGroups.join(', ')}
                      </p>
                    )}
                  </div>
                )}

                <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={resetForm}
                    className="w-full sm:w-auto px-5 py-3 rounded-lg bg-[#1B4332] text-white text-sm font-semibold hover:bg-[#133124] transition-colors min-h-[46px] cursor-pointer"
                  >
                    Submit Another Item
                  </button>
                  <button
                    type="button"
                    onClick={handleClose}
                    className="w-full sm:w-auto px-5 py-3 rounded-lg border border-[#E7E1D8] bg-white text-[#1C1917] text-sm font-semibold hover:bg-[#F3EDE3] transition-colors min-h-[46px] cursor-pointer"
                  >
                    Back to Menu
                  </button>
                </div>
              </motion.div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="p-5 sm:p-6 space-y-6">
                {errors.length > 0 && (
                  <div
                    role="alert"
                    className="bg-[#D95D1E]/10 border border-[#D95D1E]/30 rounded-xl p-4 text-sm text-[#9A3412]"
                  >
                    <p className="font-semibold mb-1">Please fix the following before submitting:</p>
                    <ul className="list-disc pl-5 space-y-0.5 text-xs sm:text-sm">
                      {errors.map((err, i) => (
                        <li key={i}>{err}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Contributor Details (Private) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="student-name"
                      className="block text-sm font-semibold text-[#1C1917] mb-1.5"
                    >
                      Student&apos;s Name <span className="text-[#D95D1E]">*</span>
                    </label>
                    <input
                      id="student-name"
                      type="text"
                      required
                      maxLength={VALIDATION_LIMITS.maxNameLength}
                      value={studentName}
                      onChange={(e) => setStudentName(e.target.value)}
                      placeholder="e.g. Aarav Verma"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-[#E7E1D8] text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none focus:border-[#1B4332] min-h-[44px]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="parent-name"
                      className="block text-sm font-semibold text-[#1C1917] mb-1.5"
                    >
                      Parent&apos;s Name <span className="text-xs font-normal text-[#57534E]">(Optional)</span>
                    </label>
                    <input
                      id="parent-name"
                      type="text"
                      maxLength={VALIDATION_LIMITS.maxNameLength}
                      value={parentName}
                      onChange={(e) => setParentName(e.target.value)}
                      placeholder="e.g. Meera Verma"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-[#E7E1D8] text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none focus:border-[#1B4332] min-h-[44px]"
                    />
                  </div>
                </div>

                {/* Food Items List */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-[#1C1917]">
                      Food Items ({items.length})
                    </h3>
                    {items.length < 6 && (
                      <button
                        type="button"
                        onClick={addDraft}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1B4332] hover:text-[#133124] py-1.5 px-2.5 rounded-lg hover:bg-[#EAF3EE] transition-colors cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        Add Another Dish
                      </button>
                    )}
                  </div>

                  {items.map((item, idx) => (
                    <div
                      key={item.id}
                      className="bg-white border border-[#E7E1D8] rounded-xl p-4 space-y-4"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#57534E]">
                          Dish {idx + 1}
                        </span>
                        {items.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeDraft(item.id)}
                            aria-label={`Remove Dish ${idx + 1}`}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#9A3412] hover:text-[#D95D1E] px-2 py-1 rounded-md hover:bg-[#D95D1E]/10 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            Remove
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                          <label
                            htmlFor={`food-name-${item.id}`}
                            className="block text-xs font-semibold text-[#1C1917] mb-1"
                          >
                            Food Name <span className="text-[#D95D1E]">*</span>
                          </label>
                          <input
                            id={`food-name-${item.id}`}
                            type="text"
                            required
                            maxLength={VALIDATION_LIMITS.maxNameLength}
                            value={item.foodName}
                            onChange={(e) => updateDraft(item.id, 'foodName', e.target.value)}
                            placeholder="e.g. Fruit Salad or Dhokla"
                            className="w-full px-3 py-2.5 rounded-lg bg-[#FAF7F2] border border-[#E7E1D8] text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:bg-white focus:outline-none focus:border-[#1B4332] min-h-[44px]"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor={`food-category-${item.id}`}
                            className="block text-xs font-semibold text-[#1C1917] mb-1"
                          >
                            Category <span className="text-[#D95D1E]">*</span>
                          </label>
                          <select
                            id={`food-category-${item.id}`}
                            value={item.category}
                            onChange={(e) =>
                              updateDraft(item.id, 'category', e.target.value as FoodCategory)
                            }
                            className="w-full px-3 py-2.5 rounded-lg bg-[#FAF7F2] border border-[#E7E1D8] text-sm text-[#1C1917] focus:bg-white focus:outline-none focus:border-[#1B4332] min-h-[44px]"
                          >
                            {FOOD_CATEGORIES.map((cat) => (
                              <option key={cat} value={cat}>
                                {cat}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                          <label
                            htmlFor={`food-qty-${item.id}`}
                            className="block text-xs font-semibold text-[#1C1917] mb-1"
                          >
                            Children You Can Prepare For <span className="text-[#D95D1E]">*</span>
                          </label>
                          <input
                            id={`food-qty-${item.id}`}
                            type="number"
                            inputMode="numeric"
                            min={1}
                            max={VALIDATION_LIMITS.maxQuantity}
                            step={1}
                            required
                            value={item.quantity}
                            onChange={(e) => updateDraft(item.id, 'quantity', e.target.value)}
                            placeholder="e.g. 15"
                            className="w-full px-3 py-2.5 rounded-lg bg-[#FAF7F2] border border-[#E7E1D8] text-sm text-[#1C1917] tabular-nums placeholder:text-[#A8A29E] focus:bg-white focus:outline-none focus:border-[#1B4332] min-h-[44px]"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor={`food-notes-${item.id}`}
                            className="block text-xs font-semibold text-[#1C1917] mb-1"
                          >
                            Additional Notes{' '}
                            <span className="font-normal text-[#57534E]">(Optional)</span>
                          </label>
                          <input
                            id={`food-notes-${item.id}`}
                            type="text"
                            maxLength={VALIDATION_LIMITS.maxNotesLength}
                            value={item.notes}
                            onChange={(e) => updateDraft(item.id, 'notes', e.target.value)}
                            placeholder="e.g. Eggless, mild spice"
                            className="w-full px-3 py-2.5 rounded-lg bg-[#FAF7F2] border border-[#E7E1D8] text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:bg-white focus:outline-none focus:border-[#1B4332] min-h-[44px]"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Submit Footer */}
                <div className="pt-2 flex flex-col-reverse sm:flex-row items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={handleClose}
                    disabled={submitting}
                    className="w-full sm:w-auto px-5 py-3 rounded-lg border border-[#E7E1D8] bg-white text-sm font-semibold text-[#57534E] hover:text-[#1C1917] min-h-[46px] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <motion.button
                    type="submit"
                    whileTap={submitting ? undefined : { scale: 0.97 }}
                    disabled={submitting}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-[#D95D1E] text-white text-sm font-semibold hover:bg-[#B94B14] transition-colors shadow-sm min-h-[46px] disabled:opacity-60 cursor-pointer"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        <span>Submitting...</span>
                      </>
                    ) : (
                      <span>Submit Food Recommendation</span>
                    )}
                  </motion.button>
                </div>
              </form>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
