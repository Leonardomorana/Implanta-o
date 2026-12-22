import { useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  FileSpreadsheet,
  Loader2,
  LogOut,
  RefreshCw,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  ColumnMapping,
  ConnectionMode,
  SheetMetadata,
  UnitRecord,
} from '../types/implantacao';
import { CSV_TEMPLATE_HEADERS } from '../utils/sheetsParser';

interface SheetConnectorPanelProps {
  spreadsheetInput: string;
  onSpreadsheetInputChange: (val: string) => void;
  connectionMode: ConnectionMode | null;
  isUsingBaseFile?: boolean;
  metadata: SheetMetadata | null;
  selectedTab: string;
  onSelectTab: (tabTitle: string) => void;
  onApplyManualTabName: (tabTitle: string) => void;
  headerRowIndex: number;
  onHeaderRowIndexChange: (rowIdx: number) => void;
  rawRows: string[][];
  mapping: ColumnMapping;
  onMappingChange: (next: ColumnMapping) => void;
  autoRefreshSec: 0 | 60 | 300;
  onAutoRefreshChange: (sec: 0 | 60 | 300) => void;
  isLoading: boolean;
  error: string | null;
  needsPrivateAuth: boolean;
  lastSyncedAt: Date | null;
  matchedCount: number;
  totalPins: number;
  unmatchedUnits: UnitRecord[];
  user: User | null;
  isLoggingIn: boolean;
  onSignIn: () => void;
  onLogout: () => void;
  onConnectSpreadsheet: () => void;
  onSyncNow: () => void;
  onGoToMap: () => void;
}

const MAPPING_FIELDS: Array<{
  key: keyof ColumnMapping;
  label: string;
  required?: boolean;
  helper: string;
}> = [
  {
    key: 'unitId',
    label: 'Unidade / Lote',
    required: true,
    helper: 'Ex.: 1, 2, 105, 194',
  },
  {
    key: 'status',
    label: 'Situação / Disponibilidade',
    helper: 'Ex.: Vendida (vermelho), Disponível (verde), Bloqueada (cinza)',
  },
  {
    key: 'financing',
    label: 'Modelo de financiamento',
    helper: 'Ex.: SBPE, MCMV, Direto Construtora, À vista',
  },
  {
    key: 'deliveryDate',
    label: 'Data prevista no contrato de entrega',
    helper: 'Ex.: 30/11/2027, Dez/2027, 2028-06-30',
  },
  {
    key: 'phase',
    label: 'Fase',
    helper: 'Ex.: Fase 1, Fase 2, Fase 3',
  },
  {
    key: 'block',
    label: 'Quadra / Bloco (opcional)',
    helper: 'Combina com o número da unidade se estiver separado',
  },
];

