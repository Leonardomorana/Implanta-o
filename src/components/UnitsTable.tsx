import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Download, MapPin } from 'lucide-react';
import type { MergedLot } from '../types/implantacao';
import { buildCsvExport, getUnitDisplayId, statusLabel } from '../utils/sheetsParser';
import { STATUS_VISUALS } from '../utils/visualStyles';

interface UnitsTableProps {
  lots: MergedLot[];
  selectedId: string | null;
  onLocateOnMap: (pinId: string) => void;
}

type SortKey = 'id' | 'phase' | 'status' | 'financing' | 'deliveryDate';
type SortDir = 'asc' | 'desc';

export function UnitsTable({ lots, selectedId, onLocateOnMap }: UnitsTableProps) {
  const [sortKey, setSortKey] = useState<SortKey>('id');
  const [sortDir, setSortDir] = useState<SortDir>('asc');

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const sortedLots = useMemo(() => {
    const dir = sortDir === 'asc' ? 1 : -1;
    return [...lots].sort((a, b) => {
      switch (sortKey) {
        case 'phase':
          return dir * a.phase.localeCompare(b.phase, 'pt-BR', { numeric: true });
        case 'status':
          return dir * statusLabel(a.status).localeCompare(statusLabel(b.status), 'pt-BR');
        case 'financing':
          return dir * (a.financing || 'zzz').localeCompare(b.financing || 'zzz', 'pt-BR');
        case 'deliveryDate': {
          const da = a.deliveryDateIso ?? '9999-99-99';
          const db = b.deliveryDateIso ?? '9999-99-99';
          return dir * da.localeCompare(db);
        }
        default:
          return dir * a.pin.id.localeCompare(b.pin.id, 'pt-BR', { numeric: true });
      }
    });
  }, [lots, sortKey, sortDir]);

  const handleExportCsv = () => {
    const csv = '\uFEFF' + buildCsvExport(sortedLots);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'implantacao-unidades.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) {
      return <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />;
    }
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3.5 h-3.5 text-slate-900" aria-hidden="true" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-slate-900" aria-hidden="true" />
    );
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden flex flex-col">
      <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm text-slate-600">
          <span className="font-mono tabular-nums font-semibold text-slate-900">
            {sortedLots.length}
          </span>{' '}
          {sortedLots.length === 1 ? 'unidade listada' : 'unidades listadas'}
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          disabled={sortedLots.length === 0}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          Exportar CSV
        </button>
      </div>

      {sortedLots.length === 0 ? (
        <div className="py-16 px-6 text-center text-sm text-slate-500">
          Nenhuma unidade corresponde aos filtros atuais.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                <th className="py-2.5 pl-5 pr-3 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('id')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    Unidade
                    {renderSortIcon('id')}
                  </button>
                </th>
                <th className="py-2.5 px-3 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('phase')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    Fase
                    {renderSortIcon('phase')}
                  </button>
                </th>
                <th className="py-2.5 px-3 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('status')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    Situação
                    {renderSortIcon('status')}
                  </button>
                </th>
                <th className="py-2.5 px-3 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('financing')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    Modelo de financiamento
                    {renderSortIcon('financing')}
                  </button>
                </th>
                <th className="py-2.5 px-3 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('deliveryDate')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    Entrega prevista (contrato)
                    {renderSortIcon('deliveryDate')}
                  </button>
                </th>
                <th className="py-2.5 pl-3 pr-5 text-right whitespace-nowrap">Mapa</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedLots.map((lot) => {
                const vis = STATUS_VISUALS[lot.status];
                const isSelected = selectedId === lot.pin.id;
                return (
                  <tr
                    key={lot.pin.id}
                    className={`transition-colors ${
                      isSelected ? 'bg-slate-100/80' : 'hover:bg-slate-50/80'
                    }`}
                  >
                    <td className="py-2.5 pl-5 pr-3 whitespace-nowrap">
                      <span className="font-mono tabular-nums font-semibold text-slate-900">
                        {getUnitDisplayId(lot)}
                      </span>
                      {getUnitDisplayId(lot) !== lot.pin.id && (
                        <span className="ml-2 text-xs text-slate-500 font-mono">
                          ({lot.pin.id})
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap text-slate-700">
                      {lot.phase || '—'}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap font-medium" style={{ color: vis.textColor }}>
                      {lot.unit?.statusRaw || statusLabel(lot.status)}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap text-slate-700">
                      {lot.financing || '—'}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap font-mono tabular-nums text-slate-800">
                      {lot.deliveryDateDisplay}
                    </td>
                    <td className="py-2.5 pl-3 pr-5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onLocateOnMap(lot.pin.id)}
                        aria-label={`Ver unidade ${lot.pin.id} no mapa`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                      >
                        <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                        Ver
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
