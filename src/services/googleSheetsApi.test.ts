import test from 'node:test';
import assert from 'node:assert/strict';
import {
  escapeSheetTitleForA1,
  extractSpreadsheetIdFromInput,
  getOperationalDateTabs,
  parseSpreadsheetMeta,
  selectPreferredLogbookTab,
} from './googleSheetsApi';

test('extractSpreadsheetIdFromInput parses full Google Sheets URLs and raw IDs', () => {
  assert.equal(
    extractSpreadsheetIdFromInput(
      'https://docs.google.com/spreadsheets/d/13rWYsOQR-AwR32kbKmC-KO8zHS0JCED7lD1zMf50iaM/edit#gid=2031344989'
    ),
    '13rWYsOQR-AwR32kbKmC-KO8zHS0JCED7lD1zMf50iaM'
  );
  assert.equal(extractSpreadsheetIdFromInput('  abc123XYZ  '), 'abc123XYZ');
});

test('escapeSheetTitleForA1 quotes single apostrophes safely', () => {
  assert.equal(escapeSheetTitleForA1('LOGBOOK_DATA'), "'LOGBOOK_DATA'");
  assert.equal(escapeSheetTitleForA1("Desember '26"), "'Desember ''26'");
});

test('parseSpreadsheetMeta and selectPreferredLogbookTab dynamically discover sheet tabs', () => {
  const meta = parseSpreadsheetMeta({
    spreadsheetId: 'sheet-1',
    properties: { title: 'Logbook Informa Cilegon' },
    sheets: [
      { properties: { sheetId: 10, title: 'USER_AKUN' } },
      { properties: { sheetId: 20, title: 'LOGBOOK_DATA' } },
    ],
  });

  assert.equal(meta.title, 'Logbook Informa Cilegon');
  assert.equal(meta.sheets.length, 2);
  assert.equal(selectPreferredLogbookTab(meta.sheets)?.title, 'LOGBOOK_DATA');
  assert.equal(
    selectPreferredLogbookTab(meta.sheets, 'USER_AKUN')?.title,
    'USER_AKUN'
  );
});

test('selectPreferredLogbookTab prioritizes active date tabs and skips LOG_BOOK, USER AKUN, and WA OUTBOX', () => {
  const meta = parseSpreadsheetMeta({
    spreadsheetId: 'sheet-2',
    properties: { title: 'DO Monitor' },
    sheets: [
      { properties: { sheetId: 1, title: 'LOG_BOOK' } },
      { properties: { sheetId: 2, title: 'USER AKUN' } },
      { properties: { sheetId: 3, title: 'WA OUTBOX' } },
      { properties: { sheetId: 4, title: '01.12.2026' } },
      { properties: { sheetId: 5, title: '15.12.2026' } },
    ],
  });

  const dateTabs = getOperationalDateTabs(meta.sheets);
  assert.equal(dateTabs.length, 2);
  assert.equal(dateTabs[0].tab.title, '15.12.2026');
  assert.equal(dateTabs[1].tab.title, '01.12.2026');

  // Matches today's date when available
  const matchToday = selectPreferredLogbookTab(
    meta.sheets,
    null,
    new Date(2026, 11, 1)
  );
  assert.equal(matchToday?.title, '01.12.2026');

  // Otherwise picks latest date tab, never LOG_BOOK / USER AKUN / WA OUTBOX
  const latest = selectPreferredLogbookTab(
    meta.sheets,
    null,
    new Date(2026, 11, 20)
  );
  assert.equal(latest?.title, '15.12.2026');
});

