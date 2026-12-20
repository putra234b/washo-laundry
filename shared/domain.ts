export const BOOTSTRAP_SUPER_ADMIN_EMAIL = 'apcreative1503@gmail.com';

export const VALIDATION_PATTERNS = {
  id: /^[a-zA-Z0-9_\-]+$/,
  trackingLookupId: /^trk_[a-f0-9]{64}$/,
  orderCode: /^WSH-[A-Z0-9\-]+$/,
  date: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  phone: /^[+0-9()\-\s]{5,32}$/,
  postalCode: /^[a-zA-Z0-9\-\s]{2,24}$/,
  adminUsername: /^[a-zA-Z0-9_.\-]{3,40}$/,
} as const;

export const VALIDATION_LIMITS = {
  idMin: 2,
  idMax: 128,
  nameMin: 2,
  nameMax: 100,
  emailMax: 160,
  phoneMin: 8,
  phoneMax: 32,
  addressMin: 5,
  addressMax: 240,
  postalMax: 24,
  promoMax: 32,
  instructionsMax: 400,
  internalNotesMax: 400,
  garmentPrefsMax: 300,
  companyMax: 120,
  inquiryMessageMin: 10,
  inquiryMessageMax: 1000,
  maxOrderLineItems: 15,
  maxTotalItemQty: 200,
  maxTimelineEntries: 16,
  serviceNameMax: 80,
  serviceDescMax: 320,
  serviceUnitMax: 32,
  adminUsernameMin: 3,
  adminUsernameMax: 40,
  adminPasswordMin: 6,
  adminPasswordMax: 128,
} as const;

export function normalizeWhatsapp(raw: string): string {
  const digits = raw.replace(/\D+/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) {
    return `62${digits.slice(1)}`;
  }
  if (digits.startsWith('8')) {
    return `62${digits}`;
  }
  return digits;
}

export function isValidWhatsapp(raw: string): boolean {
  const normalized = normalizeWhatsapp(raw);
  return normalized.length >= 8 && normalized.length <= 20;
}

export const SERVICE_CATEGORIES = [
  'wash_fold',
  'dry_clean',
  'footwear_leather',
  'home_linens',
  'commercial',
] as const;
export type ServiceCategory = (typeof SERVICE_CATEGORIES)[number];

export const CATEGORY_LABELS: Record<ServiceCategory, string> = {
  wash_fold: 'Cuci & Lipat',
  dry_clean: 'Dry Cleaning',
  footwear_leather: 'Sepatu & Kulit',
  home_linens: 'Linen Rumah',
  commercial: 'Komersial & Hotel',
};

export const FULFILLMENT_METHODS = ['antar_jemput', 'antar_sendiri'] as const;
export type FulfillmentMethod = (typeof FULFILLMENT_METHODS)[number];

export const FULFILLMENT_METHOD_LABELS: Record<FulfillmentMethod, string> = {
  antar_jemput: 'Antar Jemput Kurir',
  antar_sendiri: 'Antar Sendiri ke Atelier',
};

export const PICKUP_WINDOWS = [
  '08:00-11:00',
  '11:00-14:00',
  '14:00-17:00',
  '17:00-20:00',
] as const;
export type PickupWindow = (typeof PICKUP_WINDOWS)[number];

export const SERVICE_TIERS = ['standard_48h', 'express_24h', 'atelier_72h'] as const;
export type ServiceTier = (typeof SERVICE_TIERS)[number];

export const SERVICE_TIER_META: Record<
  ServiceTier,
  { label: string; turnaroundHours: number; surchargeRate: number; summary: string }
> = {
  standard_48h: {
    label: 'Reguler 48 Jam',
    turnaroundHours: 48,
    surchargeRate: 0,
    summary: 'Pengerjaan standar selesai dalam 48 jam',
  },
  express_24h: {
    label: 'Kilat 24 Jam',
    turnaroundHours: 24,
    surchargeRate: 0.25,
    summary: 'Prioritas pengerjaan selesai keesokan hari (+25%)',
  },
  atelier_72h: {
    label: 'Perawatan Khusus 72 Jam',
    turnaroundHours: 72,
    surchargeRate: 0,
    summary: 'Penyelesaian tangan teliti untuk kain halus dan kulit',
  },
};