export function SheetConnectorPanel({
  spreadsheetInput,
  onSpreadsheetInputChange,
  connectionMode,
  isUsingBaseFile,
  metadata,
  selectedTab,
  onSelectTab,
  onApplyManualTabName,
  headerRowIndex,
  onHeaderRowIndexChange,
  rawRows,
  mapping,
  onMappingChange,
  autoRefreshSec,
  onAutoRefreshChange,
  isLoading,
  error,
  needsPrivateAuth,
  lastSyncedAt,
  matchedCount,
  totalPins,
  unmatchedUnits,
  user,
  isLoggingIn,
  onSignIn,
  onLogout,
  onConnectSpreadsheet,
  onSyncNow,
  onGoToMap,
}: SheetConnectorPanelProps) {
  const [copiedTemplate, setCopiedTemplate] = useState(false);
  const [manualTabDraft, setManualTabDraft] = useState(selectedTab);

  const headers = rawRows[headerRowIndex] ?? [];
  const previewRows = rawRows.slice(headerRowIndex + 1, headerRowIndex + 6);
  const hasConnectedData = rawRows.length > 0;
  const hasTabList = Boolean(metadata && metadata.tabs.length > 0);

  const handleCopyHeaders = async () => {
    try {
      await navigator.clipboard.writeText(CSV_TEMPLATE_HEADERS.join('\t'));
      setCopiedTemplate(true);
      setTimeout(() => setCopiedTemplate(false), 2000);
    } catch {
      setCopiedTemplate(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Direct Link Connection Card (Always connected, no login required) */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
          <div>
            <h1 className="font-display text-xl font-bold text-slate-900 tracking-tight">
              Planilha Google conectada
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Cole o link da planilha compartilhada como{' '}
              <strong className="font-medium text-slate-800">
                Qualquer pessoa com o link (Leitor)
              </strong>{' '}
              ou publicada na web (CSV). Ela fica salva neste navegador e carrega
              automaticamente sempre que você abrir o mapa — sem exigir login.
            </p>
          </div>
          {(hasConnectedData || metadata) && (
            <button
              type="button"
              onClick={onSyncNow}
              disabled={isLoading}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              Atualizar agora
            </button>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onConnectSpreadsheet();
          }}
          className="flex flex-col sm:flex-row gap-3"
        >
          <div className="flex-1 min-w-0">
            <label htmlFor="sheet-url-input" className="sr-only">
              Link ou ID da planilha Google
            </label>
            <input
              id="sheet-url-input"
              type="text"
              value={spreadsheetInput}
              onChange={(e) => onSpreadsheetInputChange(e.target.value)}
              placeholder="https://docs.google.com/spreadsheets/d/..."
              className="w-full rounded-md border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>
          <button
            type="submit"
            disabled={isLoading || !spreadsheetInput.trim()}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
            )}
            {hasConnectedData ? 'Recarregar planilha' : 'Conectar planilha'}
          </button>
        </form>

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-2">
              <p>{error}</p>
              {needsPrivateAuth && !user && (
                <button
                  type="button"
                  onClick={onSignIn}
                  disabled={isLoggingIn}
                  className="gsi-material-button"
                >
                  <span className="gsi-material-button-content-wrapper">
                    <span className="gsi-material-button-icon" aria-hidden="true">
                      <svg viewBox="0 0 48 48" className="w-5 h-5 block">
                        <path
                          fill="#EA4335"
                          d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                        />
                        <path
                          fill="#4285F4"
                          d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                        />
                        <path
                          fill="#34A853"
                          d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                        />
                      </svg>
                    </span>
                    <span>{isLoggingIn ? 'Conectando...' : 'Entrar com o Google'}</span>
                  </span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Recommended column template */}
        {!hasConnectedData && (
          <div className="mt-6 pt-5 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xs font-semibold text-slate-700 mb-1">
                Estrutura sugerida de colunas
              </h2>
              <p className="text-xs text-slate-500">
                {CSV_TEMPLATE_HEADERS.join(' · ')}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyHeaders}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {copiedTemplate ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                  Copiado
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  Copiar cabeçalhos
                </>
              )}
            </button>
          </div>
        )}
      </section>

      {/* Connected Sheet Controls & Column Mapping */}
      {hasConnectedData && (
        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-100">
            <div>
              <div className="text-xs text-slate-500">
                {connectionMode === 'oauth'
                  ? 'Conectada via conta Google'
                  : isUsingBaseFile
                  ? 'Base local carregada (aba Página3)'
                  : 'Conectada via link direto (sem login)'}
              </div>
              <h2 className="font-display text-lg font-semibold text-slate-900 mt-0.5">
                {metadata?.title ||
                  (isUsingBaseFile ? 'Base Implantação Casa Tua' : 'Planilha Google')}
              </h2>
              <div className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-2 font-mono tabular-nums">
                <span>
                  {matchedCount} de {totalPins} unidades do mapa vinculadas
                </span>
                {lastSyncedAt && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>
                      Atualizado às{' '}
                      {lastSyncedAt.toLocaleTimeString('pt-BR', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={onGoToMap}
              className="px-4 py-2 rounded-md bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              Visualizar mapa
            </button>
          </div>

          {/* Tab, Header Row, Auto-refresh */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {hasTabList && metadata ? (
              <div>
                <label
                  htmlFor="sheet-tab-select"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Aba da planilha
                </label>
                <select
                  id="sheet-tab-select"
                  value={selectedTab}
                  onChange={(e) => onSelectTab(e.target.value)}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                >
                  {metadata.tabs.map((tab) => (
                    <option key={tab.sheetId} value={tab.title}>
                      {tab.title}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label
                  htmlFor="sheet-tab-input"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Nome da aba (opcional)
                </label>
                <div className="flex gap-2">
                  <input
                    id="sheet-tab-input"
                    type="text"
                    value={manualTabDraft}
                    onChange={(e) => setManualTabDraft(e.target.value)}
                    placeholder="Página3"
                    className="flex-1 min-w-0 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                  <button
                    type="button"
                    onClick={() => onApplyManualTabName(manualTabDraft.trim())}
                    className="px-3 py-2 rounded-md border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Ler
                  </button>
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="header-row-select"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Linha de cabeçalho
              </label>
              <select
                id="header-row-select"
                value={headerRowIndex}
                onChange={(e) => onHeaderRowIndexChange(Number(e.target.value))}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
              >
                {[0, 1, 2, 3, 4].map((idx) => (
                  <option key={idx} value={idx}>
                    Linha {idx + 1}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="auto-refresh-select"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Atualização automática
              </label>
              <select
                id="auto-refresh-select"
                value={autoRefreshSec}
                onChange={(e) =>
                  onAutoRefreshChange(Number(e.target.value) as 0 | 60 | 300)
                }
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
              >
                <option value={0}>Ao abrir o app</option>
                <option value={60}>A cada 1 minuto</option>
                <option value={300}>A cada 5 minutos</option>
              </select>
            </div>
          </div>

          {/* Column Mapping */}
          <div className="pt-5 border-t border-slate-100">
            <h3 className="font-display text-sm font-semibold text-slate-900 mb-1">
              Mapeamento de colunas
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Detectamos automaticamente as colunas pelo título. Ajuste manualmente se sua
              planilha usar outros nomes.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {MAPPING_FIELDS.map((field) => (
                <div key={field.key}>
                  <label
                    htmlFor={`map-${field.key}`}
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    {field.label}
                    {field.required && <span className="text-red-600 ml-0.5">*</span>}
                  </label>
                  <select
                    id={`map-${field.key}`}
                    value={mapping[field.key]}
                    onChange={(e) =>
                      onMappingChange({
                        ...mapping,
                        [field.key]: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                  >
                    <option value={-1}>Não mapeada</option>
                    {headers.map((header, idx) => (
                      <option key={`${idx}-${header}`} value={idx}>
                        Coluna {String.fromCharCode(65 + (idx % 26))}
                        {header ? ` — ${header}` : ''}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-slate-400 mt-1">{field.helper}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Raw Preview */}
          {previewRows.length > 0 && (
            <div className="pt-5 border-t border-slate-100">
              <h3 className="font-display text-sm font-semibold text-slate-900 mb-3">
                Prévia dos dados lidos (primeiras 5 linhas)
              </h3>
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      {headers.slice(0, 8).map((h, i) => (
                        <th key={i} className="py-2 px-3 font-semibold whitespace-nowrap">
                          {h || `Col ${i + 1}`}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {previewRows.map((row, rIdx) => (
                      <tr key={rIdx}>
                        {headers.slice(0, 8).map((_, cIdx) => (
                          <td
                            key={cIdx}
                            className="py-2 px-3 text-slate-700 whitespace-nowrap font-mono"
                          >
                            {row[cIdx] || '—'}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Unmatched spreadsheet units */}
          {unmatchedUnits.length > 0 && (
            <div className="pt-5 border-t border-slate-100">
              <h3 className="font-display text-sm font-semibold text-slate-900 mb-1">
                Registros da planilha sem vínculo no mapa ({unmatchedUnits.length})
              </h3>
              <p className="text-xs text-slate-500 mb-3">
                Esses códigos existem na planilha, mas não corresponderam a nenhuma unidade
                padrão (1 a 210). Ative &ldquo;Calibrar pinos&rdquo; no mapa para vincular
                qualquer pino ao número exato da planilha.
              </p>
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs font-mono text-slate-700 max-h-28 overflow-y-auto">
                {unmatchedUnits.slice(0, 60).map((u) => (
                  <span key={`${u.rowNumber}-${u.unitId}`}>{u.unitId}</span>
                ))}
                {unmatchedUnits.length > 60 && (
                  <span className="text-slate-400">
                    +{unmatchedUnits.length - 60} outros
                  </span>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Optional Private Sheet Google Sign-In */}
      <section className="rounded-xl border border-slate-200 bg-white px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="font-display text-sm font-semibold text-slate-900">
            Conta Google (opcional, apenas para planilhas privadas)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {user
              ? `Conectado como ${user.email}`
              : 'Se sua planilha for restrita ao seu usuário ou empresa, entre aqui para ler com sua conta Google.'}
          </p>
        </div>

        {user ? (
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            Desconectar conta
          </button>
        ) : (
          <button
            type="button"
            onClick={onSignIn}
            disabled={isLoggingIn}
            className="gsi-material-button"
          >
            <span className="gsi-material-button-content-wrapper">
              <span className="gsi-material-button-icon" aria-hidden="true">
                <svg viewBox="0 0 48 48" className="w-5 h-5 block">
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                  />
                </svg>
              </span>
              <span>{isLoggingIn ? 'Conectando...' : 'Entrar com o Google'}</span>
            </span>
          </button>
        )}
      </section>
    </div>
  );
}
