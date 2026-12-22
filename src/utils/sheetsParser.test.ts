import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCsvExport,
  buildPublicSheetCsvUrls,
  computeStats,
  detectColumnMapping,
  extractGidFromUrl,
  extractSpreadsheetId,
  filterLots,
  getShortUnitNumber,
  getUnitDisplayId,
  isPublishedSheetUrl,
  mergeLotsWithUnits,
  normalizeStatus,
  normalizeUnitId,
  parseCsvText,
  parseDeliveryDate,
  parseSheetRows,
  EMPTY_FILTERS,
  formatRelativeDelivery,
} from './sheetsParser';
import type { LotPin } from '../data/lots';

const SAMPLE_PINS: LotPin[] = [
  { id: 'Q1-01', code: 'Q1 · 01', block: 'Q1', number: 1, xPct: 11, yPct: 27, size: 'md', defaultPhase: 'Fase 3' },
  { id: 'Q1-02', code: 'Q1 · 02', block: 'Q1', number: 2, xPct: 11, yPct: 31, size: 'md', defaultPhase: 'Fase 3' },
  { id: 'Q14-01', code: 'Q14 · 01', block: 'Q14', number: 1, xPct: 79, yPct: 25, size: 'md', defaultPhase: 'Fase 1' },
];

test('extractSpreadsheetId handles URLs and raw IDs', () => {
  assert.equal(
    extractSpreadsheetId(
      'https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit#gid=12345'
    ),
    '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms'
  );
  assert.equal(
    extractSpreadsheetId('1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms'),
    '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms'
  );
  assert.equal(extractSpreadsheetId('https://example.com/not-a-sheet'), null);
  assert.equal(extractSpreadsheetId('   '), null);
});

test('extractGidFromUrl parses gid hash and query params', () => {
  assert.equal(extractGidFromUrl('https://docs.google.com/spreadsheets/d/abc/edit#gid=42'), 42);
  assert.equal(extractGidFromUrl('https://docs.google.com/spreadsheets/d/abc/edit?gid=99'), 99);
  assert.equal(extractGidFromUrl('https://docs.google.com/spreadsheets/d/abc/edit'), null);
});

test('normalizeUnitId reconciles formatting differences', () => {
  assert.equal(normalizeUnitId('Q1-01'), 'Q1-1');
  assert.equal(normalizeUnitId('Unidade Q01 · 01'), 'Q1-1');
  assert.equal(normalizeUnitId('q1 / 1'), 'Q1-1');
  assert.equal(normalizeUnitId('Casa 005'), '5');
  assert.equal(normalizeUnitId('Lote SO-09'), 'SO-9');
});

test('detectColumnMapping identifies Portuguese headers accurately', () => {
  const headers = [
    'Unidade',
    'Quadra',
    'Disponibilidade',
    'Modelo de Financiamento',
    'Data Prevista de Entrega (Contrato)',
    'Fase',
    'Área (m²)',
  ];
  const mapping = detectColumnMapping(headers);
  assert.deepEqual(mapping, {
    unitId: 0,
    block: 1,
    status: 2,
    financing: 3,
    deliveryDate: 4,
    phase: 5,
  });
});

test('detectColumnMapping prioritizes Situação over Venda columns', () => {
  const headers = ['Unidade', 'Valor de Venda', 'Situação', 'Financiamento', 'Entrega', 'Fase'];
  const mapping = detectColumnMapping(headers);
  assert.equal(mapping.status, 2);
});

