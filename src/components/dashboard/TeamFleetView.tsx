import { useMemo, useState } from 'react';
import { KeyRound, ShieldCheck, Truck, Users } from 'lucide-react';
import type { DeliveryOrder } from '../../types/delivery';

interface TeamFleetViewProps {
  orders: DeliveryOrder[];
  accounts: Array<{ name: string; role: string }>;
  activeOperator: string;
  onSwitchOperator: (name: string) => void;
}

export function TeamFleetView({
  orders,
  accounts,
  activeOperator,
  onSwitchOperator,
}: TeamFleetViewProps) {
  const [selectedName, setSelectedName] = useState(accounts[0]?.name ?? 'ALI');
  const [pin, setPin] = useState('');
  const [authMsg, setAuthMsg] = useState<{ ok: boolean; text: string } | null>(
    null
  );

  const fleetSummary = useMemo(() => {
    const map = new Map<string, { doCount: number; koliCount: number }>();
    for (const o of orders) {
      const cur = map.get(o.fleetType) ?? { doCount: 0, koliCount: 0 };
      cur.doCount += 1;
      cur.koliCount += o.koli;
      map.set(o.fleetType, cur);
    }
    return Array.from(map.entries());
  }, [orders]);

  const smtSummary = useMemo(() => {
    const map = new Map<string, number>();
    for (const o of orders) {
      map.set(o.smtName, (map.get(o.smtName) ?? 0) + 1);
    }
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8);
  }, [orders]);

  const handlePinVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthMsg(null);
    const res = await fetch('/api/auth/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: selectedName, pin }),
    });
    const data = (await res.json()) as {
      ok: boolean;
      account?: { name: string };
      error?: string;
    };
    if (res.ok && data.ok && data.account) {
      onSwitchOperator(data.account.name);
      setPin('');
      setAuthMsg({
        ok: true,
        text: `Operator aktif berganti ke ${data.account.name}.`,
      });
    } else {
      setAuthMsg({
        ok: false,
        text: data.error || 'PIN tidak cocok.',
      });
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 overflow-y-auto os-scroll pr-1">
      {/* Operator PIN Switcher (from USER_AKUN sheet) */}
      <section className="lg:col-span-5 rounded-2xl bg-[#101B25]/90 border border-white/10 p-5">
        <div className="flex items-center gap-2 mb-3">
          <KeyRound className="w-4 h-4 text-sky-400" />
          <h2 className="text-sm font-display font-semibold text-white">
            Akun Operator Store (Sheet USER_AKUN)
          </h2>
        </div>

        <p className="text-xs text-slate-400 leading-relaxed">
          Operator aktif saat ini:{' '}
          <strong className="text-sky-300 font-mono">{activeOperator}</strong>.
          Pilih akun dari Google Sheet dan masukkan PIN 6 digit untuk mengganti operator.
        </p>

        <div className="mt-4 grid grid-cols-2 gap-2">
          {accounts.map((acc) => {
            const isActive = acc.name === activeOperator;
            return (
              <button
                key={acc.name}
                type="button"
                onClick={() => setSelectedName(acc.name)}
                className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                  selectedName === acc.name
                    ? 'bg-sky-500/20 border-sky-400/50 text-white'
                    : 'bg-white/[0.03] border-white/10 text-slate-300 hover:bg-white/[0.06]'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono font-semibold text-xs">
                    {acc.name}
                  </span>
                  {isActive && (
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  )}
                </div>
                <span className="block text-[11px] text-slate-400 mt-0.5 truncate">
                  {acc.role}
                </span>
              </button>
            );
          })}
        </div>

        <form onSubmit={handlePinVerify} className="mt-4 space-y-2.5 text-xs">
          <label className="block">
            <span className="text-slate-300">
              PIN Operator ({selectedName})
            </span>
            <input
              type="password"
              inputMode="numeric"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="Masukkan 6 digit PIN"
              className="mt-1 w-full px-3 py-2 rounded-xl bg-[#09121A] border border-white/15 text-white font-mono focus:outline-none focus:border-sky-400"
            />
          </label>
          {authMsg && (
            <p
              className={`p-2 rounded-lg text-xs ${
                authMsg.ok
                  ? 'bg-emerald-500/15 text-emerald-200 border border-emerald-400/30'
                  : 'bg-red-500/15 text-red-200 border border-red-400/30'
              }`}
            >
              {authMsg.text}
            </p>
          )}
          <button
            type="submit"
            className="w-full py-2 px-4 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-semibold cursor-pointer"
          >
            Verifikasi &amp; Aktifkan Operator
          </button>
        </form>
      </section>

      {/* Fleet & SMT Distribution */}
      <section className="lg:col-span-7 space-y-4">
        <div className="rounded-2xl bg-[#101B25]/90 border border-white/10 p-5">
          <div className="flex items-center gap-2 mb-3">
            <Truck className="w-4 h-4 text-sky-400" />
            <h2 className="text-sm font-display font-semibold text-white">
              Distribusi Armada &amp; Mode Pengambilan
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {fleetSummary.map(([fleet, val]) => (
              <div
                key={fleet}
                className="rounded-xl bg-white/[0.03] border border-white/8 p-3.5 flex items-center justify-between"
              >
                <div>
                  <p className="text-xs font-semibold text-white">{fleet}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                    {val.koliCount} Total Koli
                  </p>
                </div>
                <span className="text-lg font-mono font-bold text-sky-300 tabular-nums">
                  {val.doCount} DO
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl bg-[#101B25]/90 border border-white/10 p-5">
          <div className="flex items-center gap-2 mb-3">
            <Users className="w-4 h-4 text-cyan-300" />
            <h2 className="text-sm font-display font-semibold text-white">
              PIC / Koordinator SMT Logbook
            </h2>
          </div>
          <div className="space-y-2 text-xs">
            {smtSummary.map(([name, count]) => (
              <div
                key={name}
                className="flex items-center justify-between py-2 px-3 rounded-xl bg-white/[0.03] border border-white/6"
              >
                <span className="text-slate-200 font-medium">{name}</span>
                <span className="font-mono text-sky-300 tabular-nums">
                  {count} DO
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
