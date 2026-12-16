import {
  isExcludedLogBookTab,
  isExcludedMetaSheet,
  parseSheetTabDate,
} from '../utils/sheetParser.js';
import type {
  ActiveSheetPeriod,
  DriveSpreadsheetItem,
  SheetTabInfo,
  SpreadsheetMeta,
} from '../types/delivery.js';

export class GoogleApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'GoogleApiError';
    this.status = status;
  }
}

export function extractSpreadsheetIdFromInput(input: string): string {
  const trimmed = input.trim();
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match?.[1]) return match[1];
  return trimmed;
}

export function escapeSheetTitleForA1(title: string): string {
  return `'${title.replace(/'/g, "''")}'`;
}

export function parseSpreadsheetMeta(raw: {
  spreadsheetId?: string;
  properties?: { title?: string };
  spreadsheetUrl?: string;
  sheets?: Array<{
    properties?: {
      sheetId?: number;
      title?: string;
      gridProperties?: { rowCount?: number; columnCount?: number };
    };
  }>;
}): SpreadsheetMeta {
  const sheets: SheetTabInfo[] = (raw.sheets ?? [])
    .map((s) => ({
      sheetId: s.properties?.sheetId ?? 0,
      title: s.properties?.title ?? 'Sheet',
      rowCount: s.properties?.gridProperties?.rowCount,
      columnCount: s.properties?.gridProperties?.columnCount,
    }))
    .filter((s) => s.title.length > 0);

  return {
    spreadsheetId: raw.spreadsheetId ?? '',
    title: raw.properties?.title ?? 'Google Spreadsheet',
    spreadsheetUrl: raw.spreadsheetUrl,
    sheets,
  };
}

export function getOperationalDateTabs(
  sheets: SheetTabInfo[]
): Array<{ tab: SheetTabInfo; period: ActiveSheetPeriod }> {
  return sheets
    .filter((s) => !isExcludedMetaSheet(s.title))
    .map((tab) => ({ tab, period: parseSheetTabDate(tab.title) }))
    .filter(
      (item): item is { tab: SheetTabInfo; period: ActiveSheetPeriod } =>
        item.period !== null
    )
    .sort((a, b) => {
      const scoreA =
        a.period.year * 10000 + a.period.month * 100 + (a.period.day ?? 1);
      const scoreB =
        b.period.year * 10000 + b.period.month * 100 + (b.period.day ?? 1);
      return scoreB - scoreA;
    });
}

export function selectPreferredLogbookTab(
  sheets: SheetTabInfo[],
  preferredTabName?: string | null,
  referenceDate: Date = new Date()
): SheetTabInfo | null {
  if (sheets.length === 0) return null;
  if (preferredTabName) {
    const exact = sheets.find((s) => s.title === preferredTabName);
    if (exact) return exact;
  }

  // 1. Prioritize operational date-named sheets (e.g., 01.12.2026), never USER AKUN / WA OUTBOX / LOG_BOOK
  const dateTabs = getOperationalDateTabs(sheets);
  if (dateTabs.length > 0) {
    const refDay = referenceDate.getDate();
    const refMonth = referenceDate.getMonth() + 1;
    const refYear = referenceDate.getFullYear();
    const todayMatch = dateTabs.find(
      ({ period }) =>
        period.day === refDay &&
        period.month === refMonth &&
        period.year === refYear
    );
    if (todayMatch) return todayMatch.tab;
    return dateTabs[0].tab;
  }

  // 2. Any other operational sheet that is not USER AKUN, WA OUTBOX, or LOG_BOOK
  const operational = sheets.filter((s) => !isExcludedMetaSheet(s.title));
  if (operational.length > 0) {
    const nonLogbook = operational.find(
      (s) =>
        !/^LOGBOOK/i.test(s.title.trim()) && !isExcludedLogBookTab(s.title)
    );
    if (nonLogbook) return nonLogbook;
    const fallbackMatch = operational.find((s) =>
      /LOGBOOK_DATA|DO|DELIVERY|DATA/i.test(s.title)
    );
    return fallbackMatch ?? operational[0];
  }

  return sheets[0];
}

