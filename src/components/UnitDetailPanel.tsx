import { useEffect, useState } from 'react';
import { CalendarClock, Landmark, Layers, Link2, RotateCcw, X } from 'lucide-react';
import type { MergedLot } from '../types/implantacao';
import { STATUS_VISUALS } from '../utils/visualStyles';
import {
  formatRelativeDelivery,
  getUnitDisplayId,
  statusLabel,
} from '../utils/sheetsParser';

interface UnitDetailPanelProps {
  lot: MergedLot | null;
  calibrationMode: boolean;
  onClose: () => void;
  onUpdateSheetBinding: (pinId: string, sheetId: string) => void;
  onResetPinOverride: (pinId: string) => void;
  hasOverride: boolean;
}

export function UnitDetailPanel({
  lot,
  calibrationMode,
  onClose,
  onUpdateSheetBinding,
  onResetPinOverride,
  hasOverride,
}: UnitDetailPanelProps) {
  const [bindingDraft, setBindingDraft] = useState('');

  useEffect(() => {
    setBindingDraft(lot?.boundSheetId ?? '');
  }, [lot?.pin.id, lot?.boundSheetId]);

  if (!lot) {
    return (
      <aside className="rounded-xl border border-slate-200 bg-white p-5 h-full flex flex-col justify-center text-center">
        <p className="font-display text-sm font-semibold text-slate-900 mb-1">
          Selecione uma unidade
        </p>
        <p className="text-xs text-slate-500 leading-relaxed max-w-[220px] mx-auto">
          Clique em qualquer marcador no mapa para consultar disponibilidade, modelo de
          financiamento, entrega prevista e fase.
        </p>
      </aside>
    );
  }

  const vis = STATUS_VISUALS[lot.status];
  const relative = formatRelativeDelivery(lot.deliveryDateIso);
  const extraEntries = Object.entries(lot.unit?.extras ?? {});
  const displayId = getUnitDisplayId(lot);

  return (
    <aside
      aria-label={`Detalhes da unidade ${displayId}`}
      className="rounded-xl border border-slate-200 bg-white flex flex-col h-full overflow-hidden"
    >
      <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 mb-1">
            <span>Quadra {lot.unit?.block || lot.pin.block}</span>
            <span aria-hidden="true">·</span>
            <span>{lot.phase || 'Sem fase'}</span>
            {displayId !== lot.pin.id && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono">{lot.pin.id}</span>
              </>
            )}
          </div>
          <h2 className="font-display text-xl font-bold text-slate-900 font-mono tabular-nums tracking-tight">
            {/^\d+$/.test(displayId) ? `Unidade ${displayId}` : displayId}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar detalhes da unidade"
          className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
        {/* Status */}
        <div className="pb-4 border-b border-slate-100">
          <div className="text-xs text-slate-500 mb-1.5">Situação</div>
          <div className="flex items-center gap-2">
            <span
              className="w-3 h-3 rounded-full shrink-0"
              style={{
                backgroundColor: lot.status === 'sem_vinculo' ? '#FFFFFF' : vis.dotColor,
                border:
                  lot.status === 'sem_vinculo'
                    ? '1.5px dashed #64748B'
                    : '1px solid rgba(15,23,42,0.18)',
              }}
              aria-hidden="true"
            />
            <span className="font-display text-base font-semibold" style={{ color: vis.textColor }}>
              {lot.unit?.statusRaw || statusLabel(lot.status)}
            </span>
          </div>
          {!lot.unit && (
            <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
              Nenhum registro encontrado na planilha para o código{' '}
              <span className="font-mono text-slate-700">{lot.boundSheetId}</span>.
            </p>
          )}
        </div>

        {/* Core 3 fields requested by user */}
        <div className="space-y-4">
          {lot.financing.trim() && (
            <div className="flex items-start gap-3">
              <Landmark className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <div className="text-xs text-slate-500">Modelo de financiamento</div>
                <div className="text-sm font-medium text-slate-900 mt-0.5">
                  {lot.financing}
                </div>
              </div>
            </div>
          )}

          <div className="flex items-start gap-3">
            <CalendarClock className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <div className="text-xs text-slate-500">
                Data prevista no contrato de entrega
              </div>
              <div className="font-mono tabular-nums text-sm font-medium text-slate-900 mt-0.5">
                {lot.deliveryDateDisplay}
              </div>
              {lot.deliveryDateIso && (
                <div
                  className={`text-xs mt-0.5 ${
                    relative.tone === 'past'
                      ? 'text-slate-600'
                      : relative.tone === 'soon'
                      ? 'text-amber-700'
                      : 'text-slate-500'
                  }`}
                >
                  {relative.label}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Layers className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <div className="text-xs text-slate-500">Fase</div>
              <div className="text-sm font-medium text-slate-900 mt-0.5">
                {lot.phase || 'Não informada'}
              </div>
            </div>
          </div>
        </div>

        {/* Extra spreadsheet columns */}
        {extraEntries.length > 0 && (
          <div className="pt-4 border-t border-slate-100">
            <h3 className="text-xs font-semibold text-slate-500 mb-3">
              Outras informações da planilha
            </h3>
            <dl className="space-y-2.5 text-sm">
              {extraEntries.map(([key, value]) => (
                <div key={key} className="flex flex-col">
                  <dt className="text-xs text-slate-500">{key}</dt>
                  <dd className="text-slate-900 font-medium break-words">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}

        {/* Sheet ID Binding & Calibration */}
        {(calibrationMode || !lot.unit) && (
          <div className="pt-4 border-t border-slate-200 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <Link2 className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
              <span>Vínculo com a planilha</span>
            </div>
            <label htmlFor="pin-sheet-binding" className="block text-xs text-slate-500">
              Código desta unidade na coluna da planilha (ex.: Casa 01, Q1-01):
            </label>
            <div className="flex gap-2">
              <input
                id="pin-sheet-binding"
                type="text"
                value={bindingDraft}
                onChange={(e) => setBindingDraft(e.target.value)}
                className="flex-1 min-w-0 rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
              <button
                type="button"
                onClick={() => onUpdateSheetBinding(lot.pin.id, bindingDraft.trim())}
                className="px-3 py-1.5 rounded-md bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                Vincular
              </button>
            </div>
            {hasOverride && (
              <button
                type="button"
                onClick={() => onResetPinOverride(lot.pin.id)}
                className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                Restaurar posição e vínculo padrão
              </button>
            )}
          </div>
        )}
      </div>

      {lot.unit && (
        <div className="px-5 py-2.5 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between text-[11px] text-slate-500 font-mono tabular-nums">
          <span>Linha {lot.unit.rowNumber} da planilha</span>
          <span>
            {lot.pin.xPct.toFixed(1)}%, {lot.pin.yPct.toFixed(1)}%
          </span>
        </div>
      )}
    </aside>
  );
}
