import type { LotPin, LotStatusKey } from '../data/lots';
import type {
  ColumnMapping,
  FilterState,
  ImplantacaoStats,
  MergedLot,
  PinOverridesMap,
  UnitRecord,
} from '../types/implantacao';

export const CSV_TEMPLATE_HEADERS = [
  'Unidade',
  'Quadra',
  'Disponibilidade',
  'Modelo de Financiamento',
  'Data Prevista de Entrega (Contrato)',
  'Fase',
  'Área Privativa (m²)',
  'Valor (R$)',
  'Observações',
];

export const EMPTY_FILTERS: FilterState = {
  search: '',
  statuses: [],
  phases: [],
  financings: [],
  deliveryYears: [],
  onlyMatched: false,
};

export function isPublishedSheetUrl(input: string): boolean {
  return /\/spreadsheets\/d\/e\/[a-zA-Z0-9-_]+/.test(input.trim());
}

export function extractSpreadsheetId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  // Published-to-web URLs: /spreadsheets/d/e/2PACX-...
  const pubMatch = trimmed.match(/\/spreadsheets\/d\/(e\/[a-zA-Z0-9-_]{15,})/);
  if (pubMatch?.[1]) return pubMatch[1];

  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]{15,})/);
  if (urlMatch?.[1]) return urlMatch[1];

  const rawIdMatch = trimmed.match(/^([a-zA-Z0-9-_]{20,})$/);
  if (rawIdMatch?.[1]) return rawIdMatch[1];

  return null;
}

