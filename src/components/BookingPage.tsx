import { Check, CheckCircle2, Copy, Minus, Plus, ShieldCheck, Tag } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import {
  CATEGORY_LABELS,
  formatCurrency,
  formatDateID,
  FULFILLMENT_METHOD_LABELS,
  FULFILLMENT_METHODS,
  getJakartaDateInputString,
  isValidWhatsapp,
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHODS,
  PICKUP_WINDOWS,
  SERVICE_TIER_META,
  SERVICE_TIERS,
  VALIDATION_LIMITS,
  VALIDATION_PATTERNS,
  type CatalogService,
  type FulfillmentMethod,
  type PaymentMethod,
  type PickupWindow,
  type QuoteCalculationResult,
  type ServiceTier,
} from '../../shared/domain';
import { useAuth } from '../context/AuthContext';
import { getReadableErrorMessage } from '../lib/firestoreError';
import { createOrderAtomic, generateSafeId } from '../lib/washoService';
import type { AppRoute } from './Navbar';

interface BookingPageProps {
  services: CatalogService[];
  quantities: Record<string, number>;
  initialPickupWindow?: PickupWindow;
  onUpdateQuantity: (serviceId: string, qty: number) => void;
  onClearQuantities: () => void;
  onOrderCreated: (orderCode: string, whatsapp: string) => void;
  onNavigate: (route: AppRoute) => void;
}

function getDefaultPickupDate(): string {
  return getJakartaDateInputString(1);
}

