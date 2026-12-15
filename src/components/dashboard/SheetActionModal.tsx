import { AlertTriangle, FileSpreadsheet, X } from 'lucide-react';
import type { DOStage, DeliveryOrder } from '../../types/delivery';
import { STAGE_LABELS } from '../../utils/sheetParser';

export type PendingSheetMutation =
  | {
      type: 'update_stage';
      order: DeliveryOrder;
      nextStage: DOStage;
      spreadsheetTitle: string;
      sheetTitle: string;
      cellRange: string;
    }
  | {
      type: 'append_order';
      payload: {
        noDo: string;
        noReceipt: string;
        customerName: string;
        address: string;
        koli: number;
        smtName: string;
        deliveryDate: string;
        noRt: string;
        phone: string;
        stage: DOStage;
      };
      spreadsheetTitle: string;
      sheetTitle: string;
    }
  | {
      type: 'create_spreadsheet';
      title: string;
    };

interface SheetActionModalProps {
  mutation: PendingSheetMutation | null;
  busy: boolean;
  onConfirm: () => Promise<void>;
  onCancel: () => void;
}

export function SheetActionModal({
  mutation,
  busy,
  onConfirm,
  onCancel,
}: SheetActionModalProps) {
  if (!mutation) return null;

  let heading = 'Konfirmasi Perubahan Google Sheets';
  let summary = '';
  let details: Array<{ label: string; value: string }> = [];

  if (mutation.type === 'update_stage') {
    heading = `Perbarui Status DO ${mutation.order.noDo} di Google Sheets?`;
    summary = `Tindakan ini akan mengubah isi sel status pengiriman secara langsung di spreadsheet Anda.`;
    details = [
      { label: 'Spreadsheet', value: mutation.spreadsheetTitle },
      { label: 'Tab Sheet', value: mutation.sheetTitle },
      { label: 'Lokasi Sel', value: mutation.cellRange },
      { label: 'Status Lama', value: mutation.order.rawStatus },
      { label: 'Status Baru', value: STAGE_LABELS[mutation.nextStage] },
    ];
  } else if (mutation.type === 'append_order') {
    heading = `Tambahkan DO Baru (${mutation.payload.noDo}) ke Google Sheets?`;
    summary = `Tindakan ini akan menambahkan 1 baris Delivery Order baru ke tab spreadsheet yang aktif.`;
    details = [
      { label: 'Spreadsheet', value: mutation.spreadsheetTitle },
      { label: 'Tab Sheet', value: mutation.sheetTitle },
      { label: 'Customer', value: mutation.payload.customerName },
      { label: 'Alamat', value: mutation.payload.address },
      { label: 'Status Awal', value: STAGE_LABELS[mutation.payload.stage] },
    ];
  } else {
    heading = `Buat Spreadsheet Google Sheets Baru?`;
    summary = `Tindakan ini akan membuat file Google Sheets baru di Google Drive Anda lengkap dengan tab LOGBOOK_DATA dan USER_AKUN.`;
    details = [
      { label: 'Nama File Baru', value: mutation.title },
      { label: 'Tab Awal', value: 'LOGBOOK_DATA, USER_AKUN' },
    ];
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sheet-confirm-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#101C28] border border-white/15 p-6 text-slate-100 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4 text-amber-300" />
            </div>
            <h2
              id="sheet-confirm-title"
              className="text-sm sm:text-base font-display font-bold text-white"
            >
              {heading}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Tutup dialog konfirmasi"
            disabled={busy}
            onClick={onCancel}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="mt-3 text-xs text-slate-300 leading-relaxed">{summary}</p>

        <dl className="mt-4 rounded-xl bg-[#09121A] border border-white/10 divide-y divide-white/8 text-xs">
          {details.map((item) => (
            <div
              key={item.label}
              className="flex items-start justify-between gap-3 px-3.5 py-2"
            >
              <dt className="text-slate-400 shrink-0">{item.label}</dt>
              <dd className="text-slate-100 font-medium text-right break-all">
                {item.value}
              </dd>
            </div>
          ))}
        </dl>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="px-4 py-2 text-xs font-medium rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void onConfirm()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 cursor-pointer disabled:opacity-60"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>{busy ? 'Menyimpan...' : 'Konfirmasi & Simpan ke Sheet'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
