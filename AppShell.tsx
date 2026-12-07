import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Calculator,
  ClipboardCheck,
  LogOut,
  Map as MapIcon,
  Menu,
  Moon,
  PackagePlus,
  Scale,
  Sun,
  Table2,
  X,
} from 'lucide-react';
import { getT } from '../i18n';
import { type AppView, useAppStore } from '../stores/useAppStore';
import { useWeightStore } from '../stores/useWeightStore';
import { WeightLoadPage } from '../features/weight/WeightLoadPage';
import { MetalCalculatorModal } from '../features/metalCalc/MetalCalculatorModal';

export const AppShell: React.FC = () => {
  const {
    session,
    warehouses,
    currentWhId,
    activeView,
    showWeightTab,
    theme,
    lang,
    offlineCount,
    setActiveView,
    setShowWeightTab,
    toggleTheme,
    toggleLang,
    loadWarehouse,
    getAllowedViews,
    getHomeView,
    logout,
  } = useAppStore();
  const { draft, hydrateForWarehouse } = useWeightStore();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [calcOpen, setCalcOpen] = useState(false);

  const t = getT(lang);
  const allowed = getAllowedViews();
  const homeView = getHomeView();
  const isFocus = activeView !== homeView;

  useEffect(() => {
    if (session?.user.id && currentWhId) {
      loadWarehouse(currentWhId);
      hydrateForWarehouse(session.user.id, currentWhId);
    }
  }, [session?.user.id, currentWhId, loadWarehouse, hydrateForWarehouse]);

  const navTabs: { id: AppView; label: string; icon: React.ReactNode; badge?: number }[] = [
    ...(allowed.includes('entry') ? [{ id: 'entry' as const, label: t('navEntry'), icon: <PackagePlus className="h-5 w-5" /> }] : []),
    ...(allowed.includes('tally') ? [{ id: 'tally' as const, label: t('navTally'), icon: <ClipboardCheck className="h-5 w-5" /> }] : []),
    ...(allowed.includes('sheet') ? [{ id: 'sheet' as const, label: t('navSheet'), icon: <Table2 className="h-5 w-5" /> }] : []),
    ...(allowed.includes('map') ? [{ id: 'map' as const, label: t('navMap'), icon: <MapIcon className="h-5 w-5" /> }] : []),
    ...(showWeightTab
      ? [{ id: 'weight' as const, label: t('navWeight'), icon: <Scale className="h-5 w-5" />, badge: draft.items.length }]
      : []),
  ];

  return (
    <div className="mx-auto flex h-full w-full max-w-[640px] flex-col px-2 pt-2">
      {/* Topbar */}
      <header className="mb-2 flex h-11 shrink-0 items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-2">
        {isFocus ? (
          <button
            type="button"
            onClick={() => setActiveView(homeView)}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--surface-deep)]"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--surface-deep)]"
          >
            <Menu className="h-4 w-4" />
          </button>
        )}

        <div className="min-w-0 flex-1 leading-tight">
          <div className="truncate text-xs font-black">
            {activeView === 'weight' ? t('pageWeightTitle') : t('appBrand')}
          </div>
          <div className="truncate text-[9px] font-extrabold text-[var(--teal)]">{t('appSub')}</div>
        </div>

        {offlineCount > 0 && (
          <span className="rounded-full border border-amber-500 bg-amber-500/20 px-2 py-0.5 font-mono text-[10px] font-black text-amber-300">
            {t('offlineBadge')} ({offlineCount})
          </span>
        )}

        <select
          value={currentWhId}
          onChange={(e) => loadWarehouse(e.target.value)}
          disabled={warehouses.length <= 1}
          className="h-8 max-w-[140px] rounded-lg border border-[var(--border-strong)] bg-[var(--surface-deep)] px-2 text-[11px] font-black text-[var(--primary)] outline-none"
        >
          {warehouses.map((w) => (
            <option key={w.id} value={w.id}>
              {w.name}
            </option>
          ))}
        </select>
      </header>

      {/* Main View Router */}
      <main className="min-h-0 flex-1 overflow-hidden pb-16">
        {activeView === 'weight' ? (
          <WeightLoadPage />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-center">
            <div className="text-sm font-black uppercase tracking-wide text-[var(--teal)]">{activeView}</div>
            <p className="max-w-xs text-xs font-bold text-[var(--muted)]">{t('moduleReadyNote')}</p>
            <button
              type="button"
              onClick={() => setActiveView('weight')}
              className="flex items-center gap-1.5 rounded-xl bg-teal-500 px-4 py-2 text-xs font-black text-slate-950"
            >
              <Scale className="h-4 w-4" />
              {t('mWeightLoad')}
            </button>
          </div>
        )}
      </main>

      {/* Floating Adaptive 4/5-Tab Bottom Navigation */}
      {!isFocus && navTabs.length > 1 && (
        <nav className="fixed bottom-2 left-1/2 z-40 flex h-14 w-[calc(100%-16px)] max-w-[624px] -translate-x-1/2 items-center gap-1 rounded-full border border-white/15 bg-[var(--surface)]/95 px-1.5 shadow-2xl backdrop-blur-md">
          {navTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveView(tab.id)}
              className={`relative flex h-11 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full text-[10px] font-black ${
                activeView === tab.id ? 'bg-teal-500/20 text-[var(--teal)]' : 'text-[var(--muted)]'
              }`}
            >
              <span className="relative">
                {tab.icon}
                {tab.badge && tab.badge > 0 ? (
                  <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 font-mono text-[9px] font-black text-white">
                    {tab.badge}
                  </span>
                ) : null}
              </span>
              <span className="truncate">{tab.label}</span>
            </button>
          ))}
        </nav>
      )}

      {/* Slide-Over Navigation Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-black/65 backdrop-blur-sm" onClick={() => setDrawerOpen(false)} />
          <aside className="relative z-10 flex h-full w-72 flex-col gap-2 border-r border-[var(--border)] bg-[var(--surface-elev)] p-4">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <div>
                <div className="text-sm font-black text-[var(--teal)]">{t('appBrand')}</div>
                <div className="text-[10px] font-bold text-[var(--muted)]">v24.0 Monorepo</div>
              </div>
              <button type="button" onClick={() => setDrawerOpen(false)} className="rounded-lg border border-[var(--border-strong)] p-1.5">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-1.5 overflow-y-auto">
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  setActiveView('weight');
                }}
                className="flex w-full items-center justify-between rounded-xl px-2 py-2 text-xs font-black hover:bg-[var(--surface-deep)]"
              >
                <span className="flex items-center gap-2.5">
                  <Scale className="h-4 w-4 text-[var(--teal)]" />
                  {t('mWeightLoad')}
                </span>
                {draft.items.length > 0 && (
                  <span className="rounded-full bg-amber-500 px-2 py-0.5 font-mono text-[10px] font-black text-slate-950">
                    {draft.items.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  setCalcOpen(true);
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-2 py-2 text-xs font-black hover:bg-[var(--surface-deep)]"
              >
                <Calculator className="h-4 w-4 text-[var(--teal)]" />
                {t('mMetalCalc')}
              </button>

              <div className="my-2 h-px bg-[var(--border)]" />

              <label className="flex cursor-pointer items-center justify-between rounded-xl px-2 py-2 text-xs font-extrabold">
                <span className="flex items-center gap-2.5">
                  <Scale className="h-4 w-4 text-[var(--muted)]" />
                  {t('mShowWeightTab')}
                </span>
                <input
                  type="checkbox"
                  checked={showWeightTab}
                  onChange={(e) => setShowWeightTab(e.target.checked)}
                  className="h-4 w-4 accent-teal-500"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between rounded-xl px-2 py-2 text-xs font-extrabold">
                <span className="flex items-center gap-2.5">
                  {theme === 'light' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                  {t('mLightMode')}
                </span>
                <input
                  type="checkbox"
                  checked={theme === 'light'}
                  onChange={toggleTheme}
                  className="h-4 w-4 accent-teal-500"
                />
              </label>
            </div>

            <div className="space-y-2 border-t border-[var(--border)] pt-3">
              <div className="flex items-center justify-between">
                <div className="min-w-0">
                  <div className="truncate text-xs font-black">{session?.user.full_name}</div>
                  <div className="text-[10px] font-bold text-[var(--teal)]">{session?.user.role}</div>
                </div>
                <button
                  type="button"
                  onClick={toggleLang}
                  className="rounded-lg border border-[var(--border-strong)] bg-[var(--surface-deep)] px-2.5 py-1 text-[11px] font-black"
                >
                  {lang === 'am' ? 'EN' : 'አማ'}
                </button>
              </div>
              <button
                type="button"
                onClick={logout}
                className="flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-rose-600 text-xs font-black text-white"
              >
                <LogOut className="h-4 w-4" />
                {t('signOut')}
              </button>
            </div>
          </aside>
        </div>
      )}

      <MetalCalculatorModal open={calcOpen} onClose={() => setCalcOpen(false)} />
    </div>
  );
};
