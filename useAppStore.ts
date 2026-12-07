import { create } from 'zustand';
import {
  canonicalItemKey,
  compareItemsSmart,
  normalizeForSort,
  type BranchPermissions,
  type CatalogItem,
  type UserSession,
  type WarehouseSummary,
} from '@korastock/shared';
import type { AppLang } from '../i18n';
import { callRpc } from '../api/supabaseClient';
import { db } from '../db/indexedDb';

export type AppView = 'entry' | 'tally' | 'sheet' | 'map' | 'weight';
export type AppTheme = 'dark' | 'light';

export interface IndexedCatalogItem extends CatalogItem {
  _searchKey: string;
  _canonKey: string;
}

interface InitialDataResponse {
  success: boolean;
  warehouse?: WarehouseSummary;
  items?: CatalogItem[];
  is_branch_admin?: boolean;
  is_org_admin?: boolean;
  permissions?: BranchPermissions;
  org_warehouses?: WarehouseSummary[];
  assigned_warehouses?: WarehouseSummary[];
}

interface AppState {
  session: UserSession | null;
  currentWhId: string;
  warehouse: WarehouseSummary | null;
  warehouses: WarehouseSummary[];
  sortedItems: IndexedCatalogItem[];
  itemById: Map<string, IndexedCatalogItem>;
  isBranchAdmin: boolean;
  isOrgAdmin: boolean;
  permissions: BranchPermissions;
  activeView: AppView;
  showWeightTab: boolean;
  theme: AppTheme;
  lang: AppLang;
  offlineCount: number;

  setSession: (s: UserSession | null) => void;
  setActiveView: (v: AppView) => void;
  setShowWeightTab: (v: boolean) => void;
  toggleTheme: () => void;
  toggleLang: () => void;
  hasPerm: (key: string, fallback?: boolean) => boolean;
  getAllowedViews: () => AppView[];
  getHomeView: () => AppView;
  loadWarehouse: (whId: string) => Promise<void>;
  refreshOfflineCount: () => Promise<void>;
  logout: () => Promise<void>;
}

const SESSION_LS = 'korastock_session_v24';
const UI_LS = 'korastock_ui_v24';

function loadSavedUi(): { theme: AppTheme; lang: AppLang; showWeightTab: boolean } {
  try {
    const raw = JSON.parse(localStorage.getItem(UI_LS) || '{}') as Record<string, unknown>;
    return {
      theme: raw.theme === 'light' ? 'light' : 'dark',
      lang: raw.lang === 'en' ? 'en' : 'am',
      showWeightTab: Boolean(raw.showWeightTab),
    };
  } catch {
    return { theme: 'dark', lang: 'am', showWeightTab: false };
  }
}

function saveUi(partial: Partial<{ theme: AppTheme; lang: AppLang; showWeightTab: boolean }>) {
  const cur = loadSavedUi();
  try {
    localStorage.setItem(UI_LS, JSON.stringify({ ...cur, ...partial }));
  } catch {}
}

function loadSavedSession(): UserSession | null {
  try {
    const r = localStorage.getItem(SESSION_LS);
    return r ? (JSON.parse(r) as UserSession) : null;
  } catch {
    return null;
  }
}

function indexItems(rawItems: CatalogItem[]): { sortedItems: IndexedCatalogItem[]; itemById: Map<string, IndexedCatalogItem> } {
  const sortedItems: IndexedCatalogItem[] = rawItems
    .map((it) => ({
      ...it,
      _searchKey: normalizeForSort(`${it.name} ${it.category_name ?? ''}`),
      _canonKey: canonicalItemKey(it.name),
    }))
    .sort((a, b) => {
      const ca = (a.category_name ?? '').localeCompare(b.category_name ?? '', undefined, { sensitivity: 'base' });
      if (ca !== 0) return ca;
      return compareItemsSmart(a.name, b.name, a.category_name ?? '');
    });

  const itemById = new Map<string, IndexedCatalogItem>();
  for (const it of sortedItems) itemById.set(it.id, it);
  return { sortedItems, itemById };
}

const initUi = loadSavedUi();
const initSess = loadSavedSession();