async function googleFetchJson<T>(
  url: string,
  accessToken: string,
  init?: RequestInit
): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  if (!res.ok) {
    let detail = `Google API error (${res.status})`;
    try {
      const errJson = (await res.json()) as {
        error?: { message?: string };
      };
      if (errJson.error?.message) {
        detail = errJson.error.message;
      }
    } catch {
      // keep fallback detail
    }
    throw new GoogleApiError(res.status, detail);
  }

  return (await res.json()) as T;
}

export async function listDriveSpreadsheets(
  accessToken: string,
  searchTerm = ''
): Promise<DriveSpreadsheetItem[]> {
  const qParts = [
    "mimeType='application/vnd.google-apps.spreadsheet'",
    'trashed=false',
  ];
  const safeSearch = searchTerm.trim().replace(/'/g, "\\'");
  if (safeSearch) {
    qParts.push(`name contains '${safeSearch}'`);
  }
  const params = new URLSearchParams({
    q: qParts.join(' and '),
    fields: 'files(id,name,modifiedTime,webViewLink)',
    orderBy: 'modifiedTime desc',
    pageSize: '25',
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true',
  });

  const data = await googleFetchJson<{ files?: DriveSpreadsheetItem[] }>(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    accessToken
  );

  return data.files ?? [];
}

export async function fetchSpreadsheetMeta(
  accessToken: string,
  spreadsheetId: string
): Promise<SpreadsheetMeta> {
  const params = new URLSearchParams({
    fields:
      'spreadsheetId,properties.title,spreadsheetUrl,sheets.properties(sheetId,title,gridProperties)',
  });
  const raw = await googleFetchJson<Parameters<typeof parseSpreadsheetMeta>[0]>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}?${params.toString()}`,
    accessToken
  );
  return parseSpreadsheetMeta(raw);
}

export async function fetchSheetValues(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string,
  range = 'A1:Z1000'
): Promise<string[][]> {
  const a1 = `${escapeSheetTitleForA1(sheetTitle)}!${range}`;
  const data = await googleFetchJson<{ values?: string[][] }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values/${encodeURIComponent(a1)}?majorDimension=ROWS`,
    accessToken
  );
  return data.values ?? [];
}

export async function updateSheetCellRange(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string,
  a1CellRange: string,
  values: string[][]
): Promise<void> {
  const fullRange = `${escapeSheetTitleForA1(sheetTitle)}!${a1CellRange}`;
  await googleFetchJson(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values/${encodeURIComponent(fullRange)}?valueInputOption=USER_ENTERED`,
    accessToken,
    {
      method: 'PUT',
      body: JSON.stringify({
        range: fullRange,
        majorDimension: 'ROWS',
        values,
      }),
    }
  );
}

export async function appendSheetRow(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string,
  rowValues: string[]
): Promise<void> {
  const fullRange = `${escapeSheetTitleForA1(sheetTitle)}!A1`;
  await googleFetchJson(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values/${encodeURIComponent(
      fullRange
    )}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        majorDimension: 'ROWS',
        values: [rowValues],
      }),
    }
  );
}

export async function createNewLogbookSpreadsheet(
  accessToken: string,
  title: string
): Promise<SpreadsheetMeta> {
  const created = await googleFetchJson<
    Parameters<typeof parseSpreadsheetMeta>[0]
  >('https://sheets.googleapis.com/v4/spreadsheets', accessToken, {
    method: 'POST',
    body: JSON.stringify({
      properties: { title },
      sheets: [
        { properties: { title: 'LOGBOOK_DATA' } },
        { properties: { title: 'USER_AKUN' } },
      ],
    }),
  });

  const meta = parseSpreadsheetMeta(created);
  await Promise.all([
    updateSheetCellRange(
      accessToken,
      meta.spreadsheetId,
      'LOGBOOK_DATA',
      'A1:K1',
      [
        [
          '',
          'NO',
          'NOMOR DO',
          'NOMOR RECEIPT',
          'NAMA CUSTOMER',
          'ALAMAT CUSTOMER',
          'KOLI',
          'NAMA SMT',
          'TANGGAL PENGIRIMAN',
          'NOMOR REQUEST TRANSPORT',
          'KETERANGAN STATUS PENGIRIMAN',
        ],
      ]
    ),
    updateSheetCellRange(accessToken, meta.spreadsheetId, 'USER_AKUN', 'A1:B3', [
      ['NAMA', 'PIN'],
      ['KING EMYU', '1234'],
      ['ALI', '1234'],
    ]),
  ]);

  return meta;
}