test('detectColumnMapping recognizes Nº header and short unit number helpers', () => {
  const mapping = detectColumnMapping(['Nº', 'Situação', 'Fase']);
  assert.equal(mapping.unitId, 0);

  const [lotUnlinked] = mergeLotsWithUnits([SAMPLE_PINS[0]], []).merged;
  assert.equal(getShortUnitNumber(lotUnlinked), '01');
  assert.equal(getUnitDisplayId(lotUnlinked), 'Q1-01');

  const rows = [
    ['Unidade', 'Situação'],
    ['Q1-01', 'Vendida'],
  ];
  const units = parseSheetRows(rows, detectColumnMapping(rows[0]), 0);
  const [lotLinked] = mergeLotsWithUnits([SAMPLE_PINS[0]], units).merged;
  assert.equal(getShortUnitNumber(lotLinked), '01');
  assert.equal(getUnitDisplayId(lotLinked), 'Q1-01');

  const customUnits = parseSheetRows(
    [
      ['Unidade', 'Situação'],
      ['Casa 14', 'Disponível'],
    ],
    { unitId: 0, status: 1, financing: -1, deliveryDate: -1, phase: -1, block: -1 },
    0
  );
  const [lotCustom] = mergeLotsWithUnits([SAMPLE_PINS[0]], customUnits, {
    'Q1-01': { sheetId: 'Casa 14' },
  }).merged;
  assert.equal(getShortUnitNumber(lotCustom), '14');
  assert.equal(getUnitDisplayId(lotCustom), 'Casa 14');
});

test('normalizeStatus classifies Portuguese availability labels', () => {
  assert.equal(normalizeStatus('Disponível'), 'disponivel');
  assert.equal(normalizeStatus('Disp.'), 'disponivel');
  assert.equal(normalizeStatus('LIVRE'), 'disponivel');
  assert.equal(normalizeStatus('Vendida'), 'vendida');
  assert.equal(normalizeStatus('Vend.'), 'vendida');
  assert.equal(normalizeStatus('Contrato Assinado'), 'vendida');
  assert.equal(normalizeStatus('Em análise / Reservada'), 'reservada');
  assert.equal(normalizeStatus('Bloqueada (Permuta)'), 'bloqueada');
  assert.equal(normalizeStatus('Bloq.'), 'bloqueada');
  assert.equal(normalizeStatus('Indisponível'), 'bloqueada');
  assert.equal(normalizeStatus('Não disponível'), 'bloqueada');
  assert.equal(normalizeStatus(''), 'sem_vinculo');
});

test('parseDeliveryDate handles BR, ISO, month/year, and serial dates', () => {
  assert.deepEqual(parseDeliveryDate('30/11/2027'), {
    iso: '2027-11-30',
    display: '30/11/2027',
    year: '2027',
  });
  assert.deepEqual(parseDeliveryDate('2028-03-15'), {
    iso: '2028-03-15',
    display: '15/03/2028',
    year: '2028',
  });
  assert.deepEqual(parseDeliveryDate('Dez/2027'), {
    iso: '2027-12-01',
    display: '12/2027',
    year: '2027',
  });
  assert.deepEqual(parseDeliveryDate('Dez/27'), {
    iso: '2027-12-01',
    display: '12/2027',
    year: '2027',
  });
  assert.deepEqual(parseDeliveryDate('30-11-2027'), {
    iso: '2027-11-30',
    display: '30/11/2027',
    year: '2027',
  });
  assert.deepEqual(parseDeliveryDate('06/2029'), {
    iso: '2029-06-01',
    display: '06/2029',
    year: '2029',
  });
  const serial = parseDeliveryDate('46023'); // 2026-01-01
  assert.equal(serial.year, '2026');
  assert.equal(serial.iso, '2026-01-01');
  assert.equal(parseDeliveryDate('').display, '—');
});

test('formatRelativeDelivery computes clear Portuguese countdown labels', () => {
  const now = new Date('2026-12-22T00:00:00Z');
  assert.equal(formatRelativeDelivery('2026-12-01', now).tone, 'past');
  assert.equal(formatRelativeDelivery('2027-01-21', now).tone, 'soon');
  assert.equal(formatRelativeDelivery('2027-01-21', now).label, 'Em 30 dias');
  assert.equal(formatRelativeDelivery('2027-12-22', now).tone, 'future');
  assert.equal(formatRelativeDelivery(null, now).tone, 'unknown');
});

