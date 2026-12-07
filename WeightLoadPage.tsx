import React, { useMemo, useState } from 'react';
import { formatSmartDim, parsePastedWeightLines } from '@korastock/shared';
import { ClipboardPaste, Plus, Scale, Share2, Trash2, X } from 'lucide-react';
import { getT } from '../../i18n';
import { useAppStore } from '../../stores/useAppStore';
import { resolveFreeUnitWeightKg, useWeightStore } from '../../stores/useWeightStore';
import { LaborVoucherModal } from './LaborVoucherModal';

export const WeightLoadPage: React.FC = () => {
  const { lang, sortedItems } = useAppStore();
  const t = getT(lang);
  const {
    draft,
    setWorkType,
    setMeta,
    addLine,
    addParsedLines,
    updateQty,
    updateUnitKg,
    toggleExtraTag,
    removeLine,
    replaceItems,
    clearDraft,
  } = useWeightStore();

  const [itemInput, setItemInput] = useState('');
  const [qtyInput, setQtyInput] = useState('');
  const [kgInput, setKgInput] = useState('');
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [voucherOpen, setVoucherOpen] = useState(false);
  const [editKgIdx, setEditKgIdx] = useState<number | null>(null);
  const [editKgVal, setEditKgVal] = useState('');

  const liveUnitKg = useMemo(() => (itemInput.trim() ? resolveFreeUnitWeightKg(itemInput) : 0), [itemInput]);
  const totalKg = useMemo(() => draft.items.reduce((s, r) => s + Math.max(0, r.kg), 0), [draft.items]);
  const totalPcs = useMemo(() => draft.items.reduce((s, r) => s + Math.max(0, r.qty), 0), [draft.items]);

  const handleAdd = () => {
    const ok = addLine(itemInput, Number(qtyInput || 0), Number(kgInput || 0));
    if (ok) {
      setItemInput('');
      setQtyInput('');
      setKgInput('');
    }
  };

  const handleApplyPaste = () => {
    const parsed = parsePastedWeightLines(pasteText, (nm) => resolveFreeUnitWeightKg(nm));
    if (!parsed.length) return;
    addParsedLines(parsed);
    setPasteText('');
    setPasteOpen(false);
  };

  return (
    <div className="flex h-full flex-col gap-1.5 overflow-hidden">
      {/* Work Type Switcher */}
      <div className="grid grid-cols-3 gap-1.5">
        {(['OUT', 'IN', 'MIXED'] as const).map((wt) => (
          <button
            key={wt}
            type="button"
            onClick={() => setWorkType(wt)}
            className={`h-8 rounded-xl border text-[11px] font-black ${
              draft.workType === wt
                ? wt === 'OUT'
                  ? 'border-rose-500 bg-rose-950/60 text-rose-200'
                  : wt === 'IN'
                  ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
                  : 'border-sky-500 bg-sky-950/60 text-sky-200'
                : 'border-[var(--border-strong)] bg-[var(--surface)] text-[var(--muted)]'
            }`}
          >
            {wt === 'OUT' ? t('wtWorkLoad') : wt === 'IN' ? t('wtWorkUnload') : t('wtWorkMixed')}
          </button>
        ))}
      </div>

      {/* Metadata Header */}
      <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1.5">
        <input
          value={draft.party}
          onChange={(e) => setMeta('party', e.target.value)}
          placeholder={draft.workType === 'IN' ? t('partySupplierPh') : t('partyCustomerPh')}
          className="h-8 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-deep)] px-2 text-xs font-bold outline-none focus:border-[var(--teal)]"
        />
        <input
          value={draft.docNo}
          onChange={(e) => setMeta('docNo', e.target.value)}
          placeholder={t('docNoPh')}
          className="h-8 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-deep)] px-2 text-center font-mono text-xs font-bold text-[var(--primary)] outline-none focus:border-[var(--teal)]"
        />
        <input
          value={draft.ref}
          onChange={(e) => setMeta('ref', e.target.value)}
          placeholder={t('refPh')}
          className="h-8 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-deep)] px-2 text-xs font-bold outline-none focus:border-[var(--teal)]"
        />
      </div>

      {/* Paste Trigger + Free Item Input */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setPasteOpen(true)}
          className="flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg border border-[var(--teal)] bg-teal-500/15 text-xs font-black text-teal-300"
        >
          <ClipboardPaste className="h-3.5 w-3.5" />
          {t('wtPasteList')}
        </button>
      </div>

      <div className="grid grid-cols-[1fr_60px_64px_38px] gap-1">
        <input
          list="v24AllItemsList"
          value={itemInput}
          onChange={(e) => setItemInput(formatSmartDim(e.target.value))}
          onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
          placeholder={t('wtItemPh')}
          className="h-9 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-deep)] px-2.5 text-xs font-bold outline-none focus:border-[var(--teal)]"
        />
        <input
          type="number"
          min={1}
          inputMode="numeric"
          value={qtyInput}
          onChange={(e) => setQtyInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
          placeholder={t('qtyPh')}
          className="h-9 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-deep)] px-1 text-center font-mono text-xs font-black outline-none focus:border-[var(--teal)]"
        />
        <input
          type="number"
          min={0}
          step="any"
          inputMode="decimal"
          value={kgInput}
          onChange={(e) => setKgInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
          placeholder={t('wtUnitKgPh')}
          className="h-9 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-deep)] px-1 text-center font-mono text-xs font-black outline-none focus:border-[var(--teal)]"
        />
        <button
          type="button"
          onClick={handleAdd}
          className="flex h-9 items-center justify-center rounded-lg bg-emerald-500 text-slate-950"
        >
          <Plus className="h-5 w-5" />
        </button>
      </div>
      <datalist id="v24AllItemsList">
        {sortedItems.map((it) => (
          <option key={it.id} value={it.name} />
        ))}
      </datalist>

      {/* Live Weight Preview / Zero-Stock Safety Banner */}
      <div className="text-center text-[10.5px] font-bold text-[var(--muted)]">
        {itemInput.trim()
          ? liveUnitKg > 0
            ? `⚖️ 1 = ${liveUnitKg.toFixed(3)} ${t('mcKg')}`
            : `⚠️ ${t('wtUnitKgPh')}`
          : t('wtSafeNote')}
      </div>

      {/* Unified Lines List */}
      <div className="flex-1 space-y-1.5 overflow-y-auto pb-2">
        {!draft.items.length ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center text-xs font-bold text-[var(--muted)]">
            <Scale className="h-8 w-8 opacity-60" />
            <p>{t('wtEmptyHint')}</p>
          </div>
        ) : (
          draft.items.map((r, i) => (
            <div
              key={r.id}
              className={`flex items-center gap-2 rounded-xl border p-2 ${
                r.kg <= 0
                  ? 'border-rose-500/70 bg-rose-950/30'
                  : r.isExtra
                  ? 'border-amber-500/50 bg-[var(--surface)]'
                  : 'border-[var(--border-strong)] bg-[var(--surface)]'
              }`}
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--surface-deep)] font-mono text-[11px] font-black text-[var(--teal)]">
                {i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-black">{r.name}</div>
                <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEditKgIdx(i);
                      setEditKgVal(r.unitKg > 0 ? String(r.unitKg) : '');
                    }}
                    className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-black ${
                      r.kg > 0
                        ? 'border-teal-500/40 bg-teal-500/15 text-teal-300'
                        : 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                    }`}
                  >
                    {r.kg > 0 ? `${(r.kg / 100).toFixed(2)} ${t('mcQuintal')} (${r.kg.toFixed(1)} ${t('mcKg')})` : t('wtManualWtBtn')}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleExtraTag(i)}
                    className={`rounded-md border px-1.5 py-0.5 text-[9.5px] font-black ${
                      r.isExtra
                        ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                        : 'border-[var(--border-strong)] bg-[var(--surface-deep)] text-[var(--muted)]'
                    }`}
                  >
                    {r.isExtra ? t('wtExtTag') : t('wtLocalTag')}
                  </button>
                </div>
              </div>
              <input
                type="number"
                min={1}
                value={r.qty}
                onChange={(e) => updateQty(i, Number(e.target.value || 1))}
                className="h-8 w-14 rounded-full border border-[var(--primary)] bg-[var(--surface-deep)] text-center font-mono text-xs font-black outline-none"
              />
              <button
                type="button"
                onClick={() => removeLine(i)}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-rose-950/60 text-rose-300"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))
        )}
      </div>

      {/* Bottom Summary Dock */}
      <div className="mb-2 flex items-center justify-between gap-2 rounded-2xl border-2 border-[var(--teal)] bg-[var(--surface)] px-3 py-2 shadow-xl">
        <button
          type="button"
          onClick={clearDraft}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-rose-950/70 text-rose-300"
        >
          <Trash2 className="h-4 w-4" />
        </button>
        <div className="min-w-0 flex-1 leading-tight">
          <div className="font-mono text-base font-black text-[var(--teal)]">
            {(totalKg / 100).toFixed(2)} {t('mcQuintal')}
          </div>
          <div className="truncate text-[10.5px] font-bold text-[var(--muted)]">
            {totalKg.toFixed(1)} {t('mcKg')} · {(totalKg / 1000).toFixed(3)} {t('mcTon')} · {draft.items.length} ({totalPcs.toLocaleString()})
          </div>
        </div>
        <button
          type="button"
          disabled={totalKg <= 0}
          onClick={() => setVoucherOpen(true)}
          className="flex h-9 items-center gap-1.5 rounded-full bg-emerald-500 px-3.5 text-xs font-black text-slate-950 disabled:opacity-40"
        >
          <Share2 className="h-3.5 w-3.5" />
          {t('wtVoucherBtn')}
        </button>
      </div>

      {/* 1-Click Paste Modal */}
      {pasteOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 sm:items-center">
          <div className="flex w-full max-w-md flex-col gap-2.5 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)] p-4">
            <div className="flex items-center justify-between">
              <b className="text-sm text-[var(--teal)]">{t('wtPasteTitle')}</b>
              <button type="button" onClick={() => setPasteOpen(false)} className="p-1">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-[11px] font-bold text-[var(--muted)]">{t('wtPasteHint')}</p>
            <textarea
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              rows={7}
              placeholder={'40×20×1.2 — 50\n3 mm skr (10)\n1.5×3×4 mm 12'}
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-deep)] p-2.5 font-mono text-xs font-bold outline-none focus:border-[var(--teal)]"
            />
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setPasteOpen(false)} className="h-10 rounded-xl bg-[var(--border)] text-xs font-black">
                {t('cancel')}
              </button>
              <button type="button" onClick={handleApplyPaste} className="h-10 rounded-xl bg-teal-500 text-xs font-black text-slate-950">
                {t('add')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Manual Unit Weight Modal */}
      {editKgIdx !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="flex w-full max-w-xs flex-col gap-3 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)] p-4">
            <b className="text-sm text-[var(--teal)]">{t('wtManualWtBtn')} ({t('mcKg')})</b>
            <input
              type="number"
              min={0}
              step="any"
              autoFocus
              value={editKgVal}
              onChange={(e) => setEditKgVal(e.target.value)}
              className="h-11 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-deep)] text-center font-mono text-lg font-black outline-none"
            />
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setEditKgIdx(null)} className="h-10 rounded-xl bg-[var(--border)] text-xs font-black">
                {t('cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  updateUnitKg(editKgIdx, Number(editKgVal || 0));
                  setEditKgIdx(null);
                }}
                className="h-10 rounded-xl bg-teal-500 text-xs font-black text-slate-950"
              >
                {t('save')}
              </button>
            </div>
          </div>
        </div>
      )}

      <LaborVoucherModal
        open={voucherOpen}
        onClose={() => setVoucherOpen(false)}
        workType={draft.workType}
        party={draft.party}
        docNo={draft.docNo}
        refNo={draft.ref}
        items={draft.items}
        onItemsChanged={replaceItems}
      />
    </div>
  );
};