export const useAppStore = create<AppState>((set, get) => ({
  session: initSess,
  currentWhId: initSess?.warehouses?.[0]?.id ?? '',
  warehouse: initSess?.warehouses?.[0] ?? null,
  warehouses: initSess?.warehouses ?? [],
  sortedItems: [],
  itemById: new Map(),
  isBranchAdmin: false,
  isOrgAdmin: initSess?.user.role === 'ORG_ADMIN' || initSess?.user.role === 'SUPER_ADMIN',
  permissions: {},
  activeView: 'entry',
  showWeightTab: initUi.showWeightTab,
  theme: initUi.theme,
  lang: initUi.lang,
  offlineCount: 0,

  setSession: (s) => {
    try {
      if (s) localStorage.setItem(SESSION_LS, JSON.stringify(s));
      else localStorage.removeItem(SESSION_LS);
    } catch {}
    const whs = s?.warehouses ?? [];
    set({
      session: s,
      warehouses: whs,
      currentWhId: whs[0]?.id ?? '',
      warehouse: whs[0] ?? null,
      isOrgAdmin: s?.user.role === 'ORG_ADMIN' || s?.user.role === 'SUPER_ADMIN',
    });
  },

  setActiveView: (v) => {
    const allowed = get().getAllowedViews();
    if (v !== 'weight' && !allowed.includes(v)) return;
    set({ activeView: v });
  },

  setShowWeightTab: (v) => {
    saveUi({ showWeightTab: v });
    set({ showWeightTab: v });
  },

  toggleTheme: () => {
    const next: AppTheme = get().theme === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', next);
    saveUi({ theme: next });
    set({ theme: next });
  },

  toggleLang: () => {
    const next: AppLang = get().lang === 'am' ? 'en' : 'am';
    document.documentElement.lang = next;
    saveUi({ lang: next });
    set({ lang: next });
  },

  hasPerm: (key, fallback = true) => {
    const st = get();
    if (st.isBranchAdmin || st.isOrgAdmin) return true;
    const p = st.permissions;
    if (!p || typeof p !== 'object') return fallback;
    if (p.all === true) return true;
    if (key in p) return Boolean(p[key]);
    return fallback;
  },

  getAllowedViews: () => {
    const { hasPerm } = get();
    const views: AppView[] = [];
    if (hasPerm('can_view_entry', true)) views.push('entry');
    if (hasPerm('can_tally', true)) views.push('tally');
    if (hasPerm('can_view_reports', true) && (hasPerm('can_view_daily', true) || hasPerm('can_view_stock', true))) {
      views.push('sheet');
    }
    if (hasPerm('can_view_map', true)) views.push('map');
    return views.length ? views : ['entry'];
  },

  getHomeView: () => {
    const allowed = get().getAllowedViews();
    return allowed.includes('entry') ? 'entry' : (allowed[0] ?? 'entry');
  },

  loadWarehouse: async (whId) => {
    const { session } = get();
    if (!whId || !session?.token) return;
    set({ currentWhId: whId });

    // Instant offline-first hydration from Dexie IndexedDB
    const cached = await db.whCaches.get(whId);
    if (cached?.payload) {
      const p = cached.payload as unknown as InitialDataResponse;
      const { sortedItems, itemById } = indexItems(p.items ?? []);
      set({
        warehouse: p.warehouse ?? null,
        sortedItems,
        itemById,
        isBranchAdmin: Boolean(p.is_branch_admin),
        isOrgAdmin: Boolean(p.is_org_admin || session.user.role !== 'STAFF'),
        permissions: p.permissions ?? {},
      });
    }

    if (!navigator.onLine) return;
    const res = await callRpc<InitialDataResponse>('rpc_get_initial_data', {
      p_token: session.token,
      p_warehouse_id: whId,
    });
    if (!res.success) return;

    await db.whCaches.put({ warehouseId: whId, payload: res as unknown as Record<string, unknown>, updatedAt: Date.now() });
    const { sortedItems, itemById } = indexItems(res.items ?? []);
    const whList = (res.org_warehouses?.length ? res.org_warehouses : res.assigned_warehouses) ?? get().warehouses;
    set({
      warehouse: res.warehouse ?? null,
      warehouses: whList.filter((w) => w.is_active !== false),
      sortedItems,
      itemById,
      isBranchAdmin: Boolean(res.is_branch_admin),
      isOrgAdmin: Boolean(res.is_org_admin || session.user.role !== 'STAFF'),
      permissions: res.permissions ?? {},
    });

    const curView = get().activeView;
    const allowed = get().getAllowedViews();
    if (curView !== 'weight' && !allowed.includes(curView)) {
      set({ activeView: allowed[0] ?? 'entry' });
    }
  },

  refreshOfflineCount: async () => {
    const uid = get().session?.user.id;
    if (!uid) {
      set({ offlineCount: 0 });
      return;
    }
    const cnt = await db.offlineQueue.where('userId').equals(uid).count();
    set({ offlineCount: cnt });
  },

  logout: async () => {
    const tok = get().session?.token;
    if (tok) callRpc('rpc_logout', { p_token: tok }).catch(() => {});
    await Promise.all([db.whCaches.clear(), db.sheetCaches.clear(), db.weightDrafts.clear()]);
    localStorage.removeItem(SESSION_LS);
    set({
      session: null,
      currentWhId: '',
      warehouse: null,
      warehouses: [],
      sortedItems: [],
      itemById: new Map(),
      activeView: 'entry',
      offlineCount: 0,
    });
  },
}));
