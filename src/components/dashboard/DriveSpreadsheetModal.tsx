import { useState } from 'react';
import {
  Check,
  ExternalLink,
  FileSpreadsheet,
  FolderOpen,
  Link2,
  Plus,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import type { DriveSpreadsheetItem, SpreadsheetMeta } from '../../types/delivery';
import { extractSpreadsheetIdFromInput } from '../../services/googleSheetsApi';
import { SHEET_ID, isExcludedMetaSheet } from '../../utils/sheetParser';

interface DriveSpreadsheetModalProps {
  open: boolean;
  onClose: () => void;
  files: DriveSpreadsheetItem[];
  loadingFiles: boolean;
  filesError: string | null;
  activeSpreadsheetId: string;
  activeMeta: SpreadsheetMeta | null;
  activeTabTitle: string;
  onRefreshDriveFiles: (search?: string) => Promise<void>;
  onSelectSpreadsheet: (spreadsheetId: string, preferredTab?: string) => Promise<void>;
  onSelectTab: (tabTitle: string) => Promise<void>;
  onRequestCreateSpreadsheet: (title: string) => void;
}

export function DriveSpreadsheetModal({
  open,
  onClose,
  files,
  loadingFiles,
  filesError,
  activeSpreadsheetId,
  activeMeta,
  activeTabTitle,
  onRefreshDriveFiles,
  onSelectSpreadsheet,
  onSelectTab,
  onRequestCreateSpreadsheet,
}: DriveSpreadsheetModalProps) {
  const [driveSearch, setDriveSearch] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [newSheetTitle, setNewSheetTitle] = useState(
    'LOGBOOK DO INFORMA CILEGON'
  );

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="drive-picker-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="w-full max-w-2xl rounded-2xl bg-[#101C28] border border-white/15 p-5 sm:p-6 text-slate-100 shadow-2xl flex flex-col max-h-[88vh]">
        <div className="flex items-center justify-between gap-3 pb-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-500/20 border border-sky-400/30 flex items-center justify-center">
              <FolderOpen className="w-4 h-4 text-sky-300" />
            </div>
            <div>
              <h2
                id="drive-picker-title"
                className="text-base font-display font-bold text-white"
              >
                Sumber Data Google Sheets &amp; Drive
              </h2>
              <p className="text-[11px] text-slate-400">
                Pilih file Google Sheets atau ganti tab sheet aktif secara langsung
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Tutup pemilih Google Sheet"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-4 overflow-y-auto os-scroll space-y-5 pr-1">
          {/* Active Spreadsheet + Dynamic Tab Switcher */}
          {activeMeta && (
            <section className="rounded-xl bg-[#09121A] border border-white/10 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-mono uppercase tracking-wider text-sky-300">
                    Spreadsheet Aktif
                  </p>
                  <p className="text-sm font-semibold text-white">
                    {activeMeta.title}
                  </p>
                </div>
                {activeMeta.spreadsheetUrl && (
                  <a
                    href={activeMeta.spreadsheetUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-sky-300 hover:text-sky-200"
                  >
                    <span>Buka di Google Sheets</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>

              <div>
                <p className="text-[11px] text-slate-400 mb-2">
                  Tab Operasional DO (otomatis mengecualikan USER AKUN, WA OUTBOX &amp; LOG_BOOK):
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {activeMeta.sheets
                    .filter((tab) => !isExcludedMetaSheet(tab.title))
                    .map((tab) => {
                      const isActive = tab.title === activeTabTitle;
                      return (
                        <button
                          key={tab.sheetId}
                          type="button"
                          onClick={() => void onSelectTab(tab.title)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-sky-500/25 border-sky-400/50 text-sky-100'
                              : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          {isActive && <Check className="w-3 h-3 text-sky-300" />}
                          <span>{tab.title}</span>
                        </button>
                      );
                    })}
                </div>
                {activeMeta.sheets.some((t) => isExcludedMetaSheet(t.title)) && (
                  <p className="mt-2.5 text-[10px] text-slate-500 font-mono">
                    Tab sistem dikecualikan:{' '}
                    {activeMeta.sheets
                      .filter((t) => isExcludedMetaSheet(t.title))
                      .map((t) => t.title)
                      .join(' · ')}
                  </p>
                )}
              </div>
            </section>
          )}

          {/* Direct URL / Spreadsheet ID loader */}
          <section className="space-y-2">
            <label className="text-xs font-medium text-slate-300 block">
              Buka dengan URL atau ID Google Spreadsheet
            </label>
            <div className="flex flex-wrap gap-2">
              <div className="relative flex-1 min-w-[220px]">
                <Link2 className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="Tempel link Google Sheets atau Spreadsheet ID..."
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-[#09121A] border border-white/15 text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  const id = extractSpreadsheetIdFromInput(urlInput);
                  if (id) {
                    void onSelectSpreadsheet(id);
                  }
                }}
                disabled={!urlInput.trim()}
                className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 disabled:opacity-50 cursor-pointer"
              >
                Muat Sheet
              </button>
              {activeSpreadsheetId !== SHEET_ID && (
                <button
                  type="button"
                  onClick={() => void onSelectSpreadsheet(SHEET_ID)}
                  className="px-3 py-2 text-xs font-medium rounded-xl bg-white/8 hover:bg-white/15 text-slate-200 border border-white/10 cursor-pointer"
                >
                  Sheet Informa Default
                </button>
              )}
            </div>
          </section>

          {/* Google Drive File Browser */}
          <section className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-medium text-slate-300">
                File Spreadsheet di Google Drive Anda
              </p>
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={driveSearch}
                    onChange={(e) => setDriveSearch(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        void onRefreshDriveFiles(driveSearch);
                      }
                    }}
                    placeholder="Cari nama file..."
                    className="pl-8 pr-3 py-1.5 text-xs rounded-lg bg-[#09121A] border border-white/15 text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void onRefreshDriveFiles(driveSearch)}
                  disabled={loadingFiles}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 text-sky-300 ${
                      loadingFiles ? 'animate-spin' : ''
                    }`}
                  />
                  <span>Muat Drive</span>
                </button>
              </div>
            </div>

            {filesError && (
              <p className="text-xs text-red-200 bg-red-500/15 border border-red-400/30 rounded-xl px-3 py-2">
                {filesError}
              </p>
            )}

            <div className="rounded-xl bg-[#09121A] border border-white/10 divide-y divide-white/8 max-h-48 overflow-y-auto os-scroll">
              {loadingFiles ? (
                <div className="p-4 text-xs text-slate-400 text-center">
                  Memuat daftar Google Sheets dari Drive...
                </div>
              ) : files.length === 0 ? (
                <div className="p-4 text-xs text-slate-400 text-center">
                  Tidak ada spreadsheet ditemukan di Google Drive untuk pencarian ini.
                </div>
              ) : (
                files.map((file) => {
                  const selected = file.id === activeSpreadsheetId;
                  return (
                    <button
                      key={file.id}
                      type="button"
                      onClick={() => void onSelectSpreadsheet(file.id)}
                      className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left text-xs transition-colors cursor-pointer ${
                        selected
                          ? 'bg-sky-500/20 text-white'
                          : 'hover:bg-white/[0.04] text-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <FileSpreadsheet className="w-4 h-4 text-emerald-400 shrink-0" />
                        <div className="min-w-0">
                          <p className="font-medium truncate">{file.name}</p>
                          <p className="text-[11px] font-mono text-slate-400 truncate">
                            {file.id}
                          </p>
                        </div>
                      </div>
                      {selected && (
                        <span className="text-[11px] font-semibold text-sky-300 shrink-0">
                          Aktif
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </section>

          {/* Create New Logbook Spreadsheet */}
          <section className="rounded-xl bg-[#09121A]/80 border border-white/10 p-3.5 space-y-2">
            <p className="text-xs font-medium text-slate-300">
              Buat File Logbook Baru di Google Drive
            </p>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={newSheetTitle}
                onChange={(e) => setNewSheetTitle(e.target.value)}
                placeholder="Nama spreadsheet baru..."
                className="flex-1 min-w-[200px] px-3 py-1.5 text-xs rounded-lg bg-[#101C28] border border-white/15 text-white focus:outline-none focus:border-sky-400"
              />
              <button
                type="button"
                disabled={!newSheetTitle.trim()}
                onClick={() =>
                  onRequestCreateSpreadsheet(newSheetTitle.trim())
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-emerald-500/25 hover:bg-emerald-500/35 text-emerald-100 border border-emerald-400/35 cursor-pointer disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Buat Spreadsheet</span>
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
