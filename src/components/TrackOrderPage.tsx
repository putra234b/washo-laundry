import { Phone, Search } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import {
  ACTIVE_ORDER_STATUSES,
  formatCurrency,
  formatDateID,
  formatDateTimeID,
  FULFILLMENT_METHOD_LABELS,
  isValidWhatsapp,
  ORDER_STATUS_META,
  PAYMENT_STATUS_LABELS,
  SERVICE_TIER_META,
  VALIDATION_PATTERNS,
} from '../../shared/domain';
import { getReadableErrorMessage } from '../lib/firestoreError';
import { trackOrderByCodeAndWhatsapp, type TrackingRecord } from '../lib/washoService';
import { StatusIndicator } from './StatusIndicator';

interface TrackOrderPageProps {
  initialOrderCode?: string;
  initialWhatsapp?: string;
}

export function TrackOrderPage({
  initialOrderCode = '',
  initialWhatsapp = '',
}: TrackOrderPageProps) {
  const [codeInput, setCodeInput] = useState(initialOrderCode);
  const [whatsappInput, setWhatsappInput] = useState(initialWhatsapp);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [record, setRecord] = useState<TrackingRecord | null>(null);
  const [searchedCode, setSearchedCode] = useState<string | null>(null);

  const performLookup = async (rawCode: string, rawWhatsapp: string) => {
    const normalizedCode = rawCode.trim().toUpperCase();
    const cleanWhatsapp = rawWhatsapp.trim();
    setError(null);
    setRecord(null);

    if (!VALIDATION_PATTERNS.orderCode.test(normalizedCode)) {
      setError('Masukkan kode pesanan WASHŌ yang valid (contoh: WSH-2612-A8K9P2).');
      return;
    }

    if (!isValidWhatsapp(cleanWhatsapp)) {
      setError('Masukkan nomor WhatsApp yang digunakan saat pemesanan (minimal 8 digit).');
      return;
    }

    setLoading(true);
    setSearchedCode(normalizedCode);
    try {
      const found = await trackOrderByCodeAndWhatsapp(normalizedCode, cleanWhatsapp);
      setRecord(found);
    } catch (err) {
      setError(getReadableErrorMessage(err, 'Gagal memeriksa status cucian.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialOrderCode && initialWhatsapp) {
      setCodeInput(initialOrderCode);
      setWhatsappInput(initialWhatsapp);
      void performLookup(initialOrderCode, initialWhatsapp);
    }
  }, [initialOrderCode, initialWhatsapp]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void performLookup(codeInput, whatsappInput);
  };

  const currentStageIndex = record
    ? ACTIVE_ORDER_STATUSES.indexOf(record.status as (typeof ACTIVE_ORDER_STATUSES)[number])
    : -1;

  return (
    <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#42526E] mb-1">
          Pemantauan Status Cucian Langsung
        </p>
        <h1 className="font-editorial text-3xl sm:text-4xl font-semibold tracking-tight text-[#082452]">
          Lacak Pesanan
        </h1>
        <p className="text-sm text-[#42526E] mt-1.5">
          Masukkan kode pesanan dan nomor WhatsApp yang digunakan saat pemesanan untuk melihat
          perkembangan pengerjaan, rincian layanan, dan informasi total biaya.
        </p>
      </div>

      <div className="bg-white border border-[#DCE2EA] p-6 space-y-4">
        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="relative sm:col-span-5">
            <Search
              className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              required
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
              placeholder="Kode pesanan (WSH-2612-XXXXXX)"
              maxLength={32}
              aria-label="Kode Pesanan WASHŌ"
              className="w-full pl-10 pr-4 py-2.5 text-sm font-mono-nums uppercase bg-[#F1F3F6] border border-[#DCE2EA] focus:outline-none focus:border-[#082452]"
            />
          </div>

          <div className="relative sm:col-span-4">
            <Phone
              className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="tel"
              required
              value={whatsappInput}
              onChange={(e) => setWhatsappInput(e.target.value)}
              placeholder="Nomor WhatsApp (0812...)"
              maxLength={32}
              aria-label="Nomor WhatsApp saat pemesanan"
              className="w-full pl-10 pr-4 py-2.5 text-sm font-mono-nums bg-[#F1F3F6] border border-[#DCE2EA] focus:outline-none focus:border-[#082452]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="sm:col-span-3 px-6 py-2.5 bg-[#082452] text-white text-xs font-semibold uppercase tracking-[0.12em] hover:bg-[#04142E] transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
          >
            {loading ? 'Memeriksa...' : 'Lacak Pesanan'}
          </button>
        </form>

        {error && (
          <p className="text-xs text-[#991B1B]" role="alert">
            {error}
          </p>
        )}
      </div>

      {loading && (
        <div className="bg-white border border-[#DCE2EA] p-8 space-y-4 animate-pulse">
          <div className="h-6 bg-[#E4E8EE] w-1/3" />
          <div className="h-4 bg-[#E4E8EE] w-2/3" />
          <div className="h-24 bg-[#E4E8EE] w-full" />
        </div>
      )}

      {!loading && searchedCode && !record && !error && (
        <div className="bg-white border border-[#DCE2EA] p-8 text-center space-y-2">
          <p className="text-base font-semibold text-[#082452]">
            Pesanan <span className="font-mono-nums">{searchedCode}</span> tidak ditemukan
          </p>
          <p className="text-sm text-[#42526E]">
            Pastikan kode pesanan dan nomor WhatsApp yang Anda masukkan sama persis dengan data saat pemesanan.
          </p>
        </div>
      )}

      {!loading && record && (
        <div className="bg-white border border-[#DCE2EA] p-6 sm:p-8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#E4E8EE]">
            <div>
              <p className="text-xs text-[#64748B] mb-1">Kode Pesanan Terverifikasi</p>
              <h2 className="text-xl font-semibold text-[#082452] font-mono-nums">
                {record.orderCode}
              </h2>
              <p className="text-xs text-[#42526E] mt-1">{record.itemsSummary}</p>
            </div>
            <StatusIndicator status={record.status} />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-6">
            <div>
              <p className="text-xs text-[#64748B]">Total Biaya</p>
              <p className="text-base font-semibold text-[#082452] font-mono-nums mt-0.5">
                {formatCurrency(record.totalCents)}
              </p>
              <p className="text-[11px] text-[#42526E]">
                {PAYMENT_STATUS_LABELS[record.paymentStatus]}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#64748B]">Paket &amp; Layanan</p>
              <p className="text-sm font-medium text-[#082452] mt-0.5">
                {SERVICE_TIER_META[record.serviceTier]?.label ?? record.serviceTier}
              </p>
              <p className="text-[11px] text-[#42526E] font-mono-nums">
                {record.itemCount} unit · {FULFILLMENT_METHOD_LABELS[record.fulfillmentMethod]}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#64748B]">Jadwal Serah Terima</p>
              <p className="text-sm font-medium text-[#082452] font-mono-nums mt-0.5">
                {formatDateID(record.pickupDate)} · {record.pickupWindow} WIB
              </p>
            </div>
            <div>
              <p className="text-xs text-[#64748B]">Estimasi Selesai</p>
              <p className="text-sm font-medium text-[#082452] font-mono-nums mt-0.5">
                {formatDateID(record.estimatedReadyAt)}
              </p>
            </div>
          </div>

          {record.status !== 'dibatalkan' && (
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#42526E]">
                Tahapan Proses Cucian
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-7 gap-2">
                {ACTIVE_ORDER_STATUSES.map((stage, idx) => {
                  const reached = currentStageIndex >= idx;
                  const isCurrent = currentStageIndex === idx;
                  return (
                    <div
                      key={stage}
                      className={`p-2.5 border text-xs ${
                        isCurrent
                          ? 'border-[#082452] bg-[#082452] text-white font-semibold'
                          : reached
                            ? 'border-[#082452]/40 bg-[#F1F3F6] text-[#082452]'
                            : 'border-[#DCE2EA] bg-white text-[#64748B]'
                      }`}
                    >
                      <span className="block font-mono-nums text-[11px] opacity-75">
                        0{idx + 1}
                      </span>
                      <span className="block mt-0.5 leading-tight">
                        {ORDER_STATUS_META[stage].label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="space-y-3 pt-2 border-t border-[#E4E8EE]">
            <h3 className="text-sm font-semibold text-[#082452]">Riwayat Proses Cucian</h3>
            <div className="divide-y divide-[#E4E8EE]">
              {[...record.timeline].reverse().map((event, idx) => (
                <div
                  key={`${event.at}-${idx}`}
                  className="py-3 flex flex-col sm:flex-row sm:items-baseline justify-between gap-2"
                >
                  <div>
                    <p className="text-sm font-medium text-[#082452]">{event.label}</p>
                    <p className="text-xs text-[#42526E] mt-0.5">{event.note}</p>
                  </div>
                  <p className="text-xs text-[#64748B] font-mono-nums shrink-0">
                    {formatDateTimeID(event.at)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
