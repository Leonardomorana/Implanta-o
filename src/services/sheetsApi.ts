import type { SheetMetadata, SheetTab } from '../types/implantacao';
import { buildPublicSheetCsvUrls, parseCsvText } from '../utils/sheetsParser';

export class SheetsApiError extends Error {
  status: number;
  requiresAuth?: boolean;

  constructor(message: string, status: number, requiresAuth = false) {
    super(message);
    this.name = 'SheetsApiError';
    this.status = status;
    this.requiresAuth = requiresAuth;
  }
}

interface RawSheetsMetadataResponse {
  properties?: { title?: string };
  sheets?: Array<{
    properties?: {
      sheetId?: number;
      title?: string;
      gridProperties?: { rowCount?: number; columnCount?: number };
    };
  }>;
  error?: { message?: string; status?: string };
}

interface RawSheetsValuesResponse {
  values?: string[][];
  error?: { message?: string; status?: string };
}

function buildFriendlyError(status: number, rawMessage?: string): string {
  if (status === 401) {
    return 'Sua sessão do Google expirou. Conecte-se novamente na aba Planilha para continuar lendo planilhas privadas.';
  }
  if (status === 403) {
    return 'Sem permissão para acessar esta planilha. Libere como "Qualquer pessoa com o link pode ver" ou conecte sua conta Google.';
  }
  if (status === 404) {
    return 'Planilha não encontrada. Confira o link ou o ID informado.';
  }
  if (status === 400) {
    return rawMessage || 'Requisição inválida ao consultar o Google Sheets.';
  }
  return rawMessage || 'Não foi possível ler os dados da planilha agora.';
}

export async function fetchPublicSheetValues(
  spreadsheetInput: string,
  tabName?: string
): Promise<string[][]> {
  const urls = buildPublicSheetCsvUrls(spreadsheetInput, tabName);
  if (urls.length === 0) {
    throw new SheetsApiError(
      'Link ou ID inválido. Cole o endereço completo de uma planilha do Google Sheets ou seu ID.',
      400
    );
  }

  let sawPrivate = false;
  let lastError: Error | null = null;

  for (const url of urls) {
    try {
      const res = await fetch(url, {
        method: 'GET',
        credentials: 'omit',
      });

      if (res.status === 401 || res.status === 403) {
        sawPrivate = true;
        continue;
      }

      if (!res.ok) {
        lastError = new SheetsApiError(buildFriendlyError(res.status), res.status);
        continue;
      }

      const contentType = (res.headers.get('content-type') ?? '').toLowerCase();
      const text = await res.text();

      // Google returns an HTML sign-in page instead of CSV when the spreadsheet is restricted.
      if (
        contentType.includes('text/html') ||
        /<!doctype html|<html/i.test(text.slice(0, 200))
      ) {
        sawPrivate = true;
        continue;
      }

      return parseCsvText(text);
    } catch (err) {
      // Network/CORS failures commonly happen when Google redirects to accounts.google.com on private sheets.
      sawPrivate = true;
      lastError = err instanceof Error ? err : new Error('Falha ao conectar.');
    }
  }

  if (sawPrivate) {
    throw new SheetsApiError(
      'Esta planilha parece estar privada ou bloqueada para leitura direta. Para mantê-la sempre conectada sem login, abra a planilha no Google Sheets → Compartilhar → altere para "Qualquer pessoa com o link (Leitor)" ou "Publicar na web" (CSV). Se preferir mantê-la privada, conecte sua conta Google logo abaixo.',
      403,
      true
    );
  }

  throw (
    lastError ??
    new SheetsApiError('Não foi possível ler os dados públicos da planilha.', 500)
  );
}

export async function fetchSpreadsheetMetadata(
  spreadsheetId: string,
  accessToken: string
): Promise<SheetMetadata> {
  const fields = encodeURIComponent(
    'properties.title,sheets.properties(sheetId,title,gridProperties)'
  );
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}?fields=${fields}`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  const data = (await res.json().catch(() => ({}))) as RawSheetsMetadataResponse;
  if (!res.ok) {
    throw new SheetsApiError(
      buildFriendlyError(res.status, data?.error?.message),
      res.status,
      res.status === 401 || res.status === 403
    );
  }

  const tabs: SheetTab[] = (data.sheets ?? []).map((sheet, index) => ({
    sheetId: sheet.properties?.sheetId ?? index,
    title: sheet.properties?.title ?? `Aba ${index + 1}`,
    rowCount: sheet.properties?.gridProperties?.rowCount ?? 0,
    columnCount: sheet.properties?.gridProperties?.columnCount ?? 0,
  }));

  return {
    spreadsheetId,
    title: data.properties?.title ?? 'Planilha sem título',
    tabs,
  };
}

export async function fetchSheetValues(
  spreadsheetId: string,
  tabTitle: string,
  accessToken: string
): Promise<string[][]> {
  const escapedTab = tabTitle.replace(/'/g, "''");
  const range = encodeURIComponent(`'${escapedTab}'`);
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}/values/${range}?valueRenderOption=FORMATTED_VALUE`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  const data = (await res.json().catch(() => ({}))) as RawSheetsValuesResponse;
  if (!res.ok) {
    throw new SheetsApiError(
      buildFriendlyError(res.status, data?.error?.message),
      res.status,
      res.status === 401 || res.status === 403
    );
  }

  return Array.isArray(data.values) ? data.values : [];
}
