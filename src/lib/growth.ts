/**
 * NOIR — Focus growth helpers.
 *
 * Pure functions describing how the Focus "growth plant" and the cumulative
 * session garden map to a completion fraction, so the visuals stay fully
 * deterministic and unit-testable. Nothing here touches React or the DOM.
 */

/** Reveal a part over a window [a, b] of the current interval (0–1). */
function reveal(progress: number, a: number, b: number): number {
  if (b <= a) return progress >= b ? 1 : 0;
  return Math.min(1, Math.max(0, (progress - a) / (b - a)));
}

/**
 * How each plant part has appeared for a given interval progress in [0, 1].
 * Each value is 0–1; 1 = fully shown. Ordered so the plant grows in stages.
 */
export interface PlantReveals {
  /** 0–1 growth of the whole above-soil plant (stem + head rising). */
  stem: number;
  leafLeft: number;
  leafRight: number;
  /** Closed bud before the petals open. */
  bud: number;
  /** Petal bloom — reaches 1 exactly at progress = 1 (session complete). */
  bloom: number;
}

export function plantReveals(progress: number): PlantReveals {
  const p = Math.min(1, Math.max(0, progress));
  return {
    stem: reveal(p, 0.05, 0.62),
    leafLeft: reveal(p, 0.4, 0.62),
    leafRight: reveal(p, 0.48, 0.7),
    bud: reveal(p, 0.64, 0.8),
    bloom: reveal(p, 0.84, 1),
  };
}

export type GrowthStage =
  | 'seed'
  | 'sprout'
  | 'rising'
  | 'bud'
  | 'bloom';

export function growthStage(progress: number): GrowthStage {
  const p = Math.min(1, Math.max(0, progress));
  // Aligned with the reveal windows so the label switches exactly when the
  // corresponding visual feature is visible (stem 0.05, leaves 0.40, bud 0.64,
  // bloom 0.84 in `plantReveals`). Pacing is unchanged.
  if (p < 0.05) return 'seed';
  if (p < 0.4) return 'sprout';
  if (p < 0.64) return 'rising';
  if (p < 0.84) return 'bud';
  return 'bloom';
}

/** Persian label for the current growth stage. */
export function stageLabel(progress: number): string {
  switch (growthStage(progress)) {
    case 'seed':
      return 'دانه در خاک — منتظر شروع جلسه';
    case 'sprout':
      return 'جوانه می‌زند';
    case 'rising':
      return 'ساقه بالا می‌رود';
    case 'bud':
      return 'غنچه در حال باز شدن';
    case 'bloom':
      return 'شکوفه‌ٔ کامل';
  }
}

/**
 * How to present the cumulative session count as a garden row.
 * Shows up to `cap` flowers then a "+N" remainder.
 */
export interface GardenCounts {
  full: number;
  plus: number;
}

export function gardenCounts(sessions: number, cap = 8): GardenCounts {
  const n = Math.max(0, Math.floor(sessions));
  return { full: Math.min(n, cap), plus: Math.max(0, n - cap) };
}

// ---------------------------------------------------------------------------
// Milestone rewards
// ---------------------------------------------------------------------------

export type RewardId =
  | 'golden-bloom'
  | 'violet-bloom'
  | 'focus-tree'
  | 'golden-garden';

export interface RewardMilestone {
  /** Genuine completed-focus sessions required to unlock. */
  amount: number;
  id: RewardId;
  /** Persian display label. */
  label: string;
}

/**
 * Single source of truth for milestone rewards, ascending by amount. The
 * unlocked *set* is derived purely from `completedFocusSessions`, so it is
 * deterministic, monotonic, restart-safe, and can never be double-granted.
 */
export const REWARD_MILESTONES: readonly RewardMilestone[] = [
  { amount: 10, id: 'golden-bloom', label: 'گل طلایی' },
  { amount: 15, id: 'violet-bloom', label: 'شکوفهٔ بنفش' },
  { amount: 25, id: 'focus-tree', label: 'درختچهٔ تمرکز' },
  { amount: 50, id: 'golden-garden', label: 'باغ زرین' },
];

/** Normalize any session count to a non-negative integer safely. */
function toCount(sessions: number): number {
  if (typeof sessions !== 'number' || Number.isNaN(sessions)) return 0;
  // ++Infinity (or a corrupted huge value) means "everything unlocked".
  if (sessions === Number.POSITIVE_INFINITY) return Number.MAX_SAFE_INTEGER;
  return Math.max(0, Math.floor(sessions));
}

/** All rewards unlocked at a session count (guards against negative/NaN/Inf). */
export function unlockedRewards(sessions: number): RewardId[] {
  const n = toCount(sessions);
  return REWARD_MILESTONES.filter((m) => n >= m.amount).map((m) => m.id);
}

export interface NextMilestone {
  amount: number;
  id: RewardId;
  label: string;
  /** Sessions still needed to reach this milestone. */
  remaining: number;
}

/** The next unreached milestone, or `null` when every reward is unlocked. */
export function nextMilestone(sessions: number): NextMilestone | null {
  const n = toCount(sessions);
  for (const m of REWARD_MILESTONES) {
    if (n < m.amount) {
      return {
        amount: m.amount,
        id: m.id,
        label: m.label,
        remaining: m.amount - n,
      };
    }
  }
  return null;
}
