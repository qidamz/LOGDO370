import { AlertCircle, FileSpreadsheet, FolderOpen, ShieldCheck, Truck } from 'lucide-react';

export function AuthLoadingScreen() {
  return (
    <div
      data-testid="auth-loading-screen"
      className="min-h-screen w-full bg-[#09121A] text-slate-100 flex flex-col items-center justify-center p-6 relative overflow-hidden"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_25%_20%,rgba(19,68,124,0.36),transparent_48%),radial-gradient(circle_at_80%_78%,rgba(14,165,233,0.16),transparent_44%)]"
      />
      <div className="relative z-10 flex flex-col items-center gap-4 text-center">
        <div className="w-12 h-12 rounded-2xl bg-[#13447C]/80 border border-sky-400/35 flex items-center justify-center shadow-lg">
          <Truck className="w-6 h-6 text-sky-300 animate-pulse" />
        </div>
        <div className="space-y-1">
          <p className="text-sm font-display font-semibold text-white">
            Memeriksa sesi Google Workspace...
          </p>
          <p className="text-xs text-slate-400">
            Informa Cilegon Center Mall · Delivery Order 3D Monitor
          </p>
        </div>
      </div>
    </div>
  );
}

interface GoogleConnectScreenProps {
  onSignIn: () => void;
  isSigningIn: boolean;
  notice: string | null;
}

export function GoogleConnectScreen({
  onSignIn,
  isSigningIn,
  notice,
}: GoogleConnectScreenProps) {
  return (
    <div
      data-testid="google-connect-screen"
      className="min-h-screen w-full bg-[#09121A] text-slate-100 flex items-center justify-center p-4 sm:p-8 relative overflow-hidden"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_18%_18%,rgba(19,68,124,0.42),transparent_46%),radial-gradient(circle_at_84%_82%,rgba(14,165,233,0.18),transparent_44%)]"
      />

      <main className="relative z-10 w-full max-w-xl rounded-3xl bg-[#101B25]/95 border border-white/12 p-6 sm:p-9 shadow-2xl">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-11 h-11 rounded-2xl bg-[#13447C] border border-sky-400/40 flex items-center justify-center shrink-0">
            <Truck className="w-5 h-5 text-white" />
          </div>
          <div>
            <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-sky-300">
              Informa Cilegon Center Mall
            </p>
            <h1 className="text-xl sm:text-2xl font-display font-bold text-white leading-tight">
              Delivery Order 3D &amp; Google Sheets Monitor
            </h1>
          </div>
        </div>

        <p className="text-sm text-slate-300 leading-relaxed">
          Hubungkan akun Google Anda untuk mengakses data logbook pengiriman secara{' '}
          <span className="text-white font-medium">real-time</span> langsung dari{' '}
          <span className="text-sky-300 font-medium">Google Sheets</span> dan{' '}
          <span className="text-sky-300 font-medium">Google Drive</span>, memantau armada di
          peta 3D Banten, serta memperbarui status DO secara aman dengan konfirmasi.
        </p>

        <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="rounded-2xl bg-[#09121A]/90 border border-white/8 p-3.5 space-y-1.5">
            <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
            <p className="font-semibold text-white">Google Sheets API</p>
            <p className="text-slate-400 leading-relaxed">
              Baca tab logbook DO, deteksi kolom otomatis, dan simpan pembaruan status.
            </p>
          </div>
          <div className="rounded-2xl bg-[#09121A]/90 border border-white/8 p-3.5 space-y-1.5">
            <FolderOpen className="w-4 h-4 text-sky-400" />
            <p className="font-semibold text-white">Google Drive</p>
            <p className="text-slate-400 leading-relaxed">
              Pilih spreadsheet logbook yang sudah ada atau buat file logbook baru.
            </p>
          </div>
          <div className="rounded-2xl bg-[#09121A]/90 border border-white/8 p-3.5 space-y-1.5">
            <ShieldCheck className="w-4 h-4 text-amber-300" />
            <p className="font-semibold text-white">Akses Terkontrol</p>
            <p className="text-slate-400 leading-relaxed">
              Setiap perubahan ke Google Sheets selalu meminta dialog konfirmasi Anda.
            </p>
          </div>
        </div>

        {notice && (
          <div
            role="alert"
            className="mt-5 flex items-start gap-2.5 rounded-2xl bg-red-500/15 border border-red-400/35 px-4 py-3 text-xs text-red-100"
          >
            <AlertCircle className="w-4 h-4 text-red-300 shrink-0 mt-0.5" />
            <span>{notice}</span>
          </div>
        )}

        <div className="mt-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-5 border-t border-white/10">
          <button
            type="button"
            onClick={onSignIn}
            disabled={isSigningIn}
            className="gsi-material-button"
          >
            <div className="gsi-material-button-state" />
            <div className="gsi-material-button-content-wrapper">
              <div className="gsi-material-button-icon">
                <svg
                  version="1.1"
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 48 48"
                  style={{ display: 'block' }}
                >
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
                  <path fill="none" d="M0 0h48v48H0z" />
                </svg>
              </div>
              <span className="gsi-material-button-contents">
                {isSigningIn ? 'Menghubungkan...' : 'Sign in with Google'}
              </span>
            </div>
          </button>

          <p className="text-[11px] text-slate-400">
            Menampilkan data logbook asli setelah login Google.
          </p>
        </div>
      </main>
    </div>
  );
}
