import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  writeBatch,
} from 'firebase/firestore';
import {
  DEFAULT_SERVICES_CATALOG,
  formatCurrency,
  formatDateID,
  FULFILLMENT_METHOD_LABELS,
  normalizeOrderStatus,
  normalizeWhatsapp,
  ORDER_STATUS_META,
  PAYMENT_STATUSES,
  VALIDATION_LIMITS,
  VALIDATION_PATTERNS,
  type CatalogService,
  type FulfillmentMethod,
  type InquiryType,
  type OrderLineItem,
  type OrderStatus,
  type PaymentMethod,
  type PaymentStatus,
  type PickupWindow,
  type QuoteCalculationResult,
  type ServiceTier,
  type TimelineEvent,
} from '../../shared/domain';
import { db } from './firebase';
import { handleFirestoreError, OperationType } from './firestoreError';

export interface UserProfileRecord {
  uid: string;
  displayName: string;
  email: string;
  phone: string;
  defaultAddress: string;
  postalCode: string;
  garmentPreferences: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface OrderRecord {
  id: string;
  orderCode: string;
  trackingLookupId: string;
  idempotencyKey: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  fulfillmentMethod: FulfillmentMethod;
  pickupAddress: string;
  postalCode: string;
  pickupDate: string;
  pickupWindow: PickupWindow;
  serviceTier: ServiceTier;
  itemCount: number;
  itemsSummary: string;
  items: OrderLineItem[];
  subtotalCents: number;
  expressFeeCents: number;
  deliveryFeeCents: number;
  discountCents: number;
  taxCents: number;
  totalCents: number;
  promoCode: string;
  specialInstructions: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  estimatedReadyAt: string;
  internalNotes: string;
  timeline: TimelineEvent[];
  createdAtMs: number;
  updatedAtMs: number;
}

export interface TrackingRecord {
  lookupId: string;
  orderCode: string;
  orderId: string;
  customerId: string;
  fulfillmentMethod: FulfillmentMethod;
  serviceTier: ServiceTier;
  itemCount: number;
  itemsSummary: string;
  totalCents: number;
  paymentStatus: PaymentStatus;
  pickupDate: string;
  pickupWindow: PickupWindow;
  status: OrderStatus;
  estimatedReadyAt: string;
  timeline: TimelineEvent[];
  createdAtMs: number;
  updatedAtMs: number;
}

export interface InquiryRecord {
  id: string;
  customerId: string;
  name: string;
  email: string;
  company: string;
  phone: string;
  inquiryType: InquiryType;
  message: string;
  status: 'new' | 'in_review' | 'resolved';
  adminReply: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface AdminMemberRecord {
  uid: string;
  email: string;
  displayName: string;
  role: 'super_admin' | 'operator';
  createdAtMs: number;
}

export interface AuditLogRecord {
  id: string;
  actorUid: string;
  actorEmail: string;
  action: string;
  targetType: 'order' | 'service' | 'admin' | 'inquiry';
  targetId: string;
  summary: string;
  createdAtMs: number;
}

function tsToMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

export function generateOrderCode(): string {
  const now = new Date();
  const y = String(now.getUTCFullYear()).slice(-2);
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let rand = '';
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  for (let i = 0; i < bytes.length; i++) {
    rand += chars[bytes[i] % chars.length];
  }
  return `WSH-${y}${m}-${rand}`;
}

export function generateSafeId(prefix: string): string {
  const bytes = new Uint8Array(10);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${prefix}_${hex}`;
}

export async function computeTrackingLookupId(orderCode: string, whatsapp: string): Promise<string> {
  const normalizedCode = orderCode.trim().toUpperCase();
  const normalizedWa = normalizeWhatsapp(whatsapp);
  const payload = new TextEncoder().encode(`${normalizedCode}:${normalizedWa}`);
  const digest = await crypto.subtle.digest('SHA-256', payload);
  const hex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  return `trk_${hex}`;
}

export async function fetchCatalogServices(): Promise<{ services: CatalogService[]; fromDatabase: boolean }> {
  const path = 'services';
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    if (snap.empty) {
      return { services: DEFAULT_SERVICES_CATALOG, fromDatabase: false };
    }
    const items: CatalogService[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id ?? d.id),
        name: String(data.name ?? ''),
        category: data.category,
        description: String(data.description ?? ''),
        unitLabel: String(data.unitLabel ?? ''),
        priceCents: Number(data.priceCents ?? 0),
        turnaroundHours: Number(data.turnaroundHours ?? 48),
        active: Boolean(data.active),
        sortOrder: Number(data.sortOrder ?? 0),
      };
    });
    items.sort((a, b) => a.sortOrder - b.sortOrder);
    return { services: items, fromDatabase: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchUserProfile(uid: string): Promise<UserProfileRecord | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      uid: String(data.uid),
      displayName: String(data.displayName ?? ''),
      email: String(data.email ?? ''),
      phone: String(data.phone ?? ''),
      defaultAddress: String(data.defaultAddress ?? ''),
      postalCode: String(data.postalCode ?? ''),
      garmentPreferences: String(data.garmentPreferences ?? ''),
      createdAt: data.createdAt ?? null,
      updatedAt: data.updatedAt ?? null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserProfile(
  uid: string,
  payload: Omit<UserProfileRecord, 'uid' | 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const docRef = doc(db, 'users', uid);
    const sanitized = {
      uid,
      displayName: payload.displayName.trim().slice(0, VALIDATION_LIMITS.nameMax),
      email: payload.email.trim().slice(0, VALIDATION_LIMITS.emailMax),
      phone: payload.phone.trim().slice(0, VALIDATION_LIMITS.phoneMax),
      defaultAddress: payload.defaultAddress.trim().slice(0, VALIDATION_LIMITS.addressMax),
      postalCode: payload.postalCode.trim().slice(0, VALIDATION_LIMITS.postalMax),
      garmentPreferences: payload.garmentPreferences.trim().slice(0, VALIDATION_LIMITS.garmentPrefsMax),
      updatedAt: serverTimestamp(),
    };
    if (isNew) {
      await setDoc(docRef, { ...sanitized, createdAt: serverTimestamp() });
    } else {
      await setDoc(docRef, sanitized, { merge: true });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export interface CreateOrderInput {
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  fulfillmentMethod: FulfillmentMethod;
  pickupAddress: string;
  postalCode: string;
  pickupDate: string;
  pickupWindow: PickupWindow;
  serviceTier: ServiceTier;
  paymentMethod: PaymentMethod;
  specialInstructions: string;
  idempotencyKey: string;
  quote: QuoteCalculationResult;
}

export async function createOrderAtomic(
  input: CreateOrderInput
): Promise<{ orderId: string; orderCode: string; trackingLookupId: string }> {
  const orderId = generateSafeId('ord');
  const orderCode = generateOrderCode();
  const normalizedPhone = normalizeWhatsapp(input.customerPhone);
  const trackingLookupId = await computeTrackingLookupId(orderCode, normalizedPhone);
  const nowIso = new Date().toISOString();

  const initialNote =
    input.fulfillmentMethod === 'antar_sendiri'
      ? `Antar sendiri ke atelier pada ${formatDateID(input.pickupDate)} (${input.pickupWindow} WIB).`
      : `Antar jemput kurir dijadwalkan untuk ${formatDateID(input.pickupDate)} (${input.pickupWindow} WIB).`;

  const initialEvent: TimelineEvent = {
    status: 'pesanan_diterima',
    label: ORDER_STATUS_META.pesanan_diterima.label,
    note: initialNote,
    at: nowIso,
    actor: input.customerName.trim().slice(0, 60),
  };

  const paymentStatus: PaymentStatus =
    input.paymentMethod === 'corporate_invoice' ? 'invoiced' : 'unpaid';

  const cleanAddress =
    input.fulfillmentMethod === 'antar_sendiri' && !input.pickupAddress.trim()
      ? FULFILLMENT_METHOD_LABELS.antar_sendiri
      : input.pickupAddress.trim().slice(0, VALIDATION_LIMITS.addressMax);

  const cleanPostal = input.postalCode.trim().toUpperCase().slice(0, VALIDATION_LIMITS.postalMax);

  const orderDoc = {
    orderCode,
    trackingLookupId,
    idempotencyKey: input.idempotencyKey,
    customerId: input.customerId || 'guest',
    customerName: input.customerName.trim().slice(0, VALIDATION_LIMITS.nameMax),
    customerEmail: input.customerEmail.trim().slice(0, VALIDATION_LIMITS.emailMax),
    customerPhone: input.customerPhone.trim().slice(0, VALIDATION_LIMITS.phoneMax),
    fulfillmentMethod: input.fulfillmentMethod,
    pickupAddress: cleanAddress,
    postalCode: cleanPostal,
    pickupDate: input.pickupDate,
    pickupWindow: input.pickupWindow,
    serviceTier: input.serviceTier,
    itemCount: input.quote.itemCount,
    itemsSummary: input.quote.itemsSummary.slice(0, VALIDATION_LIMITS.instructionsMax),
    items: input.quote.items.slice(0, VALIDATION_LIMITS.maxOrderLineItems),
    subtotalCents: input.quote.subtotalCents,
    expressFeeCents: input.quote.expressFeeCents,
    deliveryFeeCents: input.quote.deliveryFeeCents,
    discountCents: input.quote.discountCents,
    taxCents: input.quote.taxCents,
    totalCents: input.quote.totalCents,
    promoCode: input.quote.appliedPromoCode.slice(0, VALIDATION_LIMITS.promoMax),
    specialInstructions: input.specialInstructions.trim().slice(0, VALIDATION_LIMITS.instructionsMax),
    paymentMethod: input.paymentMethod,
    paymentStatus,
    status: 'pesanan_diterima' as OrderStatus,
    estimatedReadyAt: input.quote.estimatedReadyAt,
    internalNotes: '',
    timeline: [initialEvent],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const trackingDoc = {
    lookupId: trackingLookupId,
    orderCode,
    orderId,
    customerId: input.customerId || 'guest',
    fulfillmentMethod: input.fulfillmentMethod,
    serviceTier: input.serviceTier,
    itemCount: input.quote.itemCount,
    itemsSummary: input.quote.itemsSummary.slice(0, VALIDATION_LIMITS.instructionsMax),
    totalCents: input.quote.totalCents,
    paymentStatus,
    pickupDate: input.pickupDate,
    pickupWindow: input.pickupWindow,
    status: 'pesanan_diterima' as OrderStatus,
    estimatedReadyAt: input.quote.estimatedReadyAt,
    timeline: [initialEvent],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const idempotencyDoc = {
    customerId: input.customerId || 'guest',
    orderId,
    createdAt: serverTimestamp(),
  };

  const path = `orders/${orderId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'orders', orderId), orderDoc);
    batch.set(doc(db, 'order_tracking', trackingLookupId), trackingDoc);
    batch.set(doc(db, 'idempotency_keys', input.idempotencyKey), idempotencyDoc);
    await batch.commit();
    return { orderId, orderCode, trackingLookupId };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

function mapOrderDoc(id: string, data: Record<string, unknown>): OrderRecord {
  const rawTimeline = Array.isArray(data.timeline) ? (data.timeline as TimelineEvent[]) : [];
  return {
    id,
    orderCode: String(data.orderCode ?? ''),
    trackingLookupId: String(data.trackingLookupId ?? ''),
    idempotencyKey: String(data.idempotencyKey ?? ''),
    customerId: String(data.customerId ?? 'guest'),
    customerName: String(data.customerName ?? ''),
    customerEmail: String(data.customerEmail ?? ''),
    customerPhone: String(data.customerPhone ?? ''),
    fulfillmentMethod:
      data.fulfillmentMethod === 'antar_sendiri' ? 'antar_sendiri' : 'antar_jemput',
    pickupAddress: String(data.pickupAddress ?? ''),
    postalCode: String(data.postalCode ?? ''),
    pickupDate: String(data.pickupDate ?? ''),
    pickupWindow: data.pickupWindow as PickupWindow,
    serviceTier: data.serviceTier as ServiceTier,
    itemCount: Number(data.itemCount ?? 0),
    itemsSummary: String(data.itemsSummary ?? ''),
    items: Array.isArray(data.items) ? (data.items as OrderLineItem[]) : [],
    subtotalCents: Number(data.subtotalCents ?? 0),
    expressFeeCents: Number(data.expressFeeCents ?? 0),
    deliveryFeeCents: Number(data.deliveryFeeCents ?? 0),
    discountCents: Number(data.discountCents ?? 0),
    taxCents: Number(data.taxCents ?? 0),
    totalCents: Number(data.totalCents ?? 0),
    promoCode: String(data.promoCode ?? ''),
    specialInstructions: String(data.specialInstructions ?? ''),
    paymentMethod: data.paymentMethod as PaymentMethod,
    paymentStatus: (PAYMENT_STATUSES as readonly string[]).includes(String(data.paymentStatus ?? ''))
      ? (data.paymentStatus as PaymentStatus)
      : 'unpaid',
    status: normalizeOrderStatus(data.status),
    estimatedReadyAt: String(data.estimatedReadyAt ?? ''),
    internalNotes: String(data.internalNotes ?? ''),
    timeline: rawTimeline.map((ev) => ({
      ...ev,
      status: normalizeOrderStatus(ev.status),
    })),
    createdAtMs: tsToMs(data.createdAt),
    updatedAtMs: tsToMs(data.updatedAt),
  };
}

export async function trackOrderByCodeAndWhatsapp(
  rawCode: string,
  rawWhatsapp: string
): Promise<TrackingRecord | null> {
  const code = rawCode.trim().toUpperCase();
  const guardRes = await fetch('/api/orders/lookup-guard', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ orderCode: code, whatsapp: rawWhatsapp.trim() }),
  });
  const guardData = (await guardRes.json()) as {
    allowed?: boolean;
    lookupId?: string;
    orderCode?: string;
    error?: string;
  };
  if (!guardRes.ok || !guardData.lookupId) {
    throw new Error(
      guardData.error || 'Gagal memverifikasi kode pesanan dan nomor WhatsApp.'
    );
  }

  const lookupId = guardData.lookupId;
  const path = `order_tracking/${lookupId}`;
  try {
    const snap = await getDoc(doc(db, 'order_tracking', lookupId));
    if (!snap.exists()) return null;
    const data = snap.data();
    const rawTimeline = Array.isArray(data.timeline) ? (data.timeline as TimelineEvent[]) : [];
    return {
      lookupId: String(data.lookupId ?? lookupId),
      orderCode: String(data.orderCode ?? code),
      orderId: String(data.orderId ?? ''),
      customerId: String(data.customerId ?? 'guest'),
      fulfillmentMethod:
        data.fulfillmentMethod === 'antar_sendiri' ? 'antar_sendiri' : 'antar_jemput',
      serviceTier: data.serviceTier as ServiceTier,
      itemCount: Number(data.itemCount ?? 0),
      itemsSummary: String(data.itemsSummary ?? ''),
      totalCents: Number(data.totalCents ?? 0),
      paymentStatus: (data.paymentStatus as PaymentStatus) ?? 'unpaid',
      pickupDate: String(data.pickupDate ?? ''),
      pickupWindow: data.pickupWindow as PickupWindow,
      status: normalizeOrderStatus(data.status),
      estimatedReadyAt: String(data.estimatedReadyAt ?? ''),
      timeline: rawTimeline.map((ev) => ({
        ...ev,
        status: normalizeOrderStatus(ev.status),
      })),
      createdAtMs: tsToMs(data.createdAt),
      updatedAtMs: tsToMs(data.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function submitInquiry(
  customerId: string,
  payload: { name: string; email: string; company: string; phone: string; inquiryType: InquiryType; message: string }
): Promise<string> {
  const inquiryId = generateSafeId('inq');
  const path = `inquiries/${inquiryId}`;
  try {
    await setDoc(doc(db, 'inquiries', inquiryId), {
      customerId: customerId || 'guest',
      name: payload.name.trim().slice(0, VALIDATION_LIMITS.nameMax),
      email: payload.email.trim().slice(0, VALIDATION_LIMITS.emailMax),
      company: payload.company.trim().slice(0, VALIDATION_LIMITS.companyMax),
      phone: payload.phone.trim().slice(0, VALIDATION_LIMITS.phoneMax),
      inquiryType: payload.inquiryType,
      message: payload.message.trim().slice(0, VALIDATION_LIMITS.inquiryMessageMax),
      status: 'new',
      adminReply: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return inquiryId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchAllOrdersAdmin(): Promise<OrderRecord[]> {
  const path = 'orders';
  try {
    const q = query(collection(db, path), limit(150));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => mapOrderDoc(d.id, d.data()));
    list.sort((a, b) => b.createdAtMs - a.createdAtMs);
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminUpdateOrder(
  order: OrderRecord,
  updates: {
    status: OrderStatus;
    paymentStatus: PaymentStatus;
    totalCents: number;
    estimatedReadyAt: string;
    internalNotes: string;
    noteForTimeline?: string;
  },
  actor: { uid: string; email: string }
): Promise<void> {
  const safeTotal = Math.max(0, Math.min(100000000, Math.round(updates.totalCents)));
  const priceChanged = safeTotal !== order.totalCents;
  const statusChanged = updates.status !== order.status;

  let nextTimeline = [...order.timeline];
  if (statusChanged || priceChanged || updates.noteForTimeline?.trim()) {
    const defaultNote = priceChanged && !statusChanged
      ? `Total biaya diperbarui oleh admin menjadi ${formatCurrency(safeTotal)}.`
      : ORDER_STATUS_META[updates.status].description;
    const event: TimelineEvent = {
      status: updates.status,
      label: ORDER_STATUS_META[updates.status].label,
      note: updates.noteForTimeline?.trim() || defaultNote,
      at: new Date().toISOString(),
      actor: actor.email,
    };
    nextTimeline = [...nextTimeline.slice(-(VALIDATION_LIMITS.maxTimelineEntries - 1)), event];
  }

  const logId = generateSafeId('log');
  const path = `orders/${order.id}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', order.id), {
      status: updates.status,
      paymentStatus: updates.paymentStatus,
      totalCents: safeTotal,
      estimatedReadyAt: updates.estimatedReadyAt.slice(0, 40),
      internalNotes: updates.internalNotes.trim().slice(0, VALIDATION_LIMITS.internalNotesMax),
      timeline: nextTimeline,
      updatedAt: serverTimestamp(),
    });

    if (VALIDATION_PATTERNS.trackingLookupId.test(order.trackingLookupId)) {
      batch.update(doc(db, 'order_tracking', order.trackingLookupId), {
        status: updates.status,
        paymentStatus: updates.paymentStatus,
        totalCents: safeTotal,
        estimatedReadyAt: updates.estimatedReadyAt.slice(0, 40),
        timeline: nextTimeline,
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(doc(db, 'audit_logs', logId), {
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: statusChanged ? `status_pesanan:${updates.status}` : 'perbarui_pesanan',
      targetType: 'order',
      targetId: order.orderCode,
      summary: `Pesanan ${order.orderCode}: ${ORDER_STATUS_META[updates.status].label}, total ${formatCurrency(safeTotal)} (${updates.paymentStatus})`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminSaveService(
  service: CatalogService,
  isNew: boolean,
  actor: { uid: string; email: string }
): Promise<void> {
  const path = `services/${service.id}`;
  const logId = generateSafeId('log');
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'services', service.id), {
      id: service.id,
      name: service.name.trim().slice(0, VALIDATION_LIMITS.serviceNameMax),
      category: service.category,
      description: service.description.trim().slice(0, VALIDATION_LIMITS.serviceDescMax),
      unitLabel: service.unitLabel.trim().slice(0, VALIDATION_LIMITS.serviceUnitMax),
      priceCents: Math.max(100, Math.round(service.priceCents)),
      turnaroundHours: Math.max(4, Math.round(service.turnaroundHours)),
      active: Boolean(service.active),
      sortOrder: Math.max(0, Math.round(service.sortOrder)),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'audit_logs', logId), {
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: isNew ? 'layanan_dibuat' : 'layanan_diperbarui',
      targetType: 'service',
      targetId: service.id,
      summary: `${isNew ? 'Menambahkan' : 'Memperbarui'} layanan "${service.name}" (${formatCurrency(service.priceCents)})`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminDeleteService(
  serviceId: string,
  actor: { uid: string; email: string }
): Promise<void> {
  const path = `services/${serviceId}`;
  try {
    await deleteDoc(doc(db, 'services', serviceId));
    await setDoc(doc(db, 'audit_logs', generateSafeId('log')), {
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: 'layanan_dihapus',
      targetType: 'service',
      targetId: serviceId,
      summary: `Menghapus layanan katalog ${serviceId}`,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminSeedDefaultCatalog(actor: { uid: string; email: string }): Promise<void> {
  const path = 'services';
  try {
    const batch = writeBatch(db);
    for (const svc of DEFAULT_SERVICES_CATALOG) {
      batch.set(doc(db, 'services', svc.id), {
        ...svc,
        updatedAt: serverTimestamp(),
      });
    }
    batch.set(doc(db, 'audit_logs', generateSafeId('log')), {
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: 'sinkronisasi_katalog',
      targetType: 'service',
      targetId: 'default_catalog',
      summary: `Menyinkronkan ${DEFAULT_SERVICES_CATALOG.length} layanan standar IDR ke basis data.`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchAllInquiriesAdmin(): Promise<InquiryRecord[]> {
  const path = 'inquiries';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        customerId: String(data.customerId ?? 'guest'),
        name: String(data.name ?? ''),
        email: String(data.email ?? ''),
        company: String(data.company ?? ''),
        phone: String(data.phone ?? ''),
        inquiryType: data.inquiryType as InquiryType,
        message: String(data.message ?? ''),
        status: data.status as InquiryRecord['status'],
        adminReply: String(data.adminReply ?? ''),
        createdAtMs: tsToMs(data.createdAt),
        updatedAtMs: tsToMs(data.updatedAt),
      };
    });
    list.sort((a, b) => b.createdAtMs - a.createdAtMs);
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminUpdateInquiry(
  inquiryId: string,
  status: InquiryRecord['status'],
  adminReply: string,
  actor: { uid: string; email: string }
): Promise<void> {
  const path = `inquiries/${inquiryId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'inquiries', inquiryId), {
      status,
      adminReply: adminReply.trim().slice(0, VALIDATION_LIMITS.inquiryMessageMax),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'audit_logs', generateSafeId('log')), {
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: `pesan_${status}`,
      targetType: 'inquiry',
      targetId: inquiryId,
      summary: `Memperbarui pesan pelanggan ${inquiryId} ke status ${status}`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchAdminMembers(): Promise<AdminMemberRecord[]> {
  const path = 'admins';
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid ?? d.id),
        email: String(data.email ?? ''),
        displayName: String(data.displayName ?? ''),
        role: data.role === 'super_admin' ? 'super_admin' : 'operator',
        createdAtMs: tsToMs(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function superAdminSaveMember(
  payload: { uid: string; email: string; displayName: string; role: 'super_admin' | 'operator' },
  actor: { uid: string; email: string }
): Promise<void> {
  const path = `admins/${payload.uid}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'admins', payload.uid), {
      uid: payload.uid.trim(),
      email: payload.email.trim().slice(0, VALIDATION_LIMITS.emailMax),
      displayName: payload.displayName.trim().slice(0, VALIDATION_LIMITS.nameMax),
      role: payload.role,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'audit_logs', generateSafeId('log')), {
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: 'admin_ditambahkan',
      targetType: 'admin',
      targetId: payload.uid,
      summary: `Memberikan akses ${payload.role} kepada ${payload.email}`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function superAdminRemoveMember(
  targetUid: string,
  actor: { uid: string; email: string }
): Promise<void> {
  const path = `admins/${targetUid}`;
  try {
    await deleteDoc(doc(db, 'admins', targetUid));
    await setDoc(doc(db, 'audit_logs', generateSafeId('log')), {
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: 'admin_dicabut',
      targetType: 'admin',
      targetId: targetUid,
      summary: `Mencabut hak akses admin untuk UID ${targetUid}`,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchAuditLogsAdmin(): Promise<AuditLogRecord[]> {
  const path = 'audit_logs';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        actorUid: String(data.actorUid ?? ''),
        actorEmail: String(data.actorEmail ?? ''),
        action: String(data.action ?? ''),
        targetType: data.targetType as AuditLogRecord['targetType'],
        targetId: String(data.targetId ?? ''),
        summary: String(data.summary ?? ''),
        createdAtMs: tsToMs(data.createdAt),
      };
    });
    list.sort((a, b) => b.createdAtMs - a.createdAtMs);
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface AdminCredentialPayload {
  username: string;
  salt: string;
  hash: string;
}

export async function fetchAdminCredentialRecord(): Promise<AdminCredentialPayload | null> {
  const path = 'admin_settings/credentials';
  try {
    const snap = await getDoc(doc(db, 'admin_settings', 'credentials'));
    if (!snap.exists()) return null;
    const data = snap.data();
    const username = String(data.username ?? '');
    const salt = String(data.salt ?? '');
    const hash = String(data.hash ?? '');
    if (!username || !salt || !hash) return null;
    return { username, salt, hash };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveAdminCredentialRecord(
  payload: AdminCredentialPayload,
  actorEmail: string
): Promise<void> {
  const path = 'admin_settings/credentials';
  try {
    await setDoc(doc(db, 'admin_settings', 'credentials'), {
      username: payload.username.trim().slice(0, VALIDATION_LIMITS.adminUsernameMax),
      salt: payload.salt,
      hash: payload.hash,
      updatedBy: actorEmail.slice(0, VALIDATION_LIMITS.emailMax),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

