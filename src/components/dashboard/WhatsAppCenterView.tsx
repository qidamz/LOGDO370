import { useState } from 'react';
import {
  Check,
  ExternalLink,
  MessageCircle,
  Send,
  Settings2,
} from 'lucide-react';
import type {
  DOStage,
  DeliveryOrder,
  WhatsAppNotification,
  WhatsAppRules,
} from '../../types/delivery';
import {
  STAGE_LABELS,
  STAGE_ORDER,
  buildWaMeUrl,
  buildWhatsAppMessage,
} from '../../utils/sheetParser';

interface WhatsAppCenterViewProps {
  orders: DeliveryOrder[];
  notifications: WhatsAppNotification[];
  rules: WhatsAppRules;
  onUpdateRules: (next: WhatsAppRules) => Promise<void>;
  onSendManual: (
    order: DeliveryOrder,
    phone: string,
    customMessage: string
  ) => Promise<void>;
}

export function WhatsAppCenterView({
  orders,
  notifications,
  rules,
  onUpdateRules,
  onSendManual,
}: WhatsAppCenterViewProps) {
  const [selectedDoId, setSelectedDoId] = useState<string>(orders[0]?.id ?? '');
  const selectedOrder = orders.find((o) => o.id === selectedDoId) ?? orders[0];
  const [phoneInput, setPhoneInput] = useState(selectedOrder?.phone ?? '081234567890');
  const [previewStage, setPreviewStage] = useState<DOStage>(
    selectedOrder?.stage ?? 'siap_kirim'
  );
  const [customMessage, setCustomMessage] = useState('');
  const [webhookDraft, setWebhookDraft] = useState(rules.webhookUrl);
  const [senderDraft, setSenderDraft] = useState(rules.senderName);
  const [savedBanner, setSavedBanner] = useState(false);
  const [sending, setSending] = useState(false);

  const generatedMessage = selectedOrder
    ? customMessage.trim() ||
      buildWhatsAppMessage(selectedOrder, previewStage, rules.senderName)
    : '';

  const toggleRule = async (
    key: 'onPersiapan' | 'onSiapKirim' | 'onDalamPengiriman' | 'onDiterima'
  ) => {
    await onUpdateRules({ ...rules, [key]: !rules[key] });
  };

  const handleSaveGateway = async (e: React.FormEvent) => {
    e.preventDefault();
    await onUpdateRules({
      ...rules,
      webhookUrl: webhookDraft,
      senderName: senderDraft || 'ST Cilegon Logistics',
    });
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 2500);
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 h-full overflow-y-auto os-scroll pr-1">
      {/* Left Column: Auto-Trigger Rules + Manual Composer */}
      <div className="xl:col-span-5 space-y-4">
        {/* Automation Rules Card */}
        <section className="rounded-2xl bg-[#101B25]/90 border border-white/10 p-4">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <Settings2 className="w-4 h-4 text-sky-400" />
              <h2 className="text-sm font-display font-semibold text-white">
                Aturan Notifikasi Otomatis WhatsApp
              </h2>
            </div>
          </div>

          <div className="space-y-2.5 text-xs">
            {(
              [
                ['onPersiapan', 'Tahap 1 · Persiapan Barang di Gudang'],
                ['onSiapKirim', 'Tahap 2 · Siap Kirim (No. RT Terbit)'],
                ['onDalamPengiriman', 'Tahap 3 · Armada Dalam Pengiriman'],
                ['onDiterima', 'Tahap 4 · Barang Diterima Customer'],
              ] as const
            ).map(([key, label]) => {
              const enabled = rules[key];
              return (
                <div
                  key={key}
                  className="flex items-center justify-between gap-3 py-2 px-3 rounded-xl bg-white/[0.03] border border-white/8"
                >
                  <span className="text-slate-200">{label}</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    onClick={() => toggleRule(key)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                      enabled
                        ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40'
                        : 'bg-white/5 text-slate-400 border border-white/10'
                    }`}
                  >
                    {enabled ? 'Aktif' : 'Nonaktif'}
                  </button>
                </div>
              );
            })}
          </div>

          <form onSubmit={handleSaveGateway} className="mt-4 pt-3 border-t border-white/10 space-y-2.5 text-xs">
            <label className="block">
              <span className="text-slate-300">Nama Pengirim di Pesan WA</span>
              <input
                type="text"
                value={senderDraft}
                onChange={(e) => setSenderDraft(e.target.value)}
                className="mt-1 w-full px-3 py-1.5 rounded-lg bg-[#09121A] border border-white/15 text-white focus:outline-none focus:border-sky-400"
              />
            </label>
            <label className="block">
              <span className="text-slate-300">
                WhatsApp Gateway Webhook (Opsional · Fonnte / Wablas / Custom)
              </span>
              <input
                type="url"
                value={webhookDraft}
                onChange={(e) => setWebhookDraft(e.target.value)}
                placeholder="https://api.gateway-anda.com/send"
                className="mt-1 w-full px-3 py-1.5 rounded-lg bg-[#09121A] border border-white/15 text-white font-mono focus:outline-none focus:border-sky-400"
              />
            </label>
            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-[11px] text-slate-400">
                Jika kosong, sistem membuat antrean &amp; tautan langsung wa.me.
              </span>
              <button
                type="submit"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 font-semibold cursor-pointer shrink-0"
              >
                {savedBanner ? <Check className="w-3.5 h-3.5" /> : null}
                <span>{savedBanner ? 'Tersimpan' : 'Simpan Aturan'}</span>
              </button>
            </div>
          </form>
        </section>

        {/* Manual / Test WhatsApp Composer */}
        {selectedOrder && (
          <section className="rounded-2xl bg-[#101B25]/90 border border-white/10 p-4 text-xs space-y-3">
            <h3 className="text-sm font-display font-semibold text-white">
              Kirim &amp; Pratinjau Pesan Customer
            </h3>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="block">
                <span className="text-slate-300">Pilih Delivery Order</span>
                <select
                  value={selectedOrder.id}
                  onChange={(e) => {
                    const next = orders.find((o) => o.id === e.target.value);
                    setSelectedDoId(e.target.value);
                    if (next) {
                      setPreviewStage(next.stage);
                      setPhoneInput(next.phone || '081234567890');
                      setCustomMessage('');
                    }
                  }}
                  className="mt-1 w-full px-2.5 py-1.5 rounded-lg bg-[#09121A] border border-white/15 text-white font-mono"
                >
                  {orders.slice(0, 40).map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.noDo} — {o.customerName}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-slate-300">Template Tahap</span>
                <select
                  value={previewStage}
                  onChange={(e) => {
                    setPreviewStage(e.target.value as DOStage);
                    setCustomMessage('');
                  }}
                  className="mt-1 w-full px-2.5 py-1.5 rounded-lg bg-[#09121A] border border-white/15 text-white"
                >
                  {STAGE_ORDER.map((st) => (
                    <option key={st} value={st}>
                      {STAGE_LABELS[st]}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block">
              <span className="text-slate-300">Nomor WhatsApp Tujuan</span>
              <input
                type="tel"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="0812xxxxxxxx"
                className="mt-1 w-full px-3 py-1.5 rounded-lg bg-[#09121A] border border-white/15 text-white font-mono"
              />
            </label>

            {/* Realistic WhatsApp Bubble Preview */}
            <div className="rounded-xl bg-[#0B141A] border border-emerald-500/25 p-3">
              <p className="text-[10px] font-mono text-emerald-400 mb-1.5">
                Pratinjau Pesan WhatsApp
              </p>
              <textarea
                rows={3}
                value={generatedMessage}
                onChange={(e) => setCustomMessage(e.target.value)}
                aria-label="Isi pesan WhatsApp"
                className="w-full bg-transparent text-xs text-slate-100 leading-relaxed resize-none focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={sending}
                onClick={async () => {
                  setSending(true);
                  await onSendManual(selectedOrder, phoneInput, generatedMessage);
                  setSending(false);
                }}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold cursor-pointer disabled:opacity-60"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Kirim &amp; Catat ke Outbox</span>
              </button>
              <a
                href={buildWaMeUrl(phoneInput, generatedMessage)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 py-2 px-3 rounded-xl bg-white/8 hover:bg-white/15 text-white font-medium border border-white/10 whitespace-nowrap"
              >
                <span>Buka wa.me</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </section>
        )}
      </div>

      {/* Right Column: Real-Time WhatsApp Outbox Log */}
      <section className="xl:col-span-7 rounded-2xl bg-[#101B25]/90 border border-white/10 p-4 flex flex-col min-h-[420px]">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-sm font-display font-semibold text-white">
              Riwayat Outbox Notifikasi WhatsApp
            </h2>
            <p className="text-xs text-slate-400">
              Setiap perubahan status DO otomatis mencatat pesan siap kirim ke customer.
            </p>
          </div>
          <span className="font-mono text-xs text-emerald-300">
            {notifications.length} pesan
          </span>
        </div>

        <div className="flex-1 overflow-y-auto os-scroll space-y-2.5 pr-1">
          {notifications.map((notif) => (
            <article
              key={notif.id}
              className="rounded-xl bg-white/[0.03] border border-white/8 p-3.5 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <MessageCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span className="font-semibold text-white">
                    {notif.customerName}
                  </span>
                  <span className="text-slate-500">·</span>
                  <span className="font-mono text-sky-300">{notif.noDo}</span>
                </div>
                <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400">
                  <span>{STAGE_LABELS[notif.stage]}</span>
                  <span>·</span>
                  <span>{notif.createdAt}</span>
                </div>
              </div>

              <p className="mt-2 text-slate-300 whitespace-pre-line leading-relaxed bg-[#09121A]/70 rounded-lg p-2.5 border border-white/5">
                {notif.message}
              </p>

              <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px]">
                <span className="font-mono text-slate-400">
                  Tujuan: {notif.phone} · Kanal: {notif.channel}
                </span>
                <a
                  href={notif.waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-emerald-300 hover:text-emerald-200 font-medium"
                >
                  <span>Kirim via WhatsApp Web</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
