import React, { useMemo, useRef, useState } from 'react';
import {
  appLocks,
  formatSmartDim,
  type LaborVoucherMode,
  type WeightLineItem,
} from '@korastock/shared';
import { Check, Copy, FileText, Image as ImageIcon, Plus, Send, X } from 'lucide-react';
import { getT } from '../../i18n';
import { useAppStore } from '../../stores/useAppStore';
import { resolveFreeUnitWeightKg } from '../../stores/useWeightStore';

interface Props {
  open: boolean;
  onClose: () => void;
  workType: 'OUT' | 'IN' | 'MIXED';
  party: string;
  docNo: string;
  refNo: string;
  items: WeightLineItem[];
  onItemsChanged?: (next: WeightLineItem[]) => void;
}

export const LaborVoucherModal: React.FC<Props> = ({
  open,
  onClose,
  workType,
  party,
  docNo,
  refNo,
  items,
  onItemsChanged,
}) => {
  const { lang, warehouse, session } = useAppStore();
  const t = getT(lang);

  const [mode, setMode] = useState<LaborVoucherMode>('CLIENT_WEIGHT');
  const [rate, setRate] = useState<number>(50);
  const [workers, setWorkers] = useState<number>(1);
  const [note, setNote] = useState<string>('');
  const [extraOpen, setExtraOpen] = useState(false);
  const [exName, setExName] = useState('');
  const [exQty, setExQty] = useState('');
  const [exKg, setExKg] = useState('');
  const [busyFmt, setBusyFmt] = useState<'PHOTO' | 'PDF' | null>(null);
  const [copied, setCopied] = useState(false);

  const voucherRef = useRef<HTMLDivElement>(null);

  const totalKg = useMemo(() => items.reduce((s, r) => s + Math.max(0, r.kg), 0), [items]);
  const totalPcs = useMemo(() => items.reduce((s, r) => s + Math.max(0, r.qty), 0), [items]);
  const qtl = totalKg / 100;
  const ton = totalKg / 1000;
  const totalBirr = Math.round(qtl * Math.max(0, rate));
  const safeWorkers = Math.max(1, Math.min(200, Math.floor(workers || 1)));
  const perWorkerBase = Math.floor(totalBirr / safeWorkers);
  const perWorkerRem = totalBirr % safeWorkers;

  if (!open) return null;

  const isInt = mode === 'INTERNAL';
  const isCliWt = mode === 'CLIENT_WEIGHT';
  const title = isInt ? t('laborVoucherInt') : isCliWt ? t('laborVoucherCliWt') : t('laborVoucherCliPay');
  const dateStr = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Addis_Ababa' }).format(new Date());

  const buildPlainText = () => {
    const head = isInt ? warehouse?.name || t('appBrand') : `${t('appBrand')}${warehouse?.name ? ` · ${warehouse.name}` : ''}`;
    const lines = [
      `${isCliWt ? '⚖️' : isInt ? '💰' : '🧾'} ${title} — ${head}`,
      `📅 ${dateStr}${docNo ? ` | 📄 ${docNo}` : ''}`,
      party ? `👤 ${party}` : '',
      refNo ? `📝 ${refNo}` : '',
      '━━━━━━━━━━━━━━━',
      ...items.map((it, i) => {
        const ext = isInt && it.isExtra ? ` [${t('wtExtTag')}]` : '';
        const wt = it.kg > 0 ? ` — ${(it.kg / 100).toFixed(2)} ${t('mcQuintal')}` : '';
        return `${i + 1}. ${it.name}${ext} (${it.qty.toLocaleString()})${wt}`;
      }),
      '━━━━━━━━━━━━━━━',
      `⚖️ ${t('laborWeightLbl')}: ${qtl.toFixed(2)} ${t('mcQuintal')} (${totalKg.toFixed(1)} ${t('mcKg')} | ${ton.toFixed(3)} ${t('mcTon')})`,
      !isCliWt ? `💵 ${qtl.toFixed(2)} × ${rate} ${t('laborBirr')} = ${totalBirr.toLocaleString()} ${t('laborBirr')}` : '',
      isInt && safeWorkers > 1
        ? `👥 ${safeWorkers}: ${perWorkerBase.toLocaleString()} ${t('laborBirr')}${perWorkerRem > 0 ? ` (+${perWorkerRem})` : ''}`
        : '',
      isInt && note.trim() ? `📝 ${note.trim()}` : '',
      isInt && session?.user.full_name ? `✍️ ${session.user.full_name}` : '',
    ];
    return lines.filter(Boolean).join('\n');
  };

  const handleAddExtra = () => {
    const q = Math.floor(Number(exQty || 0));
    if (!exName.trim() || q <= 0 || !onItemsChanged) return;
    const uKg = resolveFreeUnitWeightKg(exName, Number(exKg || 0));
    const nextItem: WeightLineItem = {
      id: `wl_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      name: exName.trim(),
      qty: q,
      unitKg: uKg,
      kg: uKg * q,
      isExtra: true,
    };
    onItemsChanged([...items, nextItem]);
    setExName('');
    setExQty('');
    setExKg('');
  };

  const handleExport = async (fmt: 'PHOTO' | 'PDF') => {
    const node = voucherRef.current;
    if (totalKg <= 0 || !node) return;
    await appLocks.run('export_voucher', async () => {
      setBusyFmt(fmt);
      try {
        // Lazy-load heavy export libraries only on user tap
        const [{ default: html2canvas }, jspdfMod] = await Promise.all([
          import('html2canvas'),
          fmt === 'PDF' ? import('jspdf') : Promise.resolve(null),
        ]);
        const scale = items.length > 20 ? 1.6 : 2.0;
        const canvas = await html2canvas(node, { scale, backgroundColor: '#ffffff', useCORS: true });

        let outFile: File;
        const prefix = isCliWt ? 'Cargo_Weight' : isInt ? 'Labor_Pay' : 'Client_Fee';
        const dTag = dateStr.replace(/\//g, '-');

        if (fmt === 'PDF' && jspdfMod) {
          const { jsPDF } = jspdfMod;
          const pdfW = 210;
          const imgH = (canvas.height / canvas.width) * pdfW;
          const pdfH = Math.max(148, Math.ceil(imgH));
          // Fix orientation mismatch when short voucher is wider than tall (210x148)
          const orient: 'l' | 'p' = pdfW > pdfH ? 'l' : 'p';
          const imgData = canvas.toDataURL('image/jpeg', 0.94);
          canvas.width = 0;
          canvas.height = 0;
          const doc = new jsPDF({ orientation: orient, unit: 'mm', format: [pdfW, pdfH], compress: true });
          const actualW = doc.internal.pageSize.getWidth();
          doc.addImage(imgData, 'JPEG', 0, 0, actualW, imgH, undefined, 'FAST');
          outFile = new File([doc.output('blob')], `${prefix}_${dTag}.pdf`, { type: 'application/pdf' });
        } else {
          const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.94));
          canvas.width = 0;
          canvas.height = 0;
          if (!blob) return;
          outFile = new File([blob], `${prefix}_${dTag}.jpg`, { type: 'image/jpeg' });
        }

        if (navigator.canShare && navigator.canShare({ files: [outFile] })) {
          await navigator.share({ files: [outFile], title, text: buildPlainText() });
        } else {
          const url = URL.createObjectURL(outFile);
          const a = document.createElement('a');
          a.href = url;
          a.download = outFile.name;
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 10_000);
        }
      } finally {
        setBusyFmt(null);
      }
    });
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(buildPlainText());
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleTelegram = () => {
    const txt = encodeURIComponent(buildPlainText());
    window.open(`https://t.me/share/url?url=&text=${txt}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-2.5 backdrop-blur-sm sm:items-center">
      <div className="flex max-h-[92vh] w-full max-w-md flex-col gap-2.5 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)] p-3.5 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-black text-[var(--teal)]">{title}</h3>
          <button type="button" onClick={onClose} className="rounded-lg border border-[var(--border-strong)] bg-[var(--surface-deep)] p-1.5">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {(['INTERNAL', 'CLIENT_PAY', 'CLIENT_WEIGHT'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`h-8 rounded-lg border text-[11px] font-black ${
                mode === m
                  ? 'border-[var(--teal)] bg-teal-500/20 text-teal-300'
                  : 'border-[var(--border-strong)] bg-[var(--surface-deep)] text-[var(--muted)]'
              }`}
            >
              {m === 'INTERNAL' ? t('laborModeInt') : m === 'CLIENT_PAY' ? t('laborModeCliPay') : t('laborModeCliWt')}
            </button>
          ))}
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto pr-0.5">
          <div className="rounded-xl border border-[var(--teal)] bg-[var(--surface-deep)] p-2.5">
            <div className="flex items-center justify-between text-xs font-black">
              <span>{t('laborWeightLbl')}</span>
              <span className="font-mono text-base text-[var(--teal)]">
                {qtl.toFixed(2)} {t('mcQuintal')}
              </span>
            </div>
            <div className="mt-1 flex justify-between text-[11px] font-bold text-[var(--muted)]">
              <span>
                {totalKg.toFixed(1)} {t('mcKg')} · {items.length} ({totalPcs.toLocaleString()})
              </span>
              <span>
                {ton.toFixed(3)} {t('mcTon')}
              </span>
            </div>
            {onItemsChanged && (
              <button
                type="button"
                onClick={() => setExtraOpen((v) => !v)}
                className="mt-2 flex w-full items-center justify-center gap-1 rounded-lg border border-dashed border-[var(--teal)] py-1 text-[11px] font-black text-[var(--teal)]"
              >
                <Plus className="h-3.5 w-3.5" />
                {t('laborAddExtra')}
              </button>
            )}
            {extraOpen && onItemsChanged && (
              <div className="mt-2 grid grid-cols-[1fr_54px_58px_32px] gap-1">
                <input
                  value={exName}
                  onChange={(e) => setExName(formatSmartDim(e.target.value))}
                  placeholder={t('wtItemPh')}
                  className="h-8 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-2 text-xs font-bold outline-none"
                />
                <input
                  type="number"
                  min={1}
                  value={exQty}
                  onChange={(e) => setExQty(e.target.value)}
                  placeholder={t('qtyPh')}
                  className="h-8 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-1.5 text-center font-mono text-xs font-bold outline-none"
                />
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={exKg}
                  onChange={(e) => setExKg(e.target.value)}
                  placeholder={t('wtUnitKgPh')}
                  className="h-8 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-1.5 text-center font-mono text-xs font-bold outline-none"
                />
                <button type="button" onClick={handleAddExtra} className="flex h-8 items-center justify-center rounded-lg bg-emerald-500 text-slate-950">
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>

          {!isCliWt && (
            <div className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--surface-deep)] p-2.5">
              <div className={isInt ? 'grid grid-cols-2 gap-2' : ''}>
                <label className="block">
                  <span className="text-[10px] font-black text-[var(--muted)]">{t('laborRateLbl')}</span>
                  <input
                    type="number"
                    min={0}
                    value={rate}
                    onChange={(e) => setRate(Math.max(0, Number(e.target.value || 0)))}
                    className="mt-0.5 h-8 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-2 text-center font-mono text-xs font-black outline-none"
                  />
                </label>
                {isInt && (
                  <label className="block">
                    <span className="text-[10px] font-black text-[var(--muted)]">{t('laborWorkersLbl')}</span>
                    <input
                      type="number"
                      min={1}
                      max={200}
                      value={workers}
                      onChange={(e) => setWorkers(Math.max(1, Math.floor(Number(e.target.value || 1))))}
                      className="mt-0.5 h-8 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-2 text-center font-mono text-xs font-black outline-none"
                    />
                  </label>
                )}
              </div>
              {isInt && (
                <input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={t('laborNotePh')}
                  className="h-8 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-2 text-xs font-bold outline-none"
                />
              )}
              <div className="flex items-center justify-between rounded-lg border border-[var(--teal)] bg-[var(--surface)] px-3 py-2">
                <span className="text-xs font-black">{t('laborTotalBirr')}</span>
                <span className="font-mono text-base font-black text-[var(--teal)]">
                  {totalBirr.toLocaleString()} {t('laborBirr')}
                </span>
              </div>
              {isInt && safeWorkers > 1 && (
                <div className="flex items-center justify-between text-xs font-bold text-[var(--muted)]">
                  <span>
                    {t('laborPerWorker')} ({safeWorkers})
                  </span>
                  <span className="font-mono font-black text-[var(--text)]">
                    {perWorkerBase.toLocaleString()} {t('laborBirr')}
                    {perWorkerRem > 0 ? ` (+${perWorkerRem})` : ''}
                  </span>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              disabled={busyFmt !== null || totalKg <= 0}
              onClick={() => handleExport('PHOTO')}
              className="flex h-9 items-center justify-center gap-1.5 rounded-xl bg-teal-500 text-xs font-black text-slate-950 disabled:opacity-45"
            >
              <ImageIcon className="h-3.5 w-3.5" />
              {busyFmt === 'PHOTO' ? '...' : t('btnPhoto')}
            </button>
            <button
              type="button"
              disabled={busyFmt !== null || totalKg <= 0}
              onClick={() => handleExport('PDF')}
              className="flex h-9 items-center justify-center gap-1.5 rounded-xl bg-sky-500 text-xs font-black text-white disabled:opacity-45"
            >
              <FileText className="h-3.5 w-3.5" />
              {busyFmt === 'PDF' ? '...' : t('btnPdf')}
            </button>
            <button
              type="button"
              disabled={totalKg <= 0}
              onClick={handleTelegram}
              className="flex h-9 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-deep)] text-xs font-black disabled:opacity-45"
            >
              <Send className="h-3.5 w-3.5" />
              {t('btnTelegram')}
            </button>
            <button
              type="button"
              disabled={totalKg <= 0}
              onClick={handleCopy}
              className="flex h-9 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-deep)] text-xs font-black disabled:opacity-45"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? t('copiedOk') : t('btnCopy')}
            </button>
          </div>
        </div>

        {/* Off-screen high-resolution printable voucher DOM for html2canvas / jsPDF */}
        <div className="pointer-events-none fixed -left-[9999px] top-0">
          <div ref={voucherRef} style={{ width: 680, background: '#ffffff', color: '#0f172a', padding: 24, fontFamily: 'system-ui, sans-serif' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '2.5px solid #0284c7', paddingBottom: 10 }}>
              <div>
                <div style={{ fontSize: 19, fontWeight: 900 }}>{t('appBrand')}</div>
                <div style={{ fontSize: 11, fontWeight: 800, color: '#0284c7' }}>{t('appSub')}</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 14, fontWeight: 900 }}>{title}</div>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#475569' }}>
                  {[warehouse?.name, dateStr, isInt ? workType : ''].filter(Boolean).join(' · ')}
                </div>
              </div>
            </div>
            {(party || docNo || refNo) && (
              <div style={{ display: 'flex', gap: 16, marginTop: 10, padding: '8px 12px', background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: 8, fontSize: 12, fontWeight: 800 }}>
                {party && <span>👤 {party}</span>}
                {docNo && <span>📄 {docNo}</span>}
                {refNo && <span>📝 {refNo}</span>}
              </div>
            )}
            <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 12, fontSize: 12 }}>
              <thead>
                <tr style={{ background: '#1e293b', color: '#ffffff' }}>
                  <th style={{ width: 38, padding: 7, border: '1px solid #1e293b' }}>#</th>
                  <th style={{ padding: '7px 10px', border: '1px solid #1e293b', textAlign: 'left' }}>Item</th>
                  <th style={{ width: 80, padding: 7, border: '1px solid #1e293b' }}>Qty</th>
                  <th style={{ width: 125, padding: 7, border: '1px solid #1e293b', textAlign: 'right' }}>Weight</th>
                </tr>
              </thead>
              <tbody>
                {items.map((it, idx) => (
                  <tr key={it.id} style={{ background: idx % 2 ? '#f8fafc' : '#ffffff' }}>
                    <td style={{ padding: 6, border: '1px solid #cbd5e1', textAlign: 'center', fontWeight: 800 }}>{idx + 1}</td>
                    <td style={{ padding: '6px 10px', border: '1px solid #cbd5e1', fontWeight: 900 }}>
                      {it.name}
                      {isInt && it.isExtra && (
                        <span style={{ marginLeft: 6, fontSize: 10, padding: '1px 5px', borderRadius: 5, background: '#fef3c7', color: '#92400e' }}>
                          {t('wtExtTag')}
                        </span>
                      )}
                    </td>
                    <td style={{ padding: 6, border: '1px solid #cbd5e1', textAlign: 'center', fontFamily: 'monospace', fontWeight: 800 }}>
                      {it.qty.toLocaleString()}
                    </td>
                    <td style={{ padding: 6, border: '1px solid #cbd5e1', textAlign: 'right', fontFamily: 'monospace', fontWeight: 900, color: '#0f766e' }}>
                      {it.kg > 0 ? `${(it.kg / 100).toFixed(2)} ${t('mcQuintal')}` : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr style={{ background: '#ecfdf5', fontWeight: 900 }}>
                  <td colSpan={2} style={{ padding: '8px 10px', border: '1px solid #cbd5e1', color: '#065f46' }}>
                    {items.length} · {totalPcs.toLocaleString()}
                  </td>
                  <td style={{ padding: 8, border: '1px solid #cbd5e1', textAlign: 'center', fontFamily: 'monospace', color: '#065f46' }}>
                    {totalPcs.toLocaleString()}
                  </td>
                  <td style={{ padding: 8, border: '1px solid #cbd5e1', textAlign: 'right', fontFamily: 'monospace', color: '#047857' }}>
                    {qtl.toFixed(2)} {t('mcQuintal')}
                  </td>
                </tr>
              </tfoot>
            </table>
            <div style={{ marginTop: 12, padding: 12, borderRadius: 10, border: '2px solid #0d9488', background: '#f0fdfa', display: 'flex', justifyContent: 'space-between', fontWeight: 900 }}>
              <span>
                {qtl.toFixed(2)} {t('mcQuintal')} ({totalKg.toFixed(1)} {t('mcKg')} · {ton.toFixed(3)} {t('mcTon')})
              </span>
              {!isCliWt && (
                <span style={{ color: '#0f766e' }}>
                  {totalBirr.toLocaleString()} {t('laborBirr')}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