export const ACTIVE_ORDER_STATUSES = [
  'pesanan_diterima',
  'menunggu_penjemputan',
  'sedang_dicuci',
  'sedang_dikeringkan',
  'sedang_disetrika',
  'siap_diambil_dikirim',
  'selesai',
] as const;

export const ORDER_STATUSES = [
  ...ACTIVE_ORDER_STATUSES,
  'dibatalkan',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; description: string; tone: 'neutral' | 'info' | 'warning' | 'success' | 'danger' }
> = {
  pesanan_diterima: {
    label: 'Pesanan diterima',
    description: 'Pesanan telah tercatat dan sedang ditinjau oleh tim WASHŌ.',
    tone: 'neutral',
  },
  menunggu_penjemputan: {
    label: 'Menunggu penjemputan',
    description: 'Kurir dijadwalkan menjemput cucian Anda atau menunggu serah terima di outlet.',
    tone: 'info',
  },
  sedang_dicuci: {
    label: 'Sedang dicuci',
    description: 'Dalam proses pencucian atau dry cleaning khusus sesuai karakter serat kain.',
    tone: 'warning',
  },
  sedang_dikeringkan: {
    label: 'Sedang dikeringkan',
    description: 'Pengeringan suhu terkontrol dan sanitasi higienis sedang berlangsung.',
    tone: 'warning',
  },
  sedang_disetrika: {
    label: 'Sedang disetrika',
    description: 'Proses setrika uap presisi, pemeriksaan noda akhir, dan pengemasan rapi.',
    tone: 'warning',
  },
  siap_diambil_dikirim: {
    label: 'Siap diambil / dikirim',
    description: 'Cucian selesai diproses dan siap diambil di atelier atau dikirim oleh kurir.',
    tone: 'info',
  },
  selesai: {
    label: 'Selesai',
    description: 'Pesanan telah selesai dan diterima dengan baik oleh pelanggan.',
    tone: 'success',
  },
  dibatalkan: {
    label: 'Dibatalkan',
    description: 'Pesanan dibatalkan atas permintaan atau konfirmasi admin.',
    tone: 'danger',
  },
};

const LEGACY_STATUS_MAP: Record<string, OrderStatus> = {
  pending: 'pesanan_diterima',
  pickup_scheduled: 'menunggu_penjemputan',
  collected: 'menunggu_penjemputan',
  in_wash: 'sedang_dicuci',
  quality_check: 'sedang_disetrika',
  ready_for_delivery: 'siap_diambil_dikirim',
  completed: 'selesai',
  cancelled: 'dibatalkan',
};

export function normalizeOrderStatus(raw: unknown): OrderStatus {
  const val = String(raw ?? '');
  if ((ORDER_STATUSES as readonly string[]).includes(val)) {
    return val as OrderStatus;
  }
  return LEGACY_STATUS_MAP[val] ?? 'pesanan_diterima';
}

export const PAYMENT_METHODS = ['pay_on_pickup', 'corporate_invoice', 'card_on_delivery'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  pay_on_pickup: 'Bayar Tunai / QRIS saat Jemput atau Ambil',
  card_on_delivery: 'Transfer / EDC saat Selesai',
  corporate_invoice: 'Faktur Perusahaan (Tempo 15 Hari)',
};

export const PAYMENT_STATUSES = ['unpaid', 'paid', 'refunded', 'invoiced'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  unpaid: 'Belum Dibayar',
  paid: 'Lunas',
  refunded: 'Dikembalikan',
  invoiced: 'Ditagihkan (Faktur)',
};