export function extractGidFromUrl(input: string): number | null {
  const match = input.match(/[#?&]gid=(\d+)/);
  if (!match?.[1]) return null;
  const parsed = Number.parseInt(match[1], 10);
  return Number.isFinite(parsed) ? parsed : null;
}

export function buildPublicSheetCsvUrls(
  input: string,
  tabName?: string
): string[] {
  const trimmed = input.trim();
  if (!trimmed) return [];

  // Already a published-to-web CSV URL or /d/e/ URL
  if (isPublishedSheetUrl(trimmed)) {
    const gid = extractGidFromUrl(trimmed);
    const baseMatch = trimmed.match(/(https?:\/\/[^?#]*\/spreadsheets\/d\/e\/[a-zA-Z0-9-_]+)/);
    if (baseMatch?.[1]) {
      const params = new URLSearchParams();
      params.set('output', 'csv');
      if (gid !== null) params.set('gid', String(gid));
      return [`${baseMatch[1]}/pub?${params.toString()}`];
    }
    return [trimmed];
  }

  const spreadsheetId = extractSpreadsheetId(trimmed);
  if (!spreadsheetId) return [];

  const gid = extractGidFromUrl(trimmed);
  const urls: string[] = [];

  if (tabName?.trim()) {
    urls.push(
      `https://docs.google.com/spreadsheets/d/${encodeURIComponent(
        spreadsheetId
      )}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(tabName.trim())}`
    );
  }

  if (gid !== null) {
    urls.push(
      `https://docs.google.com/spreadsheets/d/${encodeURIComponent(
        spreadsheetId
      )}/gviz/tq?tqx=out:csv&gid=${gid}`
    );
    urls.push(
      `https://docs.google.com/spreadsheets/d/${encodeURIComponent(
        spreadsheetId
      )}/export?format=csv&gid=${gid}`
    );
  } else {
    urls.push(
      `https://docs.google.com/spreadsheets/d/${encodeURIComponent(
        spreadsheetId
      )}/gviz/tq?tqx=out:csv`
    );
    urls.push(
      `https://docs.google.com/spreadsheets/d/${encodeURIComponent(
        spreadsheetId
      )}/export?format=csv`
    );
  }

  return urls;
}

export function parseCsvText(csvText: string): string[][] {
  // Strip UTF-8 BOM if present
  const text = csvText.replace(/^\uFEFF/, '');
  if (!text.trim()) return [];

  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"') {
        if (next === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      if (next === '\n') i += 1;
      row.push(field);
      field = '';
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
    } else if (ch === '\n') {
      row.push(field);
      field = '';
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
    } else {
      field += ch;
    }
  }

  row.push(field);
  if (row.some((c) => c.trim() !== '')) {
    rows.push(row);
  }

  return rows;
}

export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeUnitId(value: string): string {
  const cleaned = value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/^(UNIDADE|UNID|LOTE|CASA|APTO|APARTAMENTO|UND)\s*[:#.-]?\s*/i, '')
    .replace(/[·•_/\s]+/g, '-')
    .replace(/[^A-Z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

  // Strip leading zeros inside numeric segments (e.g. Q01-02 -> Q1-2, 005 -> 5)
  return cleaned
    .split('-')
    .map((part) => {
      if (/^\d+$/.test(part)) {
        return String(Number.parseInt(part, 10));
      }
      const alphaNum = part.match(/^([A-Z]+)0*(\d+)$/);
      if (alphaNum) {
        return `${alphaNum[1]}${Number.parseInt(alphaNum[2], 10)}`;
      }
      return part;
    })
    .join('-');
}

function findBestHeader(
  headers: string[],
  patterns: RegExp[],
  used: Set<number>
): number {
  for (const pattern of patterns) {
    for (let i = 0; i < headers.length; i += 1) {
      if (used.has(i)) continue;
      const norm = normalizeText(headers[i] ?? '');
      if (norm && pattern.test(norm)) {
        used.add(i);
        return i;
      }
    }
  }
  return -1;
}

export function detectColumnMapping(headers: string[]): ColumnMapping {
  const used = new Set<number>();

  const unitId = findBestHeader(
    headers,
    [
      /\b(numero da unidade|n da unidade|unidade|unid|lote|casa|imovel|codigo|identificacao|unit|lot|id)\b/,
      /\b(numero|num|nro|nr)\b/,
      /^(n|no)$/,
    ],
    used
  );

  const status = findBestHeader(
    headers,
    [
      /\b(situacao|disponibilidade|status)\b/,
      /\b(condicao|comercial|availability|venda)\b/,
    ],
    used
  );

  const financing = findBestHeader(
    headers,
    [
      /\b(modelo de financiamento|financiamento|modalidade|pagamento|credito|linha|banco|financing|mcmv|sbpe|direto)\b/,
    ],
    used
  );

  const deliveryDate = findBestHeader(
    headers,
    [
      /\b(data prevista|previsao de entrega|data de entrega|entrega contrato|entrega prevista|contrato|entrega|prazo|delivery|habite se)\b/,
    ],
    used
  );

  const phase = findBestHeader(
    headers,
    [/\b(fase|etapa|modulo|lancamento|torre|phase|stage)\b/],
    used
  );

  const block = findBestHeader(
    headers,
    [/\b(quadra|bloco|rua|alameda|setor|ala|block)\b/],
    used
  );

  return { unitId, status, financing, deliveryDate, phase, block };
}

export function normalizeStatus(raw: string): LotStatusKey {
  const norm = normalizeText(raw);
  if (!norm) return 'sem_vinculo';

  if (
    /\b(bloquead|bloq\b|indisponiv|nao disponiv|n disponiv|sem disponib|permuta|retid|suspens|modelo|decorad|stand|nao comercial|blocked|hold)/.test(
      norm
    )
  ) {
    return 'bloqueada';
  }

  if (
    /\b(vendid|vend\b|assinad|fechad|escriturad|sold|concluid|comercializad|quitad|entregue)/.test(
      norm
    )
  ) {
    return 'vendida';
  }

  if (
    /\b(disponiv|disp\b|livre|abert|a venda|venda aberta|available|estoque)/.test(norm)
  ) {
    return 'disponivel';
  }

  if (
    /\b(reservad|proposta|analise|negociac|segurad|pre venda|pre reserva|aguardando|reserved|pending)/.test(
      norm
    )
  ) {
    return 'reservada';
  }

  return 'sem_vinculo';
}

const PT_MONTHS: Record<string, number> = {
  jan: 1,
  janeiro: 1,
  fev: 2,
  fevereiro: 2,
  mar: 3,
  marco: 3,
  abr: 4,
  abril: 4,
  mai: 5,
  maio: 5,
  jun: 6,
  junho: 6,
  jul: 7,
  julho: 7,
  ago: 8,
  agosto: 8,
  set: 9,
  setembro: 9,
  out: 10,
  outubro: 10,
  nov: 11,
  novembro: 11,
  dez: 12,
  dezembro: 12,
};

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function isValidYMD(year: number, month: number, day: number): boolean {
  if (year < 1990 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

export function parseDeliveryDate(raw: string): {
  iso: string | null;
  display: string;
  year: string | null;
} {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { iso: null, display: '—', year: null };
  }

  // ISO: YYYY-MM-DD
  const isoMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    const y = Number.parseInt(isoMatch[1], 10);
    const m = Number.parseInt(isoMatch[2], 10);
    const d = Number.parseInt(isoMatch[3], 10);
    if (isValidYMD(y, m, d)) {
      return {
        iso: `${y}-${pad2(m)}-${pad2(d)}`,
        display: `${pad2(d)}/${pad2(m)}/${y}`,
        year: String(y),
      };
    }
  }

  // Brazilian date: DD/MM/YYYY, DD/MM/YY, DD-MM-YYYY, or DD.MM.YYYY
  const brMatch = trimmed.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2}|\d{4})$/);
  if (brMatch) {
    const d = Number.parseInt(brMatch[1], 10);
    const m = Number.parseInt(brMatch[2], 10);
    const yRaw = Number.parseInt(brMatch[3], 10);
    const y = yRaw < 100 ? 2000 + yRaw : yRaw;
    if (isValidYMD(y, m, d)) {
      return {
        iso: `${y}-${pad2(m)}-${pad2(d)}`,
        display: `${pad2(d)}/${pad2(m)}/${y}`,
        year: String(y),
      };
    }
  }

  // Month/Year: MM/YYYY
  const myMatch = trimmed.match(/^(\d{1,2})[/-](\d{4})$/);
  if (myMatch) {
    const m = Number.parseInt(myMatch[1], 10);
    const y = Number.parseInt(myMatch[2], 10);
    if (m >= 1 && m <= 12 && y >= 1990 && y <= 2100) {
      return {
        iso: `${y}-${pad2(m)}-01`,
        display: `${pad2(m)}/${y}`,
        year: String(y),
      };
    }
  }

  // Portuguese month name: "Dez/2027", "Dez/27", "Outubro 2027", "março de 2028"
  const norm = normalizeText(trimmed);
  const ptMonthMatch = norm.match(/^([a-z]+)\s*(?:de\s*)?(\d{2}|\d{4})$/);
  if (ptMonthMatch) {
    const m = PT_MONTHS[ptMonthMatch[1]];
    const yRaw = Number.parseInt(ptMonthMatch[2], 10);
    const y = yRaw < 100 ? 2000 + yRaw : yRaw;
    if (m && y >= 1990 && y <= 2100) {
      return {
        iso: `${y}-${pad2(m)}-01`,
        display: `${pad2(m)}/${y}`,
        year: String(y),
      };
    }
  }

  // Excel/Sheets serial date (e.g. 46388)
  if (/^\d{5}$/.test(trimmed)) {
    const serial = Number.parseInt(trimmed, 10);
    if (serial > 30000 && serial < 70000) {
      const utcMs = (serial - 25569) * 86400 * 1000;
      const dt = new Date(utcMs);
      const y = dt.getUTCFullYear();
      const m = dt.getUTCMonth() + 1;
      const d = dt.getUTCDate();
      return {
        iso: `${y}-${pad2(m)}-${pad2(d)}`,
        display: `${pad2(d)}/${pad2(m)}/${y}`,
        year: String(y),
      };
    }
  }

  // Fallback: extract a 4-digit year if present
  const yearOnly = trimmed.match(/\b(20\d{2})\b/);
  return {
    iso: null,
    display: trimmed,
    year: yearOnly ? yearOnly[1] : null,
  };
}

export function formatRelativeDelivery(
  iso: string | null,
  now: Date = new Date()
): { label: string; tone: 'past' | 'soon' | 'future' | 'unknown' } {
  if (!iso) return { label: 'Sem data definida', tone: 'unknown' };
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return { label: 'Sem data definida', tone: 'unknown' };

  const targetMs = Date.UTC(
    Number.parseInt(match[1], 10),
    Number.parseInt(match[2], 10) - 1,
    Number.parseInt(match[3], 10)
  );
  const nowMs = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const diffDays = Math.round((targetMs - nowMs) / 86400000);

  if (diffDays < 0) {
    return { label: 'Prazo vencido / entregue', tone: 'past' };
  }
  if (diffDays === 0) {
    return { label: 'Previsão hoje', tone: 'soon' };
  }
  if (diffDays <= 90) {
    return { label: `Em ${diffDays} dia${diffDays === 1 ? '' : 's'}`, tone: 'soon' };
  }
  const months = Math.round(diffDays / 30.44);
  if (months < 24) {
    return { label: `Em ${months} ${months === 1 ? 'mês' : 'meses'}`, tone: 'future' };
  }
  const years = (diffDays / 365.25).toFixed(1).replace('.', ',');
  return { label: `Em ${years} anos`, tone: 'future' };
}

export function parseSheetRows(
  rows: string[][],
  mapping: ColumnMapping,
  headerRowIndex = 0
): UnitRecord[] {
  if (!rows.length || headerRowIndex >= rows.length || mapping.unitId < 0) {
    return [];
  }

  const headers = rows[headerRowIndex] ?? [];
  const mappedIndices = new Set(
    [
      mapping.unitId,
      mapping.status,
      mapping.financing,
      mapping.deliveryDate,
      mapping.phase,
      mapping.block,
    ].filter((idx) => idx >= 0)
  );

  const records: UnitRecord[] = [];
  for (let r = headerRowIndex + 1; r < rows.length; r += 1) {
    const row = rows[r];
    if (!row || row.every((cell) => !String(cell ?? '').trim())) continue;

    const unitId = String(row[mapping.unitId] ?? '').trim();
    if (!unitId) continue;

    const block = mapping.block >= 0 ? String(row[mapping.block] ?? '').trim() : '';
    const statusRaw =
      mapping.status >= 0 ? String(row[mapping.status] ?? '').trim() : '';
    const financing =
      mapping.financing >= 0 ? String(row[mapping.financing] ?? '').trim() : '';
    const deliveryDateRaw =
      mapping.deliveryDate >= 0 ? String(row[mapping.deliveryDate] ?? '').trim() : '';
    const phase = mapping.phase >= 0 ? String(row[mapping.phase] ?? '').trim() : '';
    const parsedDate = parseDeliveryDate(deliveryDateRaw);

    const extras: Record<string, string> = {};
    for (let c = 0; c < headers.length; c += 1) {
      if (mappedIndices.has(c)) continue;
      const header = String(headers[c] ?? '').trim();
      const normHeader = normalizeText(header);
      if (normHeader === 'x' || normHeader === 'y') continue;
      const val = String(row[c] ?? '').trim();
      if (header && val) {
        extras[header] = val;
      }
    }

    records.push({
      rowNumber: r + 1,
      unitId,
      normalizedId: normalizeUnitId(unitId),
      block,
      statusRaw,
      status: normalizeStatus(statusRaw),
      financing,
      deliveryDateRaw,
      deliveryDateIso: parsedDate.iso,
      deliveryDateDisplay: parsedDate.display,
      deliveryYear: parsedDate.year,
      phase,
      extras,
    });
  }

  return records;
}

export function mergeLotsWithUnits(
  pins: LotPin[],
  units: UnitRecord[],
  overrides: PinOverridesMap = {}
): { merged: MergedLot[]; unmatchedUnits: UnitRecord[]; matchedCount: number } {
  const byNormId = new Map<string, UnitRecord>();
  const byCombinedId = new Map<string, UnitRecord>();
  for (const unit of units) {
    if (unit.normalizedId && !byNormId.has(unit.normalizedId)) {
      byNormId.set(unit.normalizedId, unit);
    }
    if (unit.block && unit.unitId) {
      const combined = normalizeUnitId(`${unit.block}-${unit.unitId}`);
      if (combined && !byCombinedId.has(combined)) {
        byCombinedId.set(combined, unit);
      }
    }
  }

  const usedUnitIds = new Set<string>();
  let matchedCount = 0;

  const merged: MergedLot[] = pins.map((pin) => {
    const ov = overrides[pin.id];
    const effectivePin: LotPin = {
      ...pin,
      xPct: typeof ov?.xPct === 'number' ? ov.xPct : pin.xPct,
      yPct: typeof ov?.yPct === 'number' ? ov.yPct : pin.yPct,
    };
    const boundSheetId = ov?.sheetId?.trim() || pin.id;
    const normBound = normalizeUnitId(boundSheetId);
    const normCode = normalizeUnitId(pin.code);
    const normId = normalizeUnitId(pin.id);

    const matched =
      byNormId.get(normBound) ??
      byCombinedId.get(normBound) ??
      byNormId.get(normId) ??
      byCombinedId.get(normId) ??
      byNormId.get(normCode) ??
      null;

    if (matched) {
      matchedCount += 1;
      usedUnitIds.add(`${matched.rowNumber}:${matched.unitId}`);
    }

    return {
      pin: effectivePin,
      boundSheetId,
      unit: matched,
      status: matched ? matched.status : 'sem_vinculo',
      phase: matched?.phase || pin.defaultPhase,
      financing: matched?.financing || '',
      deliveryDateDisplay: matched?.deliveryDateDisplay || '—',
      deliveryDateIso: matched?.deliveryDateIso || null,
      deliveryYear: matched?.deliveryYear || null,
    };
  });

  const unmatchedUnits = units.filter(
    (u) => !usedUnitIds.has(`${u.rowNumber}:${u.unitId}`)
  );

  return { merged, unmatchedUnits, matchedCount };
}

export function filterLots(lots: MergedLot[], filters: FilterState): MergedLot[] {
  const query = normalizeText(filters.search);
  return lots.filter((lot) => {
    if (filters.onlyMatched && !lot.unit) return false;
    if (filters.statuses.length > 0 && !filters.statuses.includes(lot.status)) {
      return false;
    }
    if (filters.phases.length > 0 && !filters.phases.includes(lot.phase)) {
      return false;
    }
    if (filters.financings.length > 0) {
      const fVal = lot.financing.trim();
      if (!fVal || !filters.financings.includes(fVal)) return false;
    }
    if (filters.deliveryYears.length > 0) {
      const yVal = lot.deliveryYear || 'Sem data';
      if (!filters.deliveryYears.includes(yVal)) return false;
    }
    if (query) {
      const haystack = normalizeText(
        [
          lot.pin.id,
          lot.pin.code,
          lot.pin.block,
          lot.boundSheetId,
          lot.unit?.unitId ?? '',
          lot.phase,
          lot.financing,
          lot.unit?.statusRaw ?? '',
          lot.deliveryDateDisplay,
          ...Object.values(lot.unit?.extras ?? {}),
        ].join(' ')
      );
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}

export function computeStats(lots: MergedLot[]): ImplantacaoStats {
  const phaseMap = new Map<
    string,
    {
      phase: string;
      total: number;
      disponivel: number;
      reservada: number;
      vendida: number;
      bloqueada: number;
    }
  >();
  const financingMap = new Map<string, { model: string; total: number; disponivel: number }>();
  const years = new Set<string>();

  let matched = 0;
  let disponivel = 0;
  let reservada = 0;
  let vendida = 0;
  let bloqueada = 0;
  let semVinculo = 0;

  for (const lot of lots) {
    if (lot.unit) matched += 1;
    if (lot.status === 'disponivel') disponivel += 1;
    else if (lot.status === 'reservada') reservada += 1;
    else if (lot.status === 'vendida') vendida += 1;
    else if (lot.status === 'bloqueada') bloqueada += 1;
    else semVinculo += 1;

    const pKey = lot.phase || 'Sem fase';
    const pEntry = phaseMap.get(pKey) ?? {
      phase: pKey,
      total: 0,
      disponivel: 0,
      reservada: 0,
      vendida: 0,
      bloqueada: 0,
    };
    pEntry.total += 1;
    if (
      lot.status === 'disponivel' ||
      lot.status === 'reservada' ||
      lot.status === 'vendida' ||
      lot.status === 'bloqueada'
    ) {
      pEntry[lot.status] += 1;
    }
    phaseMap.set(pKey, pEntry);

    if (lot.unit) {
      const fKey = lot.financing.trim();
      if (fKey) {
        const fEntry = financingMap.get(fKey) ?? { model: fKey, total: 0, disponivel: 0 };
        fEntry.total += 1;
        if (lot.status === 'disponivel') fEntry.disponivel += 1;
        financingMap.set(fKey, fEntry);
      }

      years.add(lot.deliveryYear || 'Sem data');
    }
  }

  return {
    totalPins: lots.length,
    matched,
    unmatched: lots.length - matched,
    disponivel,
    reservada,
    vendida,
    bloqueada,
    semVinculo,
    byPhase: Array.from(phaseMap.values()).sort((a, b) =>
      a.phase.localeCompare(b.phase, 'pt-BR', { numeric: true })
    ),
    byFinancing: Array.from(financingMap.values()).sort((a, b) => b.total - a.total),
    deliveryYears: Array.from(years).sort((a, b) => {
      if (a === 'Sem data') return 1;
      if (b === 'Sem data') return -1;
      return a.localeCompare(b, 'pt-BR');
    }),
  };
}

function escapeCsvCell(value: string): string {
  const needsQuotes = /[;"\n\r,]/.test(value);
  const safe = value.replace(/"/g, '""');
  return needsQuotes ? `"${safe}"` : safe;
}

export function statusLabel(status: LotStatusKey): string {
  switch (status) {
    case 'disponivel':
      return 'Disponível';
    case 'reservada':
      return 'Reservada';
    case 'vendida':
      return 'Vendida';
    case 'bloqueada':
      return 'Bloqueada';
    default:
      return 'Sem vínculo';
  }
}

export function getUnitDisplayId(lot: MergedLot): string {
  const sheetUnit = lot.unit?.unitId?.trim();
  return sheetUnit || lot.pin.id;
}

export function getShortUnitNumber(lot: MergedLot): string {
  const sheetUnit = lot.unit?.unitId?.trim();
  if (sheetUnit) {
    if (/^\d{1,3}$/.test(sheetUnit)) {
      return sheetUnit.padStart(2, '0');
    }
    const trailingNum = sheetUnit.match(/(\d{1,3})\s*$/);
    if (trailingNum?.[1]) {
      return trailingNum[1].padStart(2, '0');
    }
    if (sheetUnit.length <= 3) {
      return sheetUnit.toUpperCase();
    }
  }
  return String(lot.pin.number).padStart(2, '0');
}

export function buildCsvExport(lots: MergedLot[]): string {
  const header = [
    'Unidade (Mapa)',
    'ID Planilha',
    'Quadra',
    'Fase',
    'Situação',
    'Modelo de Financiamento',
    'Data Prevista de Entrega (Contrato)',
  ];
  const rows = lots.map((lot) => [
    lot.pin.id,
    lot.unit?.unitId ?? lot.boundSheetId,
    lot.unit?.block || lot.pin.block,
    lot.phase,
    lot.unit?.statusRaw || statusLabel(lot.status),
    lot.financing || '—',
    lot.deliveryDateDisplay,
  ]);

  return [header, ...rows]
    .map((row) => row.map((cell) => escapeCsvCell(String(cell))).join(';'))
    .join('\r\n');
}
