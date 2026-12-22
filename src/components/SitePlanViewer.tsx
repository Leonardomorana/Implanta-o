import { useCallback, useEffect, useRef, useState } from 'react';
import { Maximize2, Move, ZoomIn, ZoomOut } from 'lucide-react';
import {
  SITE_PLAN_HEIGHT,
  SITE_PLAN_IMAGE,
  SITE_PLAN_WIDTH,
} from '../data/lots';
import type { ColorByMode, MergedLot } from '../types/implantacao';
import {
  buildCategoryColorMap,
  STATUS_VISUALS,
} from '../utils/visualStyles';
import {
  getShortUnitNumber,
  getUnitDisplayId,
  statusLabel,
} from '../utils/sheetsParser';

interface SitePlanViewerProps {
  lots: MergedLot[];
  matchedIds: Set<string>;
  selectedId: string | null;
  colorBy: ColorByMode;
  hasSheetData: boolean;
  calibrationMode: boolean;
  onSelectLot: (pinId: string) => void;
  onMovePin: (pinId: string, xPct: number, yPct: number) => void;
}

const MIN_SCALE = 1;
const MAX_SCALE = 5;

export function SitePlanViewer({
  lots,
  matchedIds,
  selectedId,
  colorBy,
  hasSheetData,
  calibrationMode,
  onSelectLot,
  onMovePin,
}: SitePlanViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  const [scale, setScale] = useState(1);
  const [translate, setTranslate] = useState({ x: 0, y: 0 });
  const [hoveredLot, setHoveredLot] = useState<{
    lot: MergedLot;
    clientX: number;
    clientY: number;
  } | null>(null);
  const [isPanning, setIsPanning] = useState(false);

  const panStateRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  }>({ active: false, startX: 0, startY: 0, originX: 0, originY: 0, moved: false });

  const dragPinRef = useRef<{ pinId: string } | null>(null);

  const phaseColorMap = buildCategoryColorMap(lots.map((l) => l.phase));
  const financingColorMap = buildCategoryColorMap(
    lots.map((l) => l.financing.trim()).filter(Boolean)
  );

  const clampTranslate = useCallback(
    (nx: number, ny: number, targetScale: number) => {
      const container = containerRef.current;
      if (!container || targetScale <= 1) return { x: 0, y: 0 };
      const maxX = (container.clientWidth * (targetScale - 1)) / 2 + 120;
      const maxY = (container.clientHeight * (targetScale - 1)) / 2 + 120;
      return {
        x: Math.max(-maxX, Math.min(maxX, nx)),
        y: Math.max(-maxY, Math.min(maxY, ny)),
      };
    },
    []
  );

  const zoomBy = useCallback(
    (delta: number) => {
      setScale((prev) => {
        const next = Math.max(MIN_SCALE, Math.min(MAX_SCALE, +(prev + delta).toFixed(2)));
        setTranslate((t) => clampTranslate(t.x, t.y, next));
        return next;
      });
    },
    [clampTranslate]
  );

  const resetView = useCallback(() => {
    setScale(1);
    setTranslate({ x: 0, y: 0 });
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 0.35 : -0.35;
      setScale((prev) => {
        const next = Math.max(MIN_SCALE, Math.min(MAX_SCALE, +(prev + factor).toFixed(2)));
        setTranslate((t) => clampTranslate(t.x, t.y, next));
        return next;
      });
    };
    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [clampTranslate]);

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button[data-pin="true"]')) return;
    panStateRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      originX: translate.x,
      originY: translate.y,
      moved: false,
    };
    setIsPanning(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragPinRef.current && stageRef.current) {
      const rect = stageRef.current.getBoundingClientRect();
      const xPct = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
      const yPct = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
      onMovePin(dragPinRef.current.pinId, +xPct.toFixed(2), +yPct.toFixed(2));
      return;
    }

    if (!panStateRef.current.active) return;
    const dx = e.clientX - panStateRef.current.startX;
    const dy = e.clientY - panStateRef.current.startY;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
      panStateRef.current.moved = true;
    }
    setTranslate(
      clampTranslate(
        panStateRef.current.originX + dx,
        panStateRef.current.originY + dy,
        scale
      )
    );
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragPinRef.current) {
      dragPinRef.current = null;
      return;
    }
    if (panStateRef.current.active) {
      panStateRef.current.active = false;
      setIsPanning(false);
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  const getPinColors = (lot: MergedLot) => {
    if (colorBy === 'fase') {
      const sw = phaseColorMap.get(lot.phase);
      if (sw) return { bg: sw.bg, border: sw.border, text: sw.text };
    }
    if (colorBy === 'financiamento' && hasSheetData) {
      const key = lot.financing.trim();
      if (!lot.unit || !key) {
        return {
          bg: STATUS_VISUALS.sem_vinculo.pinBg,
          border: STATUS_VISUALS.sem_vinculo.pinBorder,
          text: STATUS_VISUALS.sem_vinculo.pinText,
        };
      }
      const sw = financingColorMap.get(key);
      if (sw) return { bg: sw.bg, border: sw.border, text: sw.text };
    }
    const vis = STATUS_VISUALS[lot.status];
    return { bg: vis.pinBg, border: vis.pinBorder, text: vis.pinText };
  };

  const legendItems: Array<{
    label: string;
    color: string;
    count: number;
    dashed?: boolean;
  }> = (() => {
    if (colorBy === 'fase') {
      return Array.from(phaseColorMap.entries()).map(([label, sw]) => ({
        label,
        color: sw.bg,
        count: lots.filter((l) => l.phase === label).length,
        dashed: false,
      }));
    }
    if (colorBy === 'financiamento' && hasSheetData) {
      return Array.from(financingColorMap.entries()).map(([label, sw]) => ({
        label,
        color: sw.bg,
        count: lots.filter(
          (l) => l.unit && l.financing.trim() === label
        ).length,
        dashed: false,
      }));
    }
    const coreKeys = ['vendida', 'disponivel', 'bloqueada'] as const;
    const allKeys = ['vendida', 'disponivel', 'bloqueada', 'reservada', 'sem_vinculo'] as const;
    return allKeys
      .map((key) => ({
        key,
        label: STATUS_VISUALS[key].label,
        color: STATUS_VISUALS[key].dotColor,
        dashed: key === 'sem_vinculo',
        count: lots.filter((l) => l.status === key).length,
      }))
      .filter((item) => coreKeys.includes(item.key as (typeof coreKeys)[number]) || item.count > 0)
      .map(({ key: _key, ...rest }) => rest);
  })();

  return (
    <div className="flex flex-col h-full bg-white rounded-xl border border-slate-200 overflow-hidden">
      {/* Toolbar */}
      <div className="px-4 py-2.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-white">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600">
          {legendItems.map((item) => (
            <span key={item.label} className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{
                  backgroundColor: item.dashed ? '#FFFFFF' : item.color,
                  border: item.dashed ? '1.5px dashed #64748B' : '1px solid rgba(15,23,42,0.2)',
                }}
                aria-hidden="true"
              />
              <span>{item.label}</span>
              <span className="font-mono tabular-nums text-slate-400">{item.count}</span>
            </span>
          ))}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {calibrationMode && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2 py-1 mr-1 whitespace-nowrap">
              <Move className="w-3.5 h-3.5" aria-hidden="true" />
              Arraste um pino para ajustar
            </span>
          )}
          <span className="font-mono text-xs tabular-nums text-slate-500 w-11 text-right mr-1">
            {Math.round(scale * 100)}%
          </span>
          <button
            type="button"
            onClick={() => zoomBy(-0.5)}
            disabled={scale <= MIN_SCALE}
            aria-label="Diminuir zoom"
            className="p-1.5 rounded-md border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40 transition-colors cursor-pointer"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => zoomBy(0.5)}
            disabled={scale >= MAX_SCALE}
            aria-label="Aumentar zoom"
            className="p-1.5 rounded-md border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40 transition-colors cursor-pointer"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={resetView}
            aria-label="Ajustar mapa à tela"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
            Ajustar
          </button>
        </div>
      </div>

      {/* Pan/Zoom Viewport */}
      <div
        ref={containerRef}
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={handleStagePointerUp}
        onPointerLeave={handleStagePointerUp}
        className={`relative flex-1 min-h-[380px] lg:min-h-[500px] bg-white overflow-hidden select-none flex items-center justify-center ${
          calibrationMode ? 'cursor-crosshair' : isPanning ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        <div
          ref={stageRef}
          className="relative w-full max-w-full"
          style={{
            aspectRatio: `${SITE_PLAN_WIDTH} / ${SITE_PLAN_HEIGHT}`,
            transform: `translate3d(${translate.x}px, ${translate.y}px, 0) scale(${scale})`,
            transformOrigin: 'center center',
            transition: isPanning || dragPinRef.current ? 'none' : 'transform 160ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        >
          <img
            src={SITE_PLAN_IMAGE}
            alt="Implantação unificada das fases 1, 2 e 3"
            draggable={false}
            referrerPolicy="no-referrer"
            className="w-full h-full object-contain block pointer-events-none"
          />

          {/* Interactive Pin Layer */}
          <div className="absolute inset-0">
            {lots.map((lot) => {
              const isMatched = matchedIds.has(lot.pin.id);
              const isSelected = selectedId === lot.pin.id;
              const colors = getPinColors(lot);
              const pinLabel = getShortUnitNumber(lot);
              const displayId = getUnitDisplayId(lot);
              const pinWidthPct =
                lot.pin.size === 'md'
                  ? '1.32%'
                  : lot.pin.size === 'sm'
                  ? '1.14%'
                  : '0.90%';
              const isUnlinked =
                lot.status === 'sem_vinculo' && colorBy === 'disponibilidade';
              const isTransparentInFinancing =
                colorBy === 'financiamento' &&
                hasSheetData &&
                (lot.status === 'disponivel' || lot.status === 'bloqueada');
              const pinOpacity = isTransparentInFinancing
                ? isSelected
                  ? 0.9
                  : 0
                : isMatched
                ? 1
                : 0.16;

              return (
                <button
                  key={lot.pin.id}
                  type="button"
                  data-pin="true"
                  aria-label={`Unidade ${displayId}${
                    displayId !== lot.pin.id ? ` (${lot.pin.id})` : ''
                  } — ${statusLabel(lot.status)}${lot.phase ? ` — ${lot.phase}` : ''}`}
                  onPointerDown={(e) => {
                    if (calibrationMode) {
                      e.stopPropagation();
                      dragPinRef.current = { pinId: lot.pin.id };
                      onSelectLot(lot.pin.id);
                    }
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectLot(lot.pin.id);
                  }}
                  onMouseEnter={(e) => {
                    setHoveredLot({
                      lot,
                      clientX: e.clientX,
                      clientY: e.clientY,
                    });
                  }}
                  onMouseMove={(e) => {
                    setHoveredLot({
                      lot,
                      clientX: e.clientX,
                      clientY: e.clientY,
                    });
                  }}
                  onMouseLeave={() => setHoveredLot(null)}
                  style={{
                    left: `${lot.pin.xPct}%`,
                    top: `${lot.pin.yPct}%`,
                    width: pinWidthPct,
                    aspectRatio: '1 / 1',
                    backgroundColor: isTransparentInFinancing
                      ? isSelected
                        ? 'rgba(255,255,255,0.9)'
                        : 'transparent'
                      : isUnlinked
                      ? 'rgba(255,255,255,0.92)'
                      : colors.bg,
                    borderColor: isSelected
                      ? '#0F172A'
                      : isTransparentInFinancing
                      ? 'transparent'
                      : isUnlinked
                      ? '#A1A1AA'
                      : colors.border,
                    opacity: pinOpacity,
                    transform: isSelected
                      ? 'translate(-50%, -50%) scale(1.45)'
                      : 'translate(-50%, -50%)',
                    zIndex: isSelected ? 30 : isTransparentInFinancing ? 2 : isMatched ? 10 : 1,
                  }}
                  className={`absolute rounded-full border transition-[transform,opacity] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 cursor-pointer flex items-center justify-center overflow-hidden p-0 ${
                    isTransparentInFinancing && !isSelected ? 'shadow-none' : 'shadow-xs'
                  } ${
                    isSelected ? 'ring-2 ring-white ring-offset-1 ring-offset-slate-900' : ''
                  }`}
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="w-full h-full block pointer-events-none select-none"
                    aria-hidden="true"
                  >
                    <text
                      x="12"
                      y="12.8"
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fill={
                        isTransparentInFinancing && !isSelected
                          ? 'transparent'
                          : isUnlinked || isTransparentInFinancing
                          ? '#0F172A'
                          : colors.text
                      }
                      fontSize={pinLabel.length >= 3 ? '9.5' : '11.5'}
                      fontWeight="700"
                      fontFamily="IBM Plex Mono, ui-monospace, monospace"
                    >
                      {pinLabel}
                    </text>
                  </svg>
                </button>
              );
            })}
          </div>
        </div>

        {/* Hover Tooltip (viewport-anchored) */}
        {hoveredLot && (
          <div
            role="tooltip"
            className="fixed z-50 pointer-events-none rounded-lg border border-slate-200 bg-white/95 backdrop-blur-sm shadow-lg px-3 py-2 text-xs text-slate-800 max-w-[240px]"
            style={{
              left: Math.min(window.innerWidth - 260, hoveredLot.clientX + 14),
              top: Math.max(12, hoveredLot.clientY - 12),
            }}
          >
            <div className="flex items-center justify-between gap-3 mb-1">
              <div className="min-w-0">
                <span className="font-display font-semibold text-slate-900 font-mono">
                  {/^\d+$/.test(getUnitDisplayId(hoveredLot.lot))
                    ? `Unidade ${getUnitDisplayId(hoveredLot.lot)}`
                    : getUnitDisplayId(hoveredLot.lot)}
                </span>
                {getUnitDisplayId(hoveredLot.lot) !== hoveredLot.lot.pin.id && (
                  <span className="ml-1.5 text-[10px] font-mono text-slate-400">
                    ({hoveredLot.lot.pin.id})
                  </span>
                )}
              </div>
              <span
                className="font-medium shrink-0"
                style={{ color: STATUS_VISUALS[hoveredLot.lot.status].textColor }}
              >
                {hoveredLot.lot.unit?.statusRaw || statusLabel(hoveredLot.lot.status)}
              </span>
            </div>
            <div className="space-y-0.5 text-[11px] text-slate-600">
              <div className="flex justify-between gap-3">
                <span>Fase</span>
                <span className="font-medium text-slate-900">{hoveredLot.lot.phase || '—'}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span>Financiamento</span>
                <span className="font-medium text-slate-900 truncate max-w-[130px]">
                  {hoveredLot.lot.financing || '—'}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span>Entrega prevista</span>
                <span className="font-mono tabular-nums font-medium text-slate-900">
                  {hoveredLot.lot.deliveryDateDisplay}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="px-4 py-2 border-t border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
        <span>Use a roda do mouse para ampliar e arraste para navegar pela implantação.</span>
        <span className="font-mono tabular-nums">
          {matchedIds.size} de {lots.length} unidades visíveis
        </span>
      </div>
    </div>
  );
}