test('parseSheetRows + mergeLotsWithUnits + filterLots + computeStats end-to-end', () => {
  const rows = [
    ['Unidade', 'Status', 'Modelo de Financiamento', 'Previsão de Entrega', 'Fase', 'Valor', 'X (%)', 'Y (%)'],
    ['Q01 · 01', 'Disponível', 'SBPE', '30/06/2028', 'Fase 3', 'R$ 540.000', '74,365', '51,206'],
    ['Q1-02', 'Vendida', 'MCMV', '15/12/2027', 'Fase 3', 'R$ 490.000', '74,854', '48,257'],
    ['Q99-01', 'Reservada', 'Direto Construtora', '01/03/2029', 'Fase 1', 'R$ 610.000', '10,4', '80,429'],
  ];
  const mapping = detectColumnMapping(rows[0]);
  const units = parseSheetRows(rows, mapping, 0);
  assert.equal(units.length, 3);
  assert.equal(units[0].extras['Valor'], 'R$ 540.000');
  assert.equal(units[0].extras['X (%)'], undefined);
  assert.equal(units[0].extras['Y (%)'], undefined);

  const { merged, unmatchedUnits, matchedCount } = mergeLotsWithUnits(SAMPLE_PINS, units);
  assert.equal(matchedCount, 2);
  assert.equal(unmatchedUnits.length, 1);
  assert.equal(unmatchedUnits[0].unitId, 'Q99-01');

  const stats = computeStats(merged);
  assert.equal(stats.totalPins, 3);
  assert.equal(stats.disponivel, 1);
  assert.equal(stats.vendida, 1);
  assert.equal(stats.semVinculo, 1);

  const filtered = filterLots(merged, {
    ...EMPTY_FILTERS,
    statuses: ['disponivel'],
    financings: ['SBPE'],
  });
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].pin.id, 'Q1-01');

  const csv = buildCsvExport(filtered);
  assert.match(csv, /Q1-01/);
  assert.match(csv, /SBPE/);
  assert.match(csv, /30\/06\/2028/);
});

test('isPublishedSheetUrl and buildPublicSheetCsvUrls support shared and published sheets', () => {
  const pubUrl =
    'https://docs.google.com/spreadsheets/d/e/2PACX-1vQwErTy1234567890abcdef/pubhtml?gid=777';
  assert.equal(isPublishedSheetUrl(pubUrl), true);
  assert.equal(
    extractSpreadsheetId(pubUrl),
    'e/2PACX-1vQwErTy1234567890abcdef'
  );
  assert.deepEqual(buildPublicSheetCsvUrls(pubUrl), [
    'https://docs.google.com/spreadsheets/d/e/2PACX-1vQwErTy1234567890abcdef/pub?output=csv&gid=777',
  ]);

  const sharedUrl =
    'https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit#gid=42';
  const urls = buildPublicSheetCsvUrls(sharedUrl, 'Disponibilidade');
  assert.equal(urls.length, 3);
  assert.match(urls[0], /sheet=Disponibilidade/);
  assert.match(urls[1], /gid=42/);
  assert.match(urls[2], /export\?format=csv&gid=42/);
});

test('parseCsvText handles BOM, quoted commas, escaped quotes, and multiline values', () => {
  const sample =
    '\uFEFFUnidade,Status,Observações\r\n' +
    'Q1-01,Disponível,"Sol da manhã, ""frente praça"""\r\n' +
    'Q1-02,Vendida,"Entrega\nprevista"\r\n' +
    '  ,  ,  \r\n';
  const rows = parseCsvText(sample);
  assert.equal(rows.length, 3);
  assert.deepEqual(rows[0], ['Unidade', 'Status', 'Observações']);
  assert.deepEqual(rows[1], ['Q1-01', 'Disponível', 'Sol da manhã, "frente praça"']);
  assert.deepEqual(rows[2], ['Q1-02', 'Vendida', 'Entrega\nprevista']);
});

test('computeStats and filterLots omit empty financing instead of grouping as Não informado', () => {
  const rows = [
    ['Unidade', 'Situação', 'Financiamento'],
    ['Q1-01', 'Vendida', 'Financiamento Chaves'],
    ['Q1-02', 'Disponível', ''],
  ];
  const units = parseSheetRows(rows, detectColumnMapping(rows[0]), 0);
  const { merged } = mergeLotsWithUnits(SAMPLE_PINS, units);
  const stats = computeStats(merged);
  assert.deepEqual(
    stats.byFinancing.map((f) => f.model),
    ['Financiamento Chaves']
  );
  assert.equal(
    filterLots(merged, { ...EMPTY_FILTERS, financings: ['Não informado'] }).length,
    0
  );
});