export const INQUIRY_TYPES = [
  'commercial_linen',
  'hospitality_contract',
  'garment_care',
  'order_support',
] as const;
export type InquiryType = (typeof INQUIRY_TYPES)[number];

export const INQUIRY_TYPE_LABELS: Record<InquiryType, string> = {
  commercial_linen: 'Program Linen Komersial',
  hospitality_contract: 'Kontrak Hotel & Penginapan',
  garment_care: 'Konsultasi Perawatan Pakaian Khusus',
  order_support: 'Bantuan Pesanan Aktif',
};

export const INQUIRY_STATUS_LABELS: Record<'new' | 'in_review' | 'resolved', string> = {
  new: 'Baru',
  in_review: 'Sedang Ditinjau',
  resolved: 'Selesai',
};

export interface CatalogService {
  id: string;
  name: string;
  category: ServiceCategory;
  description: string;
  unitLabel: string;
  priceCents: number; // Nilai integer dalam Rupiah (IDR)
  turnaroundHours: number;
  active: boolean;
  sortOrder: number;
}

export const FREE_DELIVERY_THRESHOLD_IDR = 100000;
export const STANDARD_DELIVERY_FEE_IDR = 15000;
export const TAX_RATE_IDR = 0.11;

export const DEFAULT_SERVICES_CATALOG: CatalogService[] = [
  {
    id: 'wash-fold-everyday',
    name: 'Cuci & Lipat Presisi Harian',
    category: 'wash_fold',
    description:
      'Pencucian lembut berbahan nabati dipisah sesuai warna dan berat serat, pengeringan suhu terkontrol, serta lipat seragam siap simpan.',
    unitLabel: 'per kg',
    priceCents: 10000,
    turnaroundHours: 48,
    active: true,
    sortOrder: 1,
  },
  {
    id: 'wash-press-shirts',
    name: 'Cuci & Setrika Uap Kemeja Kerja',
    category: 'wash_fold',
    description:
      'Pra-perawatan khusus kerah dan manset, pencucian basah higienis, serta setrika uap presisi digantung rapi di gantungan kayu.',
    unitLabel: 'per potong',
    priceCents: 15000,
    turnaroundHours: 48,
    active: true,
    sortOrder: 2,
  },
  {
    id: 'dry-clean-tailored',
    name: 'Dry Clean Jas & Setelan Wol',
    category: 'dry_clean',
    description:
      'Pembersihan pelarut hidrokarbon bebas bau untuk menjaga kelenturan wol alami, bentuk kerah jas, dan struktur kain.',
    unitLabel: 'per setelan',
    priceCents: 65000,
    turnaroundHours: 48,
    active: true,
    sortOrder: 3,
  },
  {
    id: 'dry-clean-silk-delicates',
    name: 'Perawatan Sutra, Kasmir & Kain Halus',
    category: 'dry_clean',
    description:
      'Pencucian mikro-emulsi minim agitasi dengan penghilangan noda manual dan pengeringan datar beralas jaring halus.',
    unitLabel: 'per potong',
    priceCents: 45000,
    turnaroundHours: 72,
    active: true,
    sortOrder: 4,
  },
  {
    id: 'footwear-sneaker-restore',
    name: 'Cuci Mendalam & Sterilisasi Sepatu',
    category: 'footwear_leather',
    description:
      'Pembersihan sikat tangan pada bagian atas, pencerahan sol, sterilisasi tali sepatu, dan penghilang bau ozon bagian dalam.',
    unitLabel: 'per pasang',
    priceCents: 75000,
    turnaroundHours: 72,
    active: true,
    sortOrder: 5,
  },
  {
    id: 'leather-suede-conditioning',
    name: 'Perawatan Kulit & Suede Premium',
    category: 'footwear_leather',
    description:
      'Pemulihan kelembapan dengan balsem lanolin alami, penyikatan tekstur suede, dan pelapisan pelindung air.',
    unitLabel: 'per item',
    priceCents: 110000,
    turnaroundHours: 72,
    active: true,
    sortOrder: 6,
  },
  {
    id: 'home-linen-bedding',
    name: 'Cuci & Setrika Sprei Katun Mesir',
    category: 'home_linens',
    description:
      'Sanitasi higienis suhu tinggi, penyetrikaan rol satin halus, dan pengemasan kain katun bernapas.',
    unitLabel: 'per set',
    priceCents: 85000,
    turnaroundHours: 48,
    active: true,
    sortOrder: 7,
  },
  {
    id: 'commercial-hospitality',
    name: 'Linen Hotel, Klinik & Komersial',
    category: 'commercial',
    description:
      'Penjemputan berkala terjadwal, verifikasi disinfeksi termal, serta daftar inventaris terperinci per pengiriman.',
    unitLabel: 'per kg',
    priceCents: 8500,
    turnaroundHours: 24,
    active: true,
    sortOrder: 8,
  },
];

