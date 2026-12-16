import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  KeyRound,
  PackageSearch,
  RefreshCw,
  ShieldCheck,
  Truck,
  UserCheck,
} from 'lucide-react';
import type { UserRole } from '../../types/delivery';

interface StoreLoginScreenProps {
  accounts: Array<{ name: string; role: string }>;
  totalDo: number;
  totalTabs: number;
  syncSource: 'google-sheets-live' | 'sheet-snapshot';
  loadingSheet: boolean;
  sheetError: string | null;
  onRetrySync: () => void;
  onLogin: (payload: {
    mode: UserRole;
    name: string;
    pin: string;
  }) => Promise<string | null>;
}

export function StoreLoginScreen({
  accounts,
  totalDo,
  totalTabs,
  syncSource,
  loadingSheet,
  sheetError,
  onRetrySync,
  onLogin,
}: StoreLoginScreenProps) {
  const [mode, setMode] = useState<UserRole>('operator');
  const [operatorName, setOperatorName] = useState<string>('');
  const [operatorPin, setOperatorPin] = useState<string>('');
  const [clientUser, setClientUser] = useState<string>('SMT');
  const [clientPass, setClientPass] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!operatorName && accounts.length > 0) {
      setOperatorName(accounts[0].name);
    }
  }, [accounts, operatorName]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const name = mode === 'operator' ? operatorName.trim() : clientUser.trim();
    const pin = mode === 'operator' ? operatorPin.trim() : clientPass.trim();

    if (!name || !pin) {
      setErrorMsg(
        mode === 'operator'
          ? 'Pilih nama operator dan masukkan PIN USER_AKUN.'
          : 'Masukkan username dan password Client.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const err = await onLogin({ mode, name, pin });
      if (err) setErrorMsg(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      data-testid="store-login-screen"
      className="min-h-screen w-full bg-[#09121A] text-slate-100 flex items-center justify-center p-5 relative overflow-hidden"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_18%_15%,rgba(19,68,124,0.34),transparent_48%),radial-gradient(circle_at_85%_85%,rgba(14,165,233,0.16),transparent_44%)]"
      />

      <div className="relative z-10 w-full max-w-md rounded-2xl bg-[#101B25]/95 border border-white/12 p-7 shadow-2xl">
        {/* Brand Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#13447C] border border-sky-400/35 flex items-center justify-center text-white shadow-md">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-mono uppercase tracking-wider text-sky-300">
                Informa Cilegon Center Mall
              </p>
              <h1 className="text-lg font-display font-bold text-white leading-tight">
                Delivery Order 3D Monitor
              </h1>
            </div>
          </div>
        </div>

        {/* Auto-Connected Live Spreadsheet Status Bar */}
        <div className="mt-4 rounded-xl bg-[#09121A]/90 border border-white/10 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            {loadingSheet ? (
              <RefreshCw className="w-3.5 h-3.5 text-sky-400 animate-spin shrink-0" />
            ) : (
              <CheckCircle2
                className={`w-3.5 h-3.5 shrink-0 ${
                  syncSource === 'google-sheets-live' && !sheetError && totalDo > 0
                    ? 'text-emerald-400'
                    : 'text-amber-400'
                }`}
              />
            )}
            <span className="text-slate-200 truncate">
              {loadingSheet
                ? 'Menghubungkan ke Google Sheets...'
                : totalDo === 0 && sheetError
                  ? `Koneksi Terbatas · ${totalDo} DO (${totalTabs} Tab)`
                  : syncSource === 'google-sheets-live'
                    ? `Database Terhubung Otomatis · ${totalDo} DO (${totalTabs} Tab)`
                    : `Snapshot Aktif · ${totalDo} DO (${totalTabs} Tab)`}
            </span>
          </div>
          <button
            type="button"
            onClick={onRetrySync}
            title="Sinkronkan ulang sheet"
            className="text-[11px] font-medium text-sky-300 hover:text-sky-200 shrink-0 cursor-pointer"
          >
            Refresh
          </button>
        </div>

        {sheetError && (
          <div className="mt-2.5 rounded-xl bg-amber-500/10 border border-amber-400/25 px-3 py-2 text-[11px] text-amber-200">
            {sheetError}
          </div>
        )}

        {/* Role Switcher: Operator Store vs Client Tracker */}
        <div
          role="tablist"
          aria-label="Pilih Jenis Akses"
          className="mt-5 grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#09121A] border border-white/10"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'operator'}
            onClick={() => {
              setMode('operator');
              setErrorMsg(null);
            }}
            className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              mode === 'operator'
                ? 'bg-[#13447C] text-white shadow'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5" />
            <span>Operator Store</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'client'}
            onClick={() => {
              setMode('client');
              setErrorMsg(null);
            }}
            className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              mode === 'client'
                ? 'bg-sky-500 text-slate-950 font-bold shadow'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            <PackageSearch className="w-3.5 h-3.5" />
            <span>Pantau Client</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {mode === 'operator' ? (
            <>
              <div>
                <label
                  htmlFor="operator-select"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Operator Bertugas (Sheet USER_AKUN)
                </label>
                {accounts.length > 0 ? (
                  <select
                    id="operator-select"
                    value={operatorName}
                    onChange={(e) => setOperatorName(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#09121A] border border-white/15 text-white focus:outline-none focus:border-sky-400 cursor-pointer"
                  >
                    {accounts.map((acc) => (
                      <option key={acc.name} value={acc.name}>
                        {acc.name} — {acc.role}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    id="operator-select"
                    type="text"
                    value={operatorName}
                    onChange={(e) => setOperatorName(e.target.value)}
                    placeholder="Contoh: ALI"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#09121A] border border-white/15 text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                  />
                )}
              </div>

              <div>
                <label
                  htmlFor="operator-pin"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  PIN Operator
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="operator-pin"
                    type="password"
                    inputMode="numeric"
                    autoComplete="current-password"
                    value={operatorPin}
                    onChange={(e) => setOperatorPin(e.target.value)}
                    placeholder="Masukkan PIN operator..."
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm font-mono rounded-xl bg-[#09121A] border border-white/15 text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                  />
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="rounded-xl bg-sky-500/10 border border-sky-400/25 px-3.5 py-2.5 text-xs text-sky-100 leading-relaxed">
                Akses <strong>Pantau Client</strong> hanya untuk melihat data &amp; status pengiriman DO menggunakan{' '}
                <strong>Nomor Receipt</strong> atau <strong>Nomor DO</strong>. Default:{' '}
                <span className="font-mono text-sky-300">SMT</span> / pass{' '}
                <span className="font-mono text-sky-300">J370</span>.
              </div>

              <div>
                <label
                  htmlFor="client-username"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Username Client
                </label>
                <input
                  id="client-username"
                  type="text"
                  autoComplete="username"
                  value={clientUser}
                  onChange={(e) => setClientUser(e.target.value)}
                  placeholder="SMT"
                  className="w-full px-3.5 py-2.5 text-sm font-mono rounded-xl bg-[#09121A] border border-white/15 text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                />
              </div>

              <div>
                <label
                  htmlFor="client-password"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Password Client
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="client-password"
                    type="password"
                    autoComplete="current-password"
                    value={clientPass}
                    onChange={(e) => setClientPass(e.target.value)}
                    placeholder="J370"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm font-mono rounded-xl bg-[#09121A] border border-white/15 text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                  />
                </div>
              </div>
            </>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl bg-red-500/15 border border-red-400/35 px-3.5 py-2.5 text-xs text-red-200"
            >
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#13447C] hover:bg-[#19579E] text-white text-sm font-semibold shadow-lg transition-colors cursor-pointer disabled:opacity-60"
          >
            <ShieldCheck className="w-4 h-4 text-sky-300" />
            <span>
              {submitting
                ? 'Memverifikasi Akses...'
                : mode === 'operator'
                  ? 'Masuk sebagai Operator Store'
                  : 'Masuk Portal Pantau Client'}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
