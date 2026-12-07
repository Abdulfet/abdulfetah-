import { create } from 'zustand';
import {
  canonicalItemKey,
  canonicalizeMetalItemName,
  estimateItemUnitWeightKg,
  normalizeForSort,
  type ParsedWeightLine,
  type WeightDraft,
  type WeightLineItem,
} from '@korastock/shared';
import { db } from '../db/indexedDb';
import { useAppStore } from './useAppStore';

const EMPTY_DRAFT = (): WeightDraft => ({
  workType: 'OUT',
  party: '',
  docNo: '',
  ref: '',
  items: [],
});

let persistTimer: ReturnType<typeof setTimeout> | null = null;

function schedulePersist(draft: WeightDraft) {
  const { session, currentWhId } = useAppStore.getState();
  if (!currentWhId) return;
  const key = `${session?.user.id ?? 'anon'}:${currentWhId}`;
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = setTimeout(() => {
    db.weightDrafts.put({ key, draft, updatedAt: Date.now() }).catch(() => {});
  }, 200);
}

export function resolveFreeUnitWeightKg(rawName: string, manualKg = 0): number {
  const man = Number(manualKg || 0);
  if (Number.isFinite(man) && man > 0) return Number(man.toFixed(4));
  const clean = canonicalizeMetalItemName(rawName);
  if (!clean) return 0;
  const { sortedItems } = useAppStore.getState();
  const nKey = normalizeForSort(clean);
  const cKey = canonicalItemKey(clean);
  const matched = sortedItems.find((x) => normalizeForSort(x.name) === nKey || (cKey && x._canonKey === cKey));
  if (matched) {
    const w = estimateItemUnitWeightKg(matched.name, matched.category_name ?? '', matched.unit_weight_kg);
    if (w > 0) return w;
  }
  return estimateItemUnitWeightKg(clean);
}

interface WeightStoreState {
  draft: WeightDraft;
  hydrateForWarehouse: (userId: string, whId: string) => Promise<void>;
  setWorkType: (wt: WeightDraft['workType']) => void;
  setMeta: (field: 'party' | 'docNo' | 'ref', value: string) => void;
  addLine: (rawName: string, qty: number, manualKg?: number, forceExtra?: boolean) => boolean;
  addParsedLines: (lines: ParsedWeightLine[]) => void;
  updateQty: (idx: number, qty: number) => void;
  updateUnitKg: (idx: number, unitKg: number) => void;
  toggleExtraTag: (idx: number) => void;
  removeLine: (idx: number) => void;
  replaceItems: (items: WeightLineItem[]) => void;
  clearDraft: () => void;
}

export const useWeightStore = create<WeightStoreState>((set, get) => ({
  draft: EMPTY_DRAFT(),

  hydrateForWarehouse: async (userId, whId) => {
    const rec = await db.weightDrafts.get(`${userId}:${whId}`);
    set({ draft: rec?.draft ?? EMPTY_DRAFT() });
  },

  setWorkType: (workType) => {
    const next = { ...get().draft, workType };
    set({ draft: next });
    schedulePersist(next);
  },

  setMeta: (field, value) => {
    const next = { ...get().draft, [field]: value };
    set({ draft: next });
    schedulePersist(next);
  },

  addLine: (rawName, qty, manualKg = 0, forceExtra) => {
    const cleanQty = Math.floor(Number(qty || 0));
    const name = canonicalizeMetalItemName(rawName);
    if (!name || cleanQty <= 0) return false;
    const unitKg = resolveFreeUnitWeightKg(name, manualKg);
    const { sortedItems } = useAppStore.getState();
    const inStockHere = sortedItems.some((x) => x._canonKey === canonicalItemKey(name) && Number(x.stock || 0) > 0);
    const item: WeightLineItem = {
      id: `wl_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
      name,
      qty: cleanQty,
      unitKg,
      kg: unitKg * cleanQty,
      isExtra: forceExtra ?? !inStockHere,
    };
    const next: WeightDraft = { ...get().draft, items: [...get().draft.items, item] };
    set({ draft: next });
    schedulePersist(next);
    return true;
  },

  addParsedLines: (lines) => {
    if (!lines.length) return;
    const appended: WeightLineItem[] = lines.map((p, idx) => ({
      id: `wl_${Date.now()}_${idx}_${Math.floor(Math.random() * 999)}`,
      name: p.name,
      qty: p.qty,
      unitKg: p.unitKg,
      kg: p.kg,
      isExtra: p.isExtra,
    }));
    const next: WeightDraft = { ...get().draft, items: [...get().draft.items, ...appended] };
    set({ draft: next });
    schedulePersist(next);
  },

  updateQty: (idx, qty) => {
    const cleanQty = Math.max(1, Math.floor(Number(qty || 1)));
    const items = get().draft.items.map((row, i) =>
      i === idx ? { ...row, qty: cleanQty, kg: row.unitKg * cleanQty } : row
    );
    const next = { ...get().draft, items };
    set({ draft: next });
    schedulePersist(next);
  },

  updateUnitKg: (idx, unitKg) => {
    const safeKg = Math.max(0, Number.isFinite(unitKg) ? Number(unitKg.toFixed(4)) : 0);
    const items = get().draft.items.map((row, i) =>
      i === idx ? { ...row, unitKg: safeKg, kg: safeKg * row.qty } : row
    );
    const next = { ...get().draft, items };
    set({ draft: next });
    schedulePersist(next);
  },

  toggleExtraTag: (idx) => {
    const items = get().draft.items.map((row, i) => (i === idx ? { ...row, isExtra: !row.isExtra } : row));
    const next = { ...get().draft, items };
    set({ draft: next });
    schedulePersist(next);
  },

  removeLine: (idx) => {
    const items = get().draft.items.filter((_, i) => i !== idx);
    const next = { ...get().draft, items };
    set({ draft: next });
    schedulePersist(next);
  },

  replaceItems: (items) => {
    const next = { ...get().draft, items };
    set({ draft: next });
    schedulePersist(next);
  },

  clearDraft: () => {
    const next = EMPTY_DRAFT();
    set({ draft: next });
    schedulePersist(next);
  },
}));