export interface OrderLineItem {
  serviceId: string;
  serviceName: string;
  unitLabel: string;
  quantity: number;
  unitPriceCents: number;
  lineTotalCents: number;
}

export interface TimelineEvent {
  status: OrderStatus;
  label: string;
  note: string;
  at: string;
  actor: string;
}

export interface PromoRule {
  code: string;
  description: string;
  type: 'percent' | 'fixed';
  value: number;
  minSubtotalCents: number;
}

export const PROMO_CODES: Record<string, PromoRule> = {
  WASHONEW10: {
    code: 'WASHONEW10',
    description: 'Diskon 10% untuk transaksi minimal Rp50.000',
    type: 'percent',
    value: 10,
    minSubtotalCents: 50000,
  },
  ATELIER15: {
    code: 'ATELIER15',
    description: 'Diskon 15% untuk transaksi minimal Rp150.000',
    type: 'percent',
    value: 15,
    minSubtotalCents: 150000,
  },
  LINEN20: {
    code: 'LINEN20',
    description: 'Potongan Rp25.000 untuk transaksi minimal Rp250.000',
    type: 'fixed',
    value: 25000,
    minSubtotalCents: 250000,
  },
};

export interface QuoteCalculationInput {
  items: { serviceId: string; quantity: number }[];
  services: CatalogService[];
  serviceTier: ServiceTier;
  pickupDate: string;
  fulfillmentMethod?: FulfillmentMethod;
  promoCode?: string;
}

export interface QuoteCalculationResult {
  items: OrderLineItem[];
  itemCount: number;
  itemsSummary: string;
  subtotalCents: number;
  expressFeeCents: number;
  deliveryFeeCents: number;
  discountCents: number;
  taxCents: number;
  totalCents: number;
  appliedPromoCode: string;
  promoMessage: string;
  estimatedReadyAt: string;
}

export function formatCurrency(amountIdr: number): string {
  const rounded = Math.round(amountIdr);
  const formatted = new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 0,
  }).format(Math.abs(rounded));
  return rounded < 0 ? `-Rp${formatted}` : `Rp${formatted}`;
}