export function BookingPage({
  services,
  quantities,
  initialPickupWindow = '08:00-11:00',
  onUpdateQuantity,
  onClearQuantities,
  onOrderCreated,
  onNavigate,
}: BookingPageProps) {
  const { user } = useAuth();

  const [fulfillmentMethod, setFulfillmentMethod] = useState<FulfillmentMethod>('antar_jemput');
  const [serviceTier, setServiceTier] = useState<ServiceTier>('standard_48h');
  const [pickupDate, setPickupDate] = useState<string>(getDefaultPickupDate);
  const [pickupWindow, setPickupWindow] = useState<PickupWindow>(initialPickupWindow);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('pay_on_pickup');
  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [appliedPromoQuery, setAppliedPromoQuery] = useState('');

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [pickupAddress, setPickupAddress] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [specialInstructions, setSpecialInstructions] = useState('');

  const [idempotencyKey, setIdempotencyKey] = useState(() => generateSafeId('idem'));
  const [quote, setQuote] = useState<QuoteCalculationResult | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<{
    orderCode: string;
    customerName: string;
    customerPhone: string;
    itemsSummary: string;
    totalCents: number;
    pickupDate: string;
    pickupWindow: string;
    estimatedReadyAt: string;
    fulfillmentMethod: FulfillmentMethod;
  } | null>(null);

  useEffect(() => {
    setPickupWindow(initialPickupWindow);
  }, [initialPickupWindow]);

  const activeServices = services.filter((s) => s.active);
  const selectedItems = Object.entries(quantities)
    .filter(([, qty]) => qty > 0)
    .map(([serviceId, quantity]) => ({ serviceId, quantity }));

  useEffect(() => {
    if (selectedItems.length === 0) {
      setQuote(null);
      setQuoteError(null);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setQuoteLoading(true);
      setQuoteError(null);
      try {
        const res = await fetch('/api/orders/quote', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            items: selectedItems,
            serviceTier,
            fulfillmentMethod,
            pickupDate,
            pickupWindow,
            promoCode: appliedPromoQuery,
            servicesOverride: activeServices,
          }),
        });
        const data = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          setQuoteError(data.error || 'Gagal menghitung rincian biaya.');
          setQuote(null);
        } else {
          setQuote(data.quote);
        }
      } catch {
        if (!cancelled) {
          setQuoteError('Tidak dapat terhubung ke server harga. Periksa koneksi internet Anda.');
        }
      } finally {
        if (!cancelled) setQuoteLoading(false);
      }
    }, 150);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [JSON.stringify(selectedItems), serviceTier, fulfillmentMethod, pickupDate, pickupWindow, appliedPromoQuery]);

  const handleSubmitOrder = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (!quote || selectedItems.length === 0) {
      setSubmitError('Pilih minimal satu layanan sebelum mengirim pesanan.');
      return;
    }

    if (customerName.trim().length < VALIDATION_LIMITS.nameMin) {
      setSubmitError('Masukkan nama pelanggan minimal 2 karakter.');
      return;
    }

    if (!isValidWhatsapp(customerPhone.trim())) {
      setSubmitError('Masukkan nomor WhatsApp yang valid (minimal 8 digit, contoh: 081234567890).');
      return;
    }

    if (fulfillmentMethod === 'antar_jemput') {
      if (pickupAddress.trim().length < VALIDATION_LIMITS.addressMin) {
        setSubmitError('Masukkan alamat lengkap penjemputan (minimal 5 karakter).');
        return;
      }
      if (postalCode.trim() && !VALIDATION_PATTERNS.postalCode.test(postalCode.trim())) {
        setSubmitError('Format kode pos tidak valid.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const actorId = user?.emailVerified ? user.uid : 'guest';
      const actorEmail = user?.emailVerified ? (user.email ?? '') : '';

      const result = await createOrderAtomic({
        customerId: actorId,
        customerName: customerName.trim(),
        customerEmail: actorEmail,
        customerPhone: customerPhone.trim(),
        fulfillmentMethod,
        pickupAddress: pickupAddress.trim(),
        postalCode: postalCode.trim(),
        pickupDate,
        pickupWindow,
        serviceTier,
        paymentMethod,
        specialInstructions: specialInstructions.trim(),
        idempotencyKey,
        quote,
      });

      setConfirmedOrder({
        orderCode: result.orderCode,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        itemsSummary: quote.itemsSummary,
        totalCents: quote.totalCents,
        pickupDate,
        pickupWindow,
        estimatedReadyAt: quote.estimatedReadyAt,
        fulfillmentMethod,
      });
      onClearQuantities();
      setIdempotencyKey(generateSafeId('idem'));
    } catch (err) {
      setSubmitError(getReadableErrorMessage(err, 'Gagal menyimpan pesanan laundry.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Clipboard fallback silently ignored
    }
  };

  if (confirmedOrder) {
    return (
      <section className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="bg-white border border-[#DCE2EA] p-8 space-y-6">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3 text-[#166534]">
              <CheckCircle2 className="w-6 h-6 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.12em]">
                  Pesanan Berhasil Dibuat
                </p>
                <h1 className="text-2xl font-semibold text-[#082452] mt-1">
                  Kode Pesanan:{' '}
                  <span className="font-mono-nums">{confirmedOrder.orderCode}</span>
                </h1>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleCopyCode(confirmedOrder.orderCode)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#F1F3F6] text-[#082452] border border-[#DCE2EA] hover:bg-[#E4E8EE] cursor-pointer"
            >
              {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedCode ? 'Tersalin' : 'Salin Kode'}</span>
            </button>
          </div>

          <div className="p-4 bg-[#F1F3F6] border border-[#DCE2EA] text-xs text-[#082452] space-y-1">
            <p className="font-semibold">Simpan Kode Pesanan &amp; Nomor WhatsApp Anda</p>
            <p className="text-[#42526E]">
              Gunakan kode <strong className="font-mono-nums text-[#082452]">{confirmedOrder.orderCode}</strong>{' '}
              dan nomor WhatsApp{' '}
              <strong className="font-mono-nums text-[#082452]">{confirmedOrder.customerPhone}</strong>{' '}
              di halaman Lacak Pesanan untuk memantau status cucian dan total biaya kapan saja.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-4 border-y border-[#E4E8EE] text-sm">
            <div>
              <p className="text-xs text-[#64748B]">Nama Pelanggan &amp; WhatsApp</p>
              <p className="font-medium text-[#082452] mt-0.5">
                {confirmedOrder.customerName} ·{' '}
                <span className="font-mono-nums">{confirmedOrder.customerPhone}</span>
              </p>
            </div>
            <div>
              <p className="text-xs text-[#64748B]">Layanan Dipilih</p>
              <p className="font-medium text-[#082452] mt-0.5">{confirmedOrder.itemsSummary}</p>
            </div>
            <div>
              <p className="text-xs text-[#64748B]">
                {confirmedOrder.fulfillmentMethod === 'antar_sendiri'
                  ? 'Jadwal Antar ke Atelier'
                  : 'Jadwal Penjemputan Kurir'}
              </p>
              <p className="font-medium text-[#082452] font-mono-nums mt-0.5">
                {formatDateID(confirmedOrder.pickupDate)} · {confirmedOrder.pickupWindow} WIB
              </p>
            </div>
            <div>
              <p className="text-xs text-[#64748B]">Estimasi Biaya &amp; Selesai</p>
              <p className="font-semibold text-[#082452] font-mono-nums mt-0.5">
                {formatCurrency(confirmedOrder.totalCents)} · Est.{' '}
                {formatDateID(confirmedOrder.estimatedReadyAt)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() =>
                onOrderCreated(confirmedOrder.orderCode, confirmedOrder.customerPhone)
              }
              className="px-6 py-3 bg-[#082452] text-white text-xs font-semibold uppercase tracking-[0.12em] hover:bg-[#04142E] transition-colors cursor-pointer"
            >
              Lacak Pesanan Ini
            </button>
            <button
              type="button"
              onClick={() => setConfirmedOrder(null)}
              className="px-5 py-3 bg-[#F1F3F6] text-[#082452] border border-[#DCE2EA] text-xs font-semibold uppercase tracking-[0.12em] hover:bg-[#E4E8EE] transition-colors cursor-pointer"
            >
              Buat Pesanan Baru
            </button>
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="px-4 py-3 text-xs font-semibold uppercase tracking-[0.1em] text-[#42526E] hover:text-[#082452] cursor-pointer"
            >
              Kembali ke Beranda
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#42526E] mb-1">
          Pesan Laundry Langsung · Tanpa Perlu Akun
        </p>
        <h1 className="font-editorial text-3xl sm:text-4xl font-semibold tracking-tight text-[#082452]">
          Buat pesanan dan dapatkan kode pelacakan otomatis
        </h1>
      </div>

      <form onSubmit={handleSubmitOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Kolom Kiri: Layanan + Serah Terima + Data Pelanggan */}
        <div className="lg:col-span-7 space-y-8">
          {/* 01. Pilih Layanan */}
          <div className="bg-white border border-[#DCE2EA] p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-[#082452]">
                01. Pilih Layanan &amp; Harga Layanan
              </h2>
              {selectedItems.length > 0 && (
                <button
                  type="button"
                  onClick={onClearQuantities}
                  className="text-xs font-medium text-[#42526E] hover:text-[#082452] cursor-pointer"
                >
                  Kosongkan pilihan
                </button>
              )}
            </div>

            <div className="divide-y divide-[#E4E8EE]">
              {activeServices.map((svc) => {
                const qty = quantities[svc.id] ?? 0;
                return (
                  <div key={svc.id} className="py-3.5 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-xs text-[#64748B]">{CATEGORY_LABELS[svc.category]}</p>
                      <p className="text-sm font-medium text-[#082452] truncate">{svc.name}</p>
                      <p className="text-xs text-[#42526E] font-mono-nums">
                        {formatCurrency(svc.priceCents)} {svc.unitLabel}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        aria-label={`Kurangi jumlah ${svc.name}`}
                        disabled={qty === 0}
                        onClick={() => onUpdateQuantity(svc.id, Math.max(0, qty - 1))}
                        className="w-9 h-9 inline-flex items-center justify-center border border-[#DCE2EA] text-[#082452] hover:bg-[#F1F3F6] disabled:opacity-40 cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-8 text-center text-sm font-medium font-mono-nums text-[#082452]">
                        {qty}
                      </span>
                      <button
                        type="button"
                        aria-label={`Tambah jumlah ${svc.name}`}
                        disabled={qty >= 50}
                        onClick={() => onUpdateQuantity(svc.id, Math.min(50, qty + 1))}
                        className="w-9 h-9 inline-flex items-center justify-center border border-[#DCE2EA] text-[#082452] hover:bg-[#F1F3F6] disabled:opacity-40 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 02. Metode Serah Terima, Paket & Jadwal */}
          <div className="bg-white border border-[#DCE2EA] p-6 space-y-5">
            <h2 className="text-base font-semibold text-[#082452]">
              02. Metode Serah Terima, Paket &amp; Jadwal
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {FULFILLMENT_METHODS.map((method) => {
                const active = fulfillmentMethod === method;
                return (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setFulfillmentMethod(method)}
                    className={`p-3.5 text-left border transition-colors cursor-pointer ${
                      active
                        ? 'border-[#082452] bg-[#F1F3F6]'
                        : 'border-[#DCE2EA] bg-white hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <p className="text-sm font-semibold text-[#082452]">
                      {FULFILLMENT_METHOD_LABELS[method]}
                    </p>
                    <p className="text-xs text-[#42526E] mt-1">
                      {method === 'antar_jemput'
                        ? 'Kurir menjemput & mengantar langsung ke alamat Anda'
                        : 'Antar dan ambil langsung di atelier WASHŌ tanpa ongkir'}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {SERVICE_TIERS.map((tier) => {
                const meta = SERVICE_TIER_META[tier];
                const active = serviceTier === tier;
                return (
                  <button
                    key={tier}
                    type="button"
                    onClick={() => setServiceTier(tier)}
                    className={`p-3.5 text-left border transition-colors cursor-pointer ${
                      active
                        ? 'border-[#082452] bg-[#F1F3F6]'
                        : 'border-[#DCE2EA] bg-white hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <p className="text-sm font-semibold text-[#082452]">{meta.label}</p>
                    <p className="text-xs text-[#42526E] mt-1 leading-snug">{meta.summary}</p>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="pickup-date" className="block text-xs font-medium text-[#344054] mb-1">
                  {fulfillmentMethod === 'antar_jemput' ? 'Tanggal Penjemputan' : 'Tanggal Serah Terima'}
                </label>
                <input
                  id="pickup-date"
                  type="date"
                  required
                  min={getJakartaDateInputString(0)}
                  value={pickupDate}
                  onChange={(e) => setPickupDate(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm font-mono-nums bg-[#F1F3F6] border border-[#DCE2EA] focus:outline-none focus:border-[#082452]"
                />
              </div>
              <div>
                <label htmlFor="pickup-window" className="block text-xs font-medium text-[#344054] mb-1">
                  Slot Waktu (WIB)
                </label>
                <select
                  id="pickup-window"
                  value={pickupWindow}
                  onChange={(e) => setPickupWindow(e.target.value as PickupWindow)}
                  className="w-full px-3 py-2.5 text-sm font-mono-nums bg-[#F1F3F6] border border-[#DCE2EA] focus:outline-none focus:border-[#082452]"
                >
                  {PICKUP_WINDOWS.map((win) => (
                    <option key={win} value={win}>
                      {win} WIB
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* 03. Data Pelanggan & Catatan */}
          <div className="bg-white border border-[#DCE2EA] p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#082452]">
              03. Data Pelanggan &amp; Catatan Pesanan
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="order-name" className="block text-xs font-medium text-[#344054] mb-1">
                  Nama Pelanggan
                </label>
                <input
                  id="order-name"
                  type="text"
                  required
                  maxLength={VALIDATION_LIMITS.nameMax}
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Nama lengkap Anda"
                  className="w-full px-3 py-2.5 text-sm bg-[#F1F3F6] border border-[#DCE2EA] focus:outline-none focus:border-[#082452]"
                />
              </div>
              <div>
                <label htmlFor="order-phone" className="block text-xs font-medium text-[#344054] mb-1">
                  Nomor WhatsApp (digunakan untuk Lacak Pesanan)
                </label>
                <input
                  id="order-phone"
                  type="tel"
                  required
                  maxLength={VALIDATION_LIMITS.phoneMax}
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="0812 3456 7890"
                  className="w-full px-3 py-2.5 text-sm font-mono-nums bg-[#F1F3F6] border border-[#DCE2EA] focus:outline-none focus:border-[#082452]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label htmlFor="order-address" className="block text-xs font-medium text-[#344054] mb-1">
                  Alamat Penjemputan{' '}
                  {fulfillmentMethod === 'antar_sendiri' ? '(opsional — antar sendiri)' : '(wajib untuk kurir)'}
                </label>
                <input
                  id="order-address"
                  type="text"
                  required={fulfillmentMethod === 'antar_jemput'}
                  maxLength={VALIDATION_LIMITS.addressMax}
                  value={pickupAddress}
                  onChange={(e) => setPickupAddress(e.target.value)}
                  placeholder={
                    fulfillmentMethod === 'antar_jemput'
                      ? 'Jl. Kemang Raya No. 42, Unit 4B'
                      : 'Opsional (diantar langsung ke atelier)'
                  }
                  className="w-full px-3 py-2.5 text-sm bg-[#F1F3F6] border border-[#DCE2EA] focus:outline-none focus:border-[#082452]"
                />
              </div>
              <div>
                <label htmlFor="order-postal" className="block text-xs font-medium text-[#344054] mb-1">
                  Kode Pos (opsional)
                </label>
                <input
                  id="order-postal"
                  type="text"
                  maxLength={VALIDATION_LIMITS.postalMax}
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  placeholder="12730"
                  className="w-full px-3 py-2.5 text-sm font-mono-nums bg-[#F1F3F6] border border-[#DCE2EA] focus:outline-none focus:border-[#082452]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="order-instructions" className="block text-xs font-medium text-[#344054] mb-1">
                Catatan Pesanan (opsional)
              </label>
              <textarea
                id="order-instructions"
                rows={2}
                maxLength={VALIDATION_LIMITS.instructionsMax}
                value={specialInstructions}
                onChange={(e) => setSpecialInstructions(e.target.value)}
                placeholder="Tanpa pewangi tambahan, pisahkan pakaian putih, atau titip di pos satpam..."
                className="w-full px-3 py-2 text-sm bg-[#F1F3F6] border border-[#DCE2EA] focus:outline-none focus:border-[#082452]"
              />
            </div>

            <div>
              <label htmlFor="order-payment" className="block text-xs font-medium text-[#344054] mb-1">
                Metode Pembayaran
              </label>
              <select
                id="order-payment"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full px-3 py-2.5 text-sm bg-[#F1F3F6] border border-[#DCE2EA] focus:outline-none focus:border-[#082452]"
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {PAYMENT_METHOD_LABELS[pm]}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Kolom Kanan: Ringkasan Biaya Resmi */}
        <aside className="lg:col-span-5 lg:sticky lg:top-24 bg-white border border-[#DCE2EA] p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-[#E4E8EE] pb-4">
            <h2 className="text-base font-semibold text-[#082452]">Ringkasan Pesanan</h2>
            <span className="text-xs text-[#64748B] font-mono-nums">
              {quote ? `${quote.itemCount} item` : '0 item'}
            </span>
          </div>

          {selectedItems.length === 0 ? (
            <p className="text-sm text-[#42526E] py-4">
              Pilih minimal satu layanan di sebelah kiri untuk menghitung rincian biaya.
            </p>
          ) : quoteLoading ? (
            <div className="py-6 space-y-2.5 animate-pulse">
              <div className="h-4 bg-[#E4E8EE] w-3/4" />
              <div className="h-4 bg-[#E4E8EE] w-1/2" />
              <div className="h-6 bg-[#E4E8EE] w-full mt-4" />
            </div>
          ) : quote ? (
            <div className="space-y-4">
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {quote.items.map((item) => (
                  <div key={item.serviceId} className="flex items-baseline justify-between text-sm gap-3">
                    <span className="text-[#344054] truncate">
                      {item.quantity}× {item.serviceName}
                    </span>
                    <span className="font-mono-nums text-[#082452] shrink-0">
                      {formatCurrency(item.lineTotalCents)}
                    </span>
                  </div>
                ))}
              </div>

              {/* Kode Promo */}
              <div className="pt-3 border-t border-[#E4E8EE]">
                <label htmlFor="promo-input" className="block text-xs font-medium text-[#42526E] mb-1.5">
                  Kode Promo (coba WASHONEW10 atau ATELIER15)
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Tag className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="promo-input"
                      type="text"
                      maxLength={VALIDATION_LIMITS.promoMax}
                      value={promoCodeInput}
                      onChange={(e) => setPromoCodeInput(e.target.value)}
                      placeholder="WASHONEW10"
                      className="w-full pl-8 pr-3 py-2 text-xs uppercase font-mono-nums bg-[#F1F3F6] border border-[#DCE2EA] focus:outline-none focus:border-[#082452]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setAppliedPromoQuery(promoCodeInput.trim())}
                    className="px-3.5 py-2 text-xs font-medium text-[#082452] bg-[#F1F3F6] border border-[#DCE2EA] hover:bg-[#E4E8EE] cursor-pointer"
                  >
                    Pakai
                  </button>
                </div>
                {quote.promoMessage && (
                  <p className={`text-xs mt-1.5 ${quote.discountCents > 0 ? 'text-[#166534]' : 'text-[#92400E]'}`}>
                    {quote.promoMessage}
                  </p>
                )}
              </div>

              <div className="space-y-2 pt-3 border-t border-[#E4E8EE] text-sm">
                <div className="flex justify-between text-[#42526E]">
                  <span>Subtotal</span>
                  <span className="font-mono-nums">{formatCurrency(quote.subtotalCents)}</span>
                </div>
                {quote.expressFeeCents > 0 && (
                  <div className="flex justify-between text-[#42526E]">
                    <span>Layanan Kilat 24 Jam</span>
                    <span className="font-mono-nums">{formatCurrency(quote.expressFeeCents)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#42526E]">
                  <span>Biaya Antar Jemput</span>
                  <span className="font-mono-nums">
                    {fulfillmentMethod === 'antar_sendiri'
                      ? 'Gratis (Antar Sendiri)'
                      : quote.deliveryFeeCents === 0
                        ? 'Gratis (≥ Rp100.000)'
                        : formatCurrency(quote.deliveryFeeCents)}
                  </span>
                </div>
                {quote.discountCents > 0 && (
                  <div className="flex justify-between text-[#166534]">
                    <span>Promo ({quote.appliedPromoCode})</span>
                    <span className="font-mono-nums">-{formatCurrency(quote.discountCents)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#42526E]">
                  <span>PPN (11%)</span>
                  <span className="font-mono-nums">{formatCurrency(quote.taxCents)}</span>
                </div>
                <div className="flex justify-between items-baseline pt-3 border-t border-[#DCE2EA] text-[#082452]">
                  <span className="font-semibold">Estimasi Total Biaya</span>
                  <span className="text-xl font-semibold font-mono-nums">
                    {formatCurrency(quote.totalCents)}
                  </span>
                </div>
                <p className="text-xs text-[#64748B] pt-1">
                  Estimasi selesai:{' '}
                  <span className="font-mono-nums text-[#082452]">
                    {formatDateID(quote.estimatedReadyAt)}
                  </span>
                </p>
              </div>
            </div>
          ) : null}

          {quoteError && (
            <p className="text-xs text-[#991B1B]" role="alert">
              {quoteError}
            </p>
          )}
          {submitError && (
            <p className="text-xs text-[#991B1B]" role="alert">
              {submitError}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting || selectedItems.length === 0 || quoteLoading || !quote}
            className="w-full py-3.5 px-5 bg-[#082452] text-white text-xs font-semibold uppercase tracking-[0.12em] hover:bg-[#04142E] transition-colors cursor-pointer disabled:opacity-50"
          >
            {submitting ? 'Memproses Pesanan...' : 'Kirim Pesanan & Buat Kode'}
          </button>

          <p className="text-xs text-[#64748B] flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#082452] shrink-0" aria-hidden="true" />
            <span>Pemesanan langsung tanpa perlu login, dengan kode pelacakan unik.</span>
          </p>
        </aside>
      </form>
    </section>
  );
}
