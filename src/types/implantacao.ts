import type { LotPin, LotStatusKey } from '../data/lots';

export type ColorByMode = 'disponibilidade' | 'fase' | 'financiamento';
export type AppView = 'mapa' | 'tabela' | 'planilha';

export interface SheetTab {
  sheetId: number;
  title: string;
  rowCount: number;
  columnCount: number;
}

export interface SheetMetadata {
  spreadsheetId: string;
  title: string;
  tabs: SheetTab[];
}

export interface ColumnMapping {
  unitId: number;
  status: number;
  financing: number;
  deliveryDate: number;
  phase: number;
  block: number;
}

export interface UnitRecord {
  rowNumber: number;
  unitId: string;
  normalizedId: string;
  block: string;
  statusRaw: string;
  status: LotStatusKey;
  financing: string;
  deliveryDateRaw: string;
  deliveryDateIso: string | null;
  deliveryDateDisplay: string;
  deliveryYear: string | null;
  phase: string;
  extras: Record<string, string>;
}

export interface MergedLot {
  pin: LotPin;
  boundSheetId: string;
  unit: UnitRecord | null;
  status: LotStatusKey;
  phase: string;
  financing: string;
  deliveryDateDisplay: string;
  deliveryDateIso: string | null;
  deliveryYear: string | null;
}

export interface FilterState {
  search: string;
  statuses: LotStatusKey[];
  phases: string[];
  financings: string[];
  deliveryYears: string[];
  onlyMatched: boolean;
}

export interface PhaseCount {
  phase: string;
  total: number;
  disponivel: number;
  reservada: number;
  vendida: number;
  bloqueada: number;
}

export interface FinancingCount {
  model: string;
  total: number;
  disponivel: number;
}

export interface ImplantacaoStats {
  totalPins: number;
  matched: number;
  unmatched: number;
  disponivel: number;
  reservada: number;
  vendida: number;
  bloqueada: number;
  semVinculo: number;
  byPhase: PhaseCount[];
  byFinancing: FinancingCount[];
  deliveryYears: string[];
}

export type ConnectionMode = 'public' | 'oauth';

export interface SavedSheetConfig {
  spreadsheetInput: string;
  spreadsheetId: string;
  spreadsheetTitle: string;
  tabTitle: string;
  headerRowIndex: number;
  mapping: ColumnMapping | null;
  autoRefreshSec: 0 | 60 | 300;
  connectionMode?: ConnectionMode;
}

export interface PinOverride {
  xPct?: number;
  yPct?: number;
  sheetId?: string;
}

export type PinOverridesMap = Record<string, PinOverride>;
