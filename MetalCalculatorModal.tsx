import React, { useMemo, useState } from 'react';
import {
  computeMetalCalcFromSpec,
  MC_ALLOYS,
  MC_IPE_STD,
  MC_SHAPES,
  MC_UPN_STD,
  type MetalShapeId,
  type ProfileDims,
} from '@korastock/shared';
import { X } from 'lucide-react';
import { getT } from '../../i18n';
import { useAppStore } from '../../stores/useAppStore';

interface Props {
  open: boolean;
  onClose: () => void;
}

export const MetalCalculatorModal: React.FC<Props> = ({ open, onClose }) => {
  const { lang } = useAppStore();
  const t = getT(lang);
  const [shape, setShape] = useState<MetalShapeId>('SQ_TUBE');
  const [dims, setDims] = useState<ProfileDims>({ a: 40, b: 20, t: 1.2 });
  const [lengthM, setLengthM] = useState(6);
  const [qty, setQty] = useState(1);
  const [rho, setRho] = useState(7.85);

  const shapeDef = useMemo(() => MC_SHAPES.find((s) => s.id === shape) ?? MC_SHAPES[0]!, [shape]);
  const res = useMemo(() => computeMetalCalcFromSpec(shape, dims, lengthM, rho, qty), [shape, dims, lengthM, rho, qty]);

  if (!open) return null;

  const selectShape = (id: MetalShapeId) => {
    const def = MC_SHAPES.find((s) => s.id === id);
    if (!def) return;
    setShape(id);
    setLengthM(def.defaultLengthM);
    const nextDims: ProfileDims = {};
    def.fields.forEach((f) => {
      nextDims[f.key] = f.defaultVal;
    });
    setDims(nextDims);
  };

  const stdMap = shape === 'CHANNEL' ? MC_UPN_STD : shape === 'BEAM' ? MC_IPE_STD : null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-2.5 backdrop-blur-sm sm:items-center">
      <div className="flex max-h-[90vh] w-full max-w-md flex-col gap-2.5 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)] p-3.5">
        <div className="flex items-center justify-between">
          <b className="text-sm text-[var(--teal)]">{t('mMetalCalc')}</b>
          <button type="button" onClick={onClose} className="rounded-lg border border-[var(--border-strong)] p-1">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1.5 overflow-y-auto">
          {MC_SHAPES.map((sh) => (
            <button
              key={sh.id}
              type="button"
              onClick={() => selectShape(sh.id)}
              className={`rounded-lg border px-2 py-1.5 text-[10.5px] font-black ${
                shape === sh.id
                  ? 'border-[var(--teal)] bg-teal-500/20 text-teal-300'
                  : 'border-[var(--border-strong)] bg-[var(--surface-deep)] text-[var(--muted)]'
              }`}
            >
              {sh.id}
            </button>
          ))}
        </div>

        {stdMap && (
          <select
            onChange={(e) => {
              const sz = Number(e.target.value);
              const preset = stdMap[sz];
              if (preset) setDims(preset);
            }}
            className="h-9 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-deep)] px-2 text-xs font-bold"
          >
            <option value="">{shape === 'CHANNEL' ? 'UPN Standard' : 'IPE Standard'}</option>
            {Object.keys(stdMap).map((sz) => (
              <option key={sz} value={sz}>
                {shape === 'CHANNEL' ? `UPN ${sz}` : `IPE ${sz}`}
              </option>
            ))}
          </select>
        )}

        <div className="grid grid-cols-2 gap-2">
          {shapeDef.fields.map((f) => (
            <label key={f.key} className="block">
              <span className="text-[10px] font-black uppercase text-[var(--muted)]">{f.key} (mm)</span>
              <input
                type="number"
                step="any"
                value={dims[f.key] ?? ''}
                onChange={(e) => setDims({ ...dims, [f.key]: Number(e.target.value) })}
                className="mt-0.5 h-8 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-deep)] px-2 text-center font-mono text-xs font-black outline-none"
              />
            </label>
          ))}
          {shape !== 'SHEET' && (
            <label className="block">
              <span className="text-[10px] font-black text-[var(--muted)]">Length (m)</span>
              <input
                type="number"
                step="any"
                value={lengthM}
                onChange={(e) => setLengthM(Number(e.target.value))}
                className="mt-0.5 h-8 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-deep)] px-2 text-center font-mono text-xs font-black outline-none"
              />
            </label>
          )}
          <label className="block">
            <span className="text-[10px] font-black text-[var(--muted)]">{t('qtyPh')}</span>
            <input
              type="number"
              min={1}
              value={qty}
              onChange={(e) => setQty(Math.max(1, Math.floor(Number(e.target.value || 1))))}
              className="mt-0.5 h-8 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-deep)] px-2 text-center font-mono text-xs font-black outline-none"
            />
          </label>
          <label className="block">
            <span className="text-[10px] font-black text-[var(--muted)]">Alloy (g/cm³)</span>
            <select
              value={rho}
              onChange={(e) => setRho(Number(e.target.value))}
              className="mt-0.5 h-8 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-deep)] px-2 text-xs font-bold"
            >
              {MC_ALLOYS.filter((a) => a.id !== 'CUSTOM').map((a) => (
                <option key={a.id} value={a.rho}>
                  {a.id} ({a.rho})
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="rounded-xl border-2 border-[var(--teal)] bg-[var(--surface-deep)] p-3 text-center">
          {res.ok ? (
            <div className="grid grid-cols-3 gap-2 font-mono">
              <div>
                <div className="text-[10px] font-bold text-[var(--muted)]">{res.isSheet ? 'kg/m²' : 'kg/m'}</div>
                <div className="text-sm font-black">{res.kgPerUnit.toFixed(3)}</div>
              </div>
              <div>
                <div className="text-[10px] font-bold text-[var(--muted)]">1 pc (kg)</div>
                <div className="text-sm font-black">{res.kgPerPc.toFixed(3)}</div>
              </div>
              <div>
                <div className="text-[10px] font-bold text-[var(--muted)]">{t('mcQuintal')}</div>
                <div className="text-base font-black text-[var(--teal)]">{(res.totalKg / 100).toFixed(2)}</div>
              </div>
            </div>
          ) : (
            <div className="text-xs font-black text-rose-400">Invalid Geometry</div>
          )}
        </div>
      </div>
    </div>
  );
};
