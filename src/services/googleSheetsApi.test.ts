import test from 'node:test';
import assert from 'node:assert/strict';
import {
  escapeSheetTitleForA1,
  extractSpreadsheetIdFromInput,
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