export function formatDateID(input: string | number | Date): string {
  const date =
    typeof input === 'string' && VALIDATION_PATTERNS.date.test(input)
      ? new Date(`${input}T12:00:00+07:00`)
      : new Date(input);
  if (Number.isNaN(date.getTime())) return String(input);
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

export function formatDateTimeID(input: string | number | Date): string {
  const date = new Date(input);
  if (Number.isNaN(date.getTime())) return String(input);
  const datePart = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
  const timePart = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
  return `${datePart} · ${timePart} WIB`;
}

export function formatFullDateID(input: string | number | Date): string {
  const date =
    typeof input === 'string' && VALIDATION_PATTERNS.date.test(input)
      ? new Date(`${input}T12:00:00+07:00`)
      : new Date(input);
  if (Number.isNaN(date.getTime())) return String(input);
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function getJakartaDateInputString(offsetDays = 0): string {
  const target = new Date(Date.now() + offsetDays * 86400000);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(target);
}

export function calculateOrderQuote(input: QuoteCalculationInput): QuoteCalculationResult {
  const serviceMap = new Map(input.services.map((s) => [s.id, s]));
  const lineItems: OrderLineItem[] = [];

  for (const reqItem of input.items) {
    const svc = serviceMap.get(reqItem.serviceId);
    if (!svc || !svc.active) {
      throw new Error(`Layanan "${reqItem.serviceId}" sedang tidak tersedia.`);
    }
    const qty = Math.max(1, Math.min(50, Math.floor(reqItem.quantity)));
    const lineTotalCents = svc.priceCents * qty;
    lineItems.push({
      serviceId: svc.id,
      serviceName: svc.name,
      unitLabel: svc.unitLabel,
      quantity: qty,
      unitPriceCents: svc.priceCents,
      lineTotalCents,
    });
  }

  if (lineItems.length === 0) {
    throw new Error('Pilih minimal satu layanan terlebih dahulu.');
  }

  const itemCount = lineItems.reduce((sum, i) => sum + i.quantity, 0);
  const subtotalCents = lineItems.reduce((sum, i) => sum + i.lineTotalCents, 0);
  const tierMeta = SERVICE_TIER_META[input.serviceTier];
  const expressFeeCents = Math.round(subtotalCents * tierMeta.surchargeRate);
  const fulfillmentMethod = input.fulfillmentMethod ?? 'antar_jemput';
  const deliveryFeeCents =
    fulfillmentMethod === 'antar_sendiri' || subtotalCents >= FREE_DELIVERY_THRESHOLD_IDR
      ? 0
      : STANDARD_DELIVERY_FEE_IDR;

  let discountCents = 0;
  let appliedPromoCode = '';
  let promoMessage = '';
  const normalizedPromo = (input.promoCode ?? '').trim().toUpperCase();

  if (normalizedPromo) {
    const promo = PROMO_CODES[normalizedPromo];
    if (!promo) {
      promoMessage = 'Kode promo tidak dikenali.';
    } else if (subtotalCents < promo.minSubtotalCents) {
      promoMessage = `Berlaku untuk subtotal minimal ${formatCurrency(promo.minSubtotalCents)}.`;
    } else {
      appliedPromoCode = promo.code;
      discountCents =
        promo.type === 'percent'
          ? Math.round((subtotalCents * promo.value) / 100)
          : Math.min(subtotalCents, promo.value);
      promoMessage = `${promo.code} diterapkan (${promo.description}).`;
    }
  }

  const taxableCents = Math.max(
    0,
    subtotalCents + expressFeeCents + deliveryFeeCents - discountCents
  );
  const taxCents = Math.round(taxableCents * TAX_RATE_IDR);
  const totalCents = taxableCents + taxCents;

  const baseDate = new Date(`${input.pickupDate}T12:00:00+07:00`);
  const maxSvcHours = Math.max(
    ...lineItems.map((li) => serviceMap.get(li.serviceId)?.turnaroundHours ?? 48)
  );
  const effectiveHours =
    input.serviceTier === 'express_24h'
      ? 24
      : input.serviceTier === 'atelier_72h'
        ? Math.max(72, maxSvcHours)
        : Math.max(48, maxSvcHours);
  const readyDate = new Date(baseDate.getTime() + effectiveHours * 3600 * 1000);
  const estimatedReadyAt = Number.isNaN(readyDate.getTime())
    ? getJakartaDateInputString(2)
    : new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Jakarta',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(readyDate);

  const itemsSummary = lineItems
    .map((li) => `${li.quantity}× ${li.serviceName}`)
    .join(', ')
    .slice(0, VALIDATION_LIMITS.instructionsMax);

  return {
    items: lineItems,
    itemCount,
    itemsSummary,
    subtotalCents,
    expressFeeCents,
    deliveryFeeCents,
    discountCents,
    taxCents,
    totalCents,
    appliedPromoCode,
    promoMessage,
    estimatedReadyAt,
  };
}
