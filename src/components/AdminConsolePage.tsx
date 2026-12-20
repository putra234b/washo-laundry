import {
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  CATEGORY_LABELS,
  formatCurrency,
  formatDateID,
  formatDateTimeID,
  FULFILLMENT_METHOD_LABELS,
  getJakartaDateInputString,
  INQUIRY_STATUS_LABELS,
  INQUIRY_TYPE_LABELS,
  ORDER_STATUS_META,
  ORDER_STATUSES,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUSES,
  SERVICE_CATEGORIES,
  VALIDATION_LIMITS,
  VALIDATION_PATTERNS,
  type CatalogService,
  type OrderStatus,
  type PaymentStatus,
  type ServiceCategory,
} from '../../shared/domain';
import { useAuth } from '../context/AuthContext';
import { getReadableErrorMessage } from '../lib/firestoreError';
import {
  adminDeleteService,
  adminSaveService,
  adminSeedDefaultCatalog,
  adminUpdateInquiry,
  adminUpdateOrder,
  fetchAdminMembers,
  fetchAllInquiriesAdmin,
  fetchAllOrdersAdmin,
  fetchAuditLogsAdmin,
  superAdminRemoveMember,
  superAdminSaveMember,
  type AdminMemberRecord,
  type AuditLogRecord,
  type InquiryRecord,
  type OrderRecord,
} from '../lib/washoService';
import { StatusIndicator } from './StatusIndicator';

interface AdminConsolePageProps {
  services: CatalogService[];
  catalogFromDb: boolean;
  onRefreshServices: () => Promise<void>;
}

type AdminSection = 'orders' | 'catalog' | 'inquiries' | 'team' | 'audit' | 'account';

export function AdminConsolePage({
  services,
  catalogFromDb,
  onRefreshServices,
}: AdminConsolePageProps) {
  const {
    user,
    authReady,
    isAdmin,
    isSuperAdmin,
    adminRole,
    authError,
    signInWithGoogle,
    signOutUser,
    adminSessionActive,
    adminUsername,
    adminConfigured,
    adminSource,
    adminStatusReady,
    bootstrapAdminCredentials,
    loginAdminWithCredentials,
    updateAdminCredentials,
  } = useAuth();

  const [section, setSection] = useState<AdminSection>('orders');

  // Form Masuk / Atur Username & Password Admin
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [credAuthError, setCredAuthError] = useState<string | null>(null);

  // Form Ubah Username & Password di dalam Dasbor
  const [currentPwdInput, setCurrentPwdInput] = useState('');
  const [newUsernameInput, setNewUsernameInput] = useState('');
  const [newPwdInput, setNewPwdInput] = useState('');
  const [confirmNewPwdInput, setConfirmNewPwdInput] = useState('');
  const [showAccountPasswords, setShowAccountPasswords] = useState(false);
  const [savingCredentials, setSavingCredentials] = useState(false);

  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [inquiries, setInquiries] = useState<InquiryRecord[]>([]);
  const [members, setMembers] = useState<AdminMemberRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Filter & modal Kelola Pesanan
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | OrderStatus>('all');
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [editStatus, setEditStatus] = useState<OrderStatus>('pesanan_diterima');
  const [editPaymentStatus, setEditPaymentStatus] = useState<PaymentStatus>('unpaid');
  const [editTotalIdr, setEditTotalIdr] = useState('0');
  const [editReadyAt, setEditReadyAt] = useState('');
  const [editInternalNotes, setEditInternalNotes] = useState('');
  const [editTimelineNote, setEditTimelineNote] = useState('');
  const [savingOrder, setSavingOrder] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Form kelola layanan & harga (IDR langsung)
  const [editingService, setEditingService] = useState<CatalogService | null>(null);
  const [svcId, setSvcId] = useState('');
  const [svcName, setSvcName] = useState('');
  const [svcCategory, setSvcCategory] = useState<ServiceCategory>('wash_fold');
  const [svcDescription, setSvcDescription] = useState('');
  const [svcUnitLabel, setSvcUnitLabel] = useState('per potong');
  const [svcPriceIdr, setSvcPriceIdr] = useState('15000');
  const [svcTurnaround, setSvcTurnaround] = useState('48');
  const [svcSortOrder, setSvcSortOrder] = useState('10');
  const [svcActive, setSvcActive] = useState(true);
  const [savingService, setSavingService] = useState(false);
  const [confirmDeleteSvcId, setConfirmDeleteSvcId] = useState<string | null>(null);

  // Editor pesan pelanggan
  const [replyDrafts, setReplyDrafts] = useState<
    Record<string, { status: InquiryRecord['status']; reply: string }>
  >({});
  const [savingInquiryId, setSavingInquiryId] = useState<string | null>(null);

  // Form tim & hak akses
  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminRole, setNewAdminRole] = useState<'operator' | 'super_admin'>('operator');
  const [savingMember, setSavingMember] = useState(false);

  const canAccessWorkspace = Boolean(user && isAdmin && adminSessionActive);

  useEffect(() => {
    if (adminUsername && !newUsernameInput) {
      setNewUsernameInput(adminUsername);
    }
  }, [adminUsername, newUsernameInput]);

  const loadAdminWorkspace = useCallback(async () => {
    if (!canAccessWorkspace) return;
    setLoading(true);
    setError(null);
    try {
      const [ordList, inqList, logList, memList] = await Promise.all([
        fetchAllOrdersAdmin(),
        fetchAllInquiriesAdmin(),
        fetchAuditLogsAdmin(),
        fetchAdminMembers(),
      ]);
      setOrders(ordList);
      setInquiries(inqList);
      setAuditLogs(logList);
      setMembers(memList);
      const drafts: Record<string, { status: InquiryRecord['status']; reply: string }> = {};
      for (const inq of inqList) {
        drafts[inq.id] = { status: inq.status, reply: inq.adminReply };
      }
      setReplyDrafts(drafts);
    } catch (err) {
      setError(getReadableErrorMessage(err, 'Gagal memuat data operasional dasbor.'));
    } finally {
      setLoading(false);
    }
  }, [canAccessWorkspace]);

  useEffect(() => {
    if (authReady && canAccessWorkspace) {
      void loadAdminWorkspace();
    }
  }, [authReady, canAccessWorkspace, loadAdminWorkspace]);

  useEffect(() => {
    if (!selectedOrder) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedOrder(null);
        setModalError(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedOrder]);

  const selectOrderForEdit = (ord: OrderRecord) => {
    setSelectedOrder(ord);
    setEditStatus(ord.status);
    setEditPaymentStatus(ord.paymentStatus);
    setEditTotalIdr(String(Math.round(ord.totalCents)));
    setEditReadyAt(ord.estimatedReadyAt || getJakartaDateInputString(2));
    setEditInternalNotes(ord.internalNotes || '');
    setEditTimelineNote('');
    setModalError(null);
    setFeedback(null);
  };

  const handleAdminCredentialSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setCredAuthError(null);

    const cleanUser = loginUsername.trim();
    if (!VALIDATION_PATTERNS.adminUsername.test(cleanUser)) {
      setCredAuthError(
        'Username harus 3–40 karakter (huruf, angka, titik, garis bawah, atau tanda hubung).'
      );
      return;
    }
    if (loginPassword.length < VALIDATION_LIMITS.adminPasswordMin) {
      setCredAuthError('Password minimal 6 karakter.');
      return;
    }

    if (!adminConfigured) {
      if (loginPassword !== confirmPassword) {
        setCredAuthError('Konfirmasi password tidak cocok.');
        return;
      }
    }

    setAuthSubmitting(true);
    try {
      if (!adminConfigured) {
        await bootstrapAdminCredentials(cleanUser, loginPassword);
      } else {
        await loginAdminWithCredentials(cleanUser, loginPassword);
      }
      setLoginPassword('');
      setConfirmPassword('');
    } catch (err) {
      setCredAuthError(
        err instanceof Error ? err.message : 'Gagal memverifikasi username dan password.'
      );
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleUpdateCredentialsSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);

    const cleanNewUser = newUsernameInput.trim();
    if (!VALIDATION_PATTERNS.adminUsername.test(cleanNewUser)) {
      setError(
        'Username baru harus 3–40 karakter (huruf, angka, titik, garis bawah, atau tanda hubung).'
      );
      return;
    }

    if (newPwdInput) {
      if (newPwdInput.length < VALIDATION_LIMITS.adminPasswordMin) {
        setError('Password baru minimal 6 karakter.');
        return;
      }
      if (newPwdInput !== confirmNewPwdInput) {
        setError('Konfirmasi password baru tidak sesuai.');
        return;
      }
    }

    setSavingCredentials(true);
    try {
      await updateAdminCredentials(currentPwdInput, cleanNewUser, newPwdInput);
      setCurrentPwdInput('');
      setNewPwdInput('');
      setConfirmNewPwdInput('');
      setFeedback(
        `Kredensial admin berhasil diperbarui. Username aktif sekarang: "${cleanNewUser}".`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui username dan password.');
    } finally {
      setSavingCredentials(false);
    }
  };

  if (!authReady || !adminStatusReady) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16">
        <div className="h-40 bg-white border border-[#DCE2EA] animate-pulse" />
      </div>
    );
  }

  // Gerbang 1: Masuk dengan Username & Password Admin (atau atur kredensial pertama kali)
  if (!adminSessionActive) {
    return (
      <section className="max-w-md mx-auto px-4 py-16 sm:py-20">
        <div className="bg-white border border-[#DCE2EA] p-6 sm:p-8 space-y-6">
          <div className="space-y-2 text-center">
            <div className="w-11 h-11 mx-auto bg-[#F1F3F6] border border-[#DCE2EA] flex items-center justify-center">
              <KeyRound className="w-5 h-5 text-[#082452]" aria-hidden="true" />
            </div>
            <h1 className="text-xl font-semibold text-[#082452]">
              {adminConfigured
                ? 'Masuk Dasbor Admin WASHŌ'
                : 'Atur Username & Password Admin'}
            </h1>
            <p className="text-xs text-[#42526E] leading-relaxed">
              {adminConfigured
                ? 'Masukkan username dan password admin untuk mengelola pesanan, harga layanan, dan laporan transaksi.'
                : 'Buat username dan password admin pertama Anda. Kredensial ini dapat diubah kapan saja dari dalam dasbor admin.'}
            </p>
          </div>

          <form onSubmit={handleAdminCredentialSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="admin-login-usn"
                className="block text-xs font-medium text-[#344054] mb-1"
              >
                Username Admin
              </label>
              <input
                id="admin-login-usn"
                type="text"
                required
                autoComplete="username"
                maxLength={VALIDATION_LIMITS.adminUsernameMax}
                value={loginUsername}
                onChange={(e) => setLoginUsername(e.target.value)}
                placeholder="mis. admin_washo"
                className="w-full px-3.5 py-2.5 text-sm bg-[#F1F3F6] border border-[#DCE2EA] text-[#082452] focus:outline-none focus:border-[#082452]"
              />
            </div>

            <div>
              <label
                htmlFor="admin-login-pw"
                className="block text-xs font-medium text-[#344054] mb-1"
              >
                Password Admin
              </label>
              <div className="relative">
                <input
                  id="admin-login-pw"
                  type={showLoginPassword ? 'text' : 'password'}
                  required
                  autoComplete={adminConfigured ? 'current-password' : 'new-password'}
                  maxLength={VALIDATION_LIMITS.adminPasswordMax}
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-[#F1F3F6] border border-[#DCE2EA] text-[#082452] focus:outline-none focus:border-[#082452]"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPassword((prev) => !prev)}
                  aria-label={showLoginPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#082452] cursor-pointer p-1"
                >
                  {showLoginPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {!adminConfigured && (
              <div>
                <label
                  htmlFor="admin-login-pw-confirm"
                  className="block text-xs font-medium text-[#344054] mb-1"
                >
                  Konfirmasi Password
                </label>
                <input
                  id="admin-login-pw-confirm"
                  type={showLoginPassword ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  maxLength={VALIDATION_LIMITS.adminPasswordMax}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ulangi password admin"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F1F3F6] border border-[#DCE2EA] text-[#082452] focus:outline-none focus:border-[#082452]"
                />
              </div>
            )}

            {credAuthError && (
              <p className="text-xs text-[#991B1B] bg-[#FEF3F2] border border-[#FECDCA] p-2.5" role="alert">
                {credAuthError}
              </p>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full py-3 bg-[#082452] text-white text-xs font-semibold uppercase tracking-[0.12em] hover:bg-[#04142E] transition-colors cursor-pointer disabled:opacity-60"
            >
              {authSubmitting
                ? 'Memverifikasi...'
                : adminConfigured
                  ? 'Masuk Dasbor Admin'
                  : 'Simpan & Masuk Dasbor'}
            </button>
          </form>

          <div className="pt-4 border-t border-[#E4E8EE] text-xs text-[#42526E] space-y-2">
            {user && isAdmin ? (
              <p className="flex items-center gap-1.5 text-[#166534] font-medium">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Sesi Google Admin terhubung ({user.email})</span>
              </p>
            ) : (
              <p>
                Catatan keamanan: Setelah masuk dengan username &amp; password, sistem juga
                memverifikasi akun Google Admin resmi untuk membuka data pesanan terenkripsi.
              </p>
            )}
          </div>
        </div>
      </section>
    );
  }

  // Gerbang 2: Verifikasi akun Google Admin resmi agar Firestore Rules mengizinkan akses PII pesanan
  if (!user) {
    return (
      <section className="max-w-xl mx-auto px-4 py-20 text-center">
        <div className="bg-white border border-[#DCE2EA] p-8 space-y-4">
          <Lock className="w-7 h-7 text-[#082452] mx-auto" />
          <h1 className="text-xl font-semibold text-[#082452]">
            Verifikasi Sesi Basis Data Admin
          </h1>
          <p className="text-sm text-[#42526E]">
            Username <span className="font-mono-nums font-semibold text-[#082452]">{adminUsername}</span>{' '}
            terverifikasi. Hubungkan akun Google admin terdaftar untuk membuka daftar pesanan
            pelanggan dan kelola status cucian.
          </p>
          {authError && (
            <p className="text-xs text-[#991B1B]" role="alert">
              {authError}
            </p>
          )}
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="px-6 py-3 bg-[#082452] text-white text-xs font-semibold uppercase tracking-[0.12em] hover:bg-[#04142E] cursor-pointer"
            >
              Hubungkan Google Admin
            </button>
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="px-4 py-3 bg-[#F1F3F6] text-[#082452] border border-[#DCE2EA] text-xs font-medium hover:bg-[#E4E8EE] cursor-pointer"
            >
              Ganti Akun
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (!isAdmin) {
    return (
      <section className="max-w-xl mx-auto px-4 py-20 text-center">
        <div className="bg-white border border-[#DCE2EA] p-8 space-y-4">
          <Lock className="w-7 h-7 text-[#991B1B] mx-auto" />
          <h1 className="text-xl font-semibold text-[#082452]">Akses Dibatasi</h1>
          <p className="text-sm text-[#42526E]">
            Akun Google <span className="font-mono-nums">{user.email}</span> tidak memiliki hak
            akses admin pada database. Hubungi Super Admin untuk mendaftarkan UID{' '}
            <span className="font-mono-nums text-[#082452]">{user.uid}</span> atau keluar dan
            masuk dengan akun Google admin resmi.
          </p>
          <button
            type="button"
            onClick={() => void signOutUser()}
            className="px-5 py-2.5 bg-[#082452] text-white text-xs font-semibold uppercase tracking-[0.1em] hover:bg-[#04142E] cursor-pointer"
          >
            Keluar &amp; Ganti Akun
          </button>
        </div>
      </section>
    );
  }

  const actor = { uid: user.uid, email: user.email || adminUsername || 'admin' };

  const activeOrderCount = orders.filter(
    (o) => o.status !== 'selesai' && o.status !== 'dibatalkan'
  ).length;
  const newOrderCount = orders.filter((o) => o.status === 'pesanan_diterima').length;
  const completedCount = orders.filter((o) => o.status === 'selesai').length;
  const nonCancelledOrders = orders.filter((o) => o.status !== 'dibatalkan');
  const totalPemasukanIdr = nonCancelledOrders.reduce((sum, o) => sum + o.totalCents, 0);
  const paidCount = nonCancelledOrders.filter((o) => o.paymentStatus === 'paid').length;
  const unpaidRevenueIdr = nonCancelledOrders
    .filter((o) => o.paymentStatus === 'unpaid')
    .reduce((sum, o) => sum + o.totalCents, 0);

  const filteredOrders = orders.filter((ord) => {
    if (orderStatusFilter !== 'all' && ord.status !== orderStatusFilter) return false;
    if (orderSearch.trim()) {
      const q = orderSearch.trim().toLowerCase();
      return (
        ord.orderCode.toLowerCase().includes(q) ||
        ord.customerName.toLowerCase().includes(q) ||
        ord.customerPhone.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleSaveOrderChanges = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;

    const parsedTotal = Math.round(Number(editTotalIdr));
    if (!Number.isFinite(parsedTotal) || parsedTotal < 0 || parsedTotal > 100000000) {
      setModalError('Masukkan total biaya dalam Rupiah yang valid (Rp0 – Rp100.000.000).');
      return;
    }

    setSavingOrder(true);
    setModalError(null);
    setError(null);
    setFeedback(null);
    try {
      await adminUpdateOrder(
        selectedOrder,
        {
          status: editStatus,
          paymentStatus: editPaymentStatus,
          totalCents: parsedTotal,
          estimatedReadyAt: editReadyAt,
          internalNotes: editInternalNotes,
          noteForTimeline: editTimelineNote,
        },
        actor
      );
      setFeedback(`Pesanan ${selectedOrder.orderCode} berhasil diperbarui.`);
      setSelectedOrder(null);
      await loadAdminWorkspace();
    } catch (err) {
      setModalError(getReadableErrorMessage(err, 'Gagal memperbarui status pesanan.'));
    } finally {
      setSavingOrder(false);
    }
  };

  const resetServiceForm = () => {
    setEditingService(null);
    setSvcId('');
    setSvcName('');
    setSvcCategory('wash_fold');
    setSvcDescription('');
    setSvcUnitLabel('per potong');
    setSvcPriceIdr('15000');
    setSvcTurnaround('48');
    setSvcSortOrder(String(services.length + 1));
    setSvcActive(true);
  };

  const populateServiceForm = (svc: CatalogService) => {
    setEditingService(svc);
    setSvcId(svc.id);
    setSvcName(svc.name);
    setSvcCategory(svc.category);
    setSvcDescription(svc.description);
    setSvcUnitLabel(svc.unitLabel);
    setSvcPriceIdr(String(Math.round(svc.priceCents)));
    setSvcTurnaround(String(svc.turnaroundHours));
    setSvcSortOrder(String(svc.sortOrder));
    setSvcActive(svc.active);
  };

  const handleSaveService = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);

    const cleanId = svcId.trim();
    if (!VALIDATION_PATTERNS.id.test(cleanId)) {
      setError('ID layanan hanya boleh berisi huruf, angka, tanda hubung (-), atau garis bawah (_).');
      return;
    }
    const priceIdr = Math.round(Number(svcPriceIdr));
    if (!Number.isFinite(priceIdr) || priceIdr < 500) {
      setError('Harga layanan minimal Rp500.');
      return;
    }

    setSavingService(true);
    try {
      await adminSaveService(
        {
          id: cleanId,
          name: svcName.trim(),
          category: svcCategory,
          description: svcDescription.trim(),
          unitLabel: svcUnitLabel.trim(),
          priceCents: priceIdr,
          turnaroundHours: Math.max(4, Math.min(240, Number(svcTurnaround) || 48)),
          active: svcActive,
          sortOrder: Math.max(0, Number(svcSortOrder) || 0),
        },
        !editingService,
        actor
      );
      setFeedback(`Layanan "${svcName.trim()}" berhasil disimpan (${formatCurrency(priceIdr)}).`);
      resetServiceForm();
      await Promise.all([onRefreshServices(), loadAdminWorkspace()]);
    } catch (err) {
      setError(getReadableErrorMessage(err, 'Gagal menyimpan data layanan.'));
    } finally {
      setSavingService(false);
    }
  };

  const handleSeedCatalog = async () => {
    setError(null);
    setFeedback(null);
    setSavingService(true);
    try {
      await adminSeedDefaultCatalog(actor);
      setFeedback('Katalog layanan & harga Rupiah bawaan berhasil disinkronkan ke database.');
      await Promise.all([onRefreshServices(), loadAdminWorkspace()]);
    } catch (err) {
      setError(getReadableErrorMessage(err, 'Gagal menyinkronkan katalog bawaan.'));
    } finally {
      setSavingService(false);
    }
  };

  const handleDeleteService = async (serviceId: string) => {
    setError(null);
    try {
      await adminDeleteService(serviceId, actor);
      setConfirmDeleteSvcId(null);
      setFeedback(`Layanan ${serviceId} berhasil dihapus.`);
      await Promise.all([onRefreshServices(), loadAdminWorkspace()]);
    } catch (err) {
      setError(getReadableErrorMessage(err, 'Gagal menghapus layanan.'));
    }
  };

  const handleSaveInquiry = async (inquiryId: string) => {
    const draft = replyDrafts[inquiryId];
    if (!draft) return;
    setSavingInquiryId(inquiryId);
    setError(null);
    try {
      await adminUpdateInquiry(inquiryId, draft.status, draft.reply, actor);
      setFeedback(`Pertanyaan ${inquiryId} berhasil diperbarui.`);
      await loadAdminWorkspace();
    } catch (err) {
      setError(getReadableErrorMessage(err, 'Gagal memperbarui balasan pertanyaan.'));
    } finally {
      setSavingInquiryId(null);
    }
  };

  const handleAddAdminMember = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    if (!VALIDATION_PATTERNS.id.test(newAdminUid.trim())) {
      setError('Masukkan UID pengguna Firebase yang valid.');
      return;
    }
    setSavingMember(true);
    try {
      await superAdminSaveMember(
        {
          uid: newAdminUid.trim(),
          email: newAdminEmail.trim(),
          displayName: newAdminName.trim(),
          role: newAdminRole,
        },
        actor
      );
      setNewAdminUid('');
      setNewAdminEmail('');
      setNewAdminName('');
      setFeedback('Hak akses operasional berhasil diberikan.');
      await loadAdminWorkspace();
    } catch (err) {
      setError(getReadableErrorMessage(err, 'Gagal menyimpan anggota tim.'));
    } finally {
      setSavingMember(false);
    }
  };

  const handleRemoveAdminMember = async (uid: string) => {
    setError(null);
    try {
      await superAdminRemoveMember(uid, actor);
      setFeedback(`Hak akses untuk ${uid} berhasil dicabut.`);
      await loadAdminWorkspace();
    } catch (err) {
      setError(getReadableErrorMessage(err, 'Gagal menghapus anggota tim.'));
    }
  };

  const handleExportBackup = () => {
    const snapshot = {
      exportedAt: new Date().toISOString(),
      exportedAtWib: formatDateTimeID(Date.now()),
      exportedBy: actor.email,
      currency: 'IDR',
      counts: {
        services: services.length,
        orders: orders.length,
        inquiries: inquiries.length,
        auditLogs: auditLogs.length,
      },
      totalPemasukanIdr,
      services,
      orders,
      inquiries,
      auditLogs,
    };
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `washo-laporan-${getJakartaDateInputString(0)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setFeedback('Cadangan laporan transaksi JSON berhasil diunduh.');
  };

  const navButtons: { id: AdminSection; label: string; show: boolean }[] = [
    { id: 'orders', label: `Kelola Pesanan (${orders.length})`, show: true },
    { id: 'catalog', label: `Kelola Layanan & Harga (${services.length})`, show: true },
    { id: 'inquiries', label: `Pesan Masuk (${inquiries.length})`, show: true },
    { id: 'team', label: `Tim & Akses (${members.length})`, show: isSuperAdmin },
    { id: 'audit', label: 'Laporan Transaksi & Audit', show: true },
    { id: 'account', label: 'Ubah Username & Password', show: true },
  ];

  const orderModal = selectedOrder
    ? createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-kelola-title"
          onClick={() => {
            setSelectedOrder(null);
            setModalError(null);
          }}
          className="fixed inset-0 z-[60] bg-[#04142E]/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
        >
          <form
            onSubmit={handleSaveOrderChanges}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-white border border-[#082452] p-5 sm:p-7 space-y-5 max-h-[92vh] overflow-y-auto shadow-xl"
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#E4E8EE] pb-3.5">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#42526E]">
                  Kelola Pesanan
                </p>
                <h2
                  id="modal-kelola-title"
                  className="text-lg font-semibold text-[#082452] font-mono-nums mt-0.5"
                >
                  {selectedOrder.orderCode} — {selectedOrder.customerName}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Tutup jendela kelola pesanan"
                onClick={() => {
                  setSelectedOrder(null);
                  setModalError(null);
                }}
                className="w-9 h-9 inline-flex items-center justify-center border border-[#DCE2EA] text-[#42526E] hover:bg-[#082452] hover:text-white transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs bg-[#F1F3F6] p-4 border border-[#DCE2EA]">
              <div className="space-y-1">
                <p className="font-semibold text-[#082452]">Kontak &amp; Alamat Pelanggan</p>
                <p className="text-[#42526E] font-mono-nums">
                  WhatsApp: {selectedOrder.customerPhone}
                </p>
                <p className="text-[#42526E]">
                  Serah Terima: {FULFILLMENT_METHOD_LABELS[selectedOrder.fulfillmentMethod]}
                </p>
                <p className="text-[#42526E]">
                  Alamat: {selectedOrder.pickupAddress || 'Antar sendiri ke atelier'}
                  {selectedOrder.postalCode ? ` (${selectedOrder.postalCode})` : ''}
                </p>
              </div>
              <div className="space-y-1">
                <p className="font-semibold text-[#082452]">Rincian Cucian &amp; Catatan</p>
                <p className="text-[#42526E]">{selectedOrder.itemsSummary}</p>
                <p className="text-[#42526E]">
                  Catatan Pelanggan: {selectedOrder.specialInstructions || 'Tidak ada'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="adm-ord-status" className="block text-xs font-medium text-[#344054] mb-1">
                  Status Pekerjaan (7 Tahap)
                </label>
                <select
                  id="adm-ord-status"
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as OrderStatus)}
                  className="w-full px-3 py-2.5 text-xs bg-[#F1F3F6] border border-[#DCE2EA] focus:outline-none focus:border-[#082452]"
                >
                  {ORDER_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {ORDER_STATUS_META[st].label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="adm-ord-total" className="block text-xs font-medium text-[#344054] mb-1">
                  Total Biaya (Rp)
                </label>
                <input
                  id="adm-ord-total"
                  type="number"
                  min="0"
                  max="100000000"
                  step="500"
                  required
                  value={editTotalIdr}
                  onChange={(e) => setEditTotalIdr(e.target.value)}
                  className="w-full px-3 py-2.5 text-xs font-mono-nums bg-[#F1F3F6] border border-[#DCE2EA] focus:outline-none focus:border-[#082452]"
                />
              </div>
              <div>
                <label htmlFor="adm-ord-pay" className="block text-xs font-medium text-[#344054] mb-1">
                  Status Pembayaran
                </label>
                <select
                  id="adm-ord-pay"
                  value={editPaymentStatus}
                  onChange={(e) => setEditPaymentStatus(e.target.value as PaymentStatus)}
                  className="w-full px-3 py-2.5 text-xs bg-[#F1F3F6] border border-[#DCE2EA] focus:outline-none focus:border-[#082452]"
                >
                  {PAYMENT_STATUSES.map((ps) => (
                    <option key={ps} value={ps}>
                      {PAYMENT_STATUS_LABELS[ps]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="adm-ord-ready" className="block text-xs font-medium text-[#344054] mb-1">
                  Estimasi Selesai
                </label>
                <input
                  id="adm-ord-ready"
                  type="date"
                  value={editReadyAt}
                  onChange={(e) => setEditReadyAt(e.target.value)}
                  className="w-full px-3 py-2.5 text-xs font-mono-nums bg-[#F1F3F6] border border-[#DCE2EA] focus:outline-none focus:border-[#082452]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="adm-ord-timeline" className="block text-xs font-medium text-[#344054] mb-1">
                  Catatan Status untuk Pelanggan (opsional)
                </label>
                <input
                  id="adm-ord-timeline"
                  type="text"
                  maxLength={200}
                  value={editTimelineNote}
                  onChange={(e) => setEditTimelineNote(e.target.value)}
                  placeholder="mis. Berat aktual 4,5 kg, sedang masuk mesin cuci"
                  className="w-full px-3 py-2 text-xs bg-[#F1F3F6] border border-[#DCE2EA]"
                />
              </div>
              <div>
                <label htmlFor="adm-ord-internal" className="block text-xs font-medium text-[#344054] mb-1">
                  Catatan Internal Operasional (privat)
                </label>
                <input
                  id="adm-ord-internal"
                  type="text"
                  maxLength={VALIDATION_LIMITS.internalNotesMax}
                  value={editInternalNotes}
                  onChange={(e) => setEditInternalNotes(e.target.value)}
                  placeholder="Rak #4B, pre-treatment noda kerah..."
                  className="w-full px-3 py-2 text-xs bg-[#F1F3F6] border border-[#DCE2EA]"
                />
              </div>
            </div>

            {modalError && (
              <p className="text-xs text-[#991B1B] bg-[#FEF3F2] border border-[#FECDCA] p-2.5" role="alert">
                {modalError}
              </p>
            )}

            <div className="flex flex-wrap justify-end gap-3 pt-2 border-t border-[#E4E8EE]">
              <button
                type="button"
                onClick={() => {
                  setSelectedOrder(null);
                  setModalError(null);
                }}
                className="px-4 py-2.5 text-xs font-medium text-[#42526E] border border-[#DCE2EA] hover:text-[#082452] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingOrder}
                className="px-5 py-2.5 bg-[#082452] text-white text-xs font-semibold uppercase tracking-[0.08em] hover:bg-[#04142E] cursor-pointer disabled:opacity-60"
              >
                {savingOrder ? 'Menyimpan Perubahan...' : 'Simpan & Perbarui Status'}
              </button>
            </div>
          </form>
        </div>,
        document.body
      )
    : null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {orderModal}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#DCE2EA]">
        <div>
          <p className="text-xs font-medium text-[#42526E]">
            Dasbor Admin &amp; Kasir · Username:{' '}
            <span className="font-mono-nums text-[#082452]">{adminUsername}</span> · Peran:{' '}
            {adminRole === 'super_admin' ? 'Super Admin' : 'Operator Kasir'}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-[#082452] mt-0.5">
            Dasbor Operasional WASHŌ LAUNDRY
          </h1>
        </div>

        <button
          type="button"
          onClick={() => void loadAdminWorkspace()}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#082452] bg-white border border-[#DCE2EA] hover:bg-[#F1F3F6] self-start cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Muat Ulang Data</span>
        </button>
      </div>

      {error && (
        <div className="mt-4 p-3.5 bg-[#FEF3F2] border border-[#FECDCA] text-xs text-[#991B1B]" role="alert">
          {error}
        </div>
      )}
      {feedback && (
        <div className="mt-4 p-3.5 bg-[#ECFDF3] border border-[#ABEFC6] text-xs text-[#067647]">
          {feedback}
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Sidebar Navigasi Dasbor */}
        <aside className="lg:col-span-3 bg-white border border-[#DCE2EA] p-2 space-y-1">
          {navButtons
            .filter((b) => b.show)
            .map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => {
                  setSection(btn.id);
                  setError(null);
                  setFeedback(null);
                }}
                className={`w-full text-left px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                  section === btn.id
                    ? 'bg-[#082452] text-white'
                    : 'text-[#42526E] hover:bg-[#F1F3F6] hover:text-[#082452]'
                }`}
              >
                {btn.label}
              </button>
            ))}
        </aside>

        {/* Konten Utama */}
        <main className="lg:col-span-9 space-y-6">
          {section === 'orders' && (
            <>
              {/* Ringkasan KPI */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="bg-white border border-[#DCE2EA] p-4">
                  <p className="text-xs text-[#64748B]">Pesanan Aktif</p>
                  <p className="text-2xl font-semibold text-[#082452] font-mono-nums mt-1">
                    {activeOrderCount}
                  </p>
                </div>
                <div className="bg-white border border-[#DCE2EA] p-4">
                  <p className="text-xs text-[#64748B]">Pesanan Diterima</p>
                  <p className="text-2xl font-semibold text-[#92400E] font-mono-nums mt-1">
                    {newOrderCount}
                  </p>
                </div>
                <div className="bg-white border border-[#DCE2EA] p-4">
                  <p className="text-xs text-[#64748B]">Pesanan Selesai</p>
                  <p className="text-2xl font-semibold text-[#166534] font-mono-nums mt-1">
                    {completedCount}
                  </p>
                </div>
                <div className="bg-white border border-[#DCE2EA] p-4">
                  <p className="text-xs text-[#64748B]">Total Pemasukan</p>
                  <p className="text-xl sm:text-2xl font-semibold text-[#082452] font-mono-nums mt-1">
                    {formatCurrency(totalPemasukanIdr)}
                  </p>
                </div>
              </div>

              {/* Filter Pencarian */}
              <div className="flex flex-col sm:flex-row gap-3 justify-between">
                <div className="relative flex-1 max-w-sm">
                  <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="Cari kode pesanan, nama, atau WhatsApp..."
                    className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-[#DCE2EA] focus:outline-none focus:border-[#082452]"
                  />
                </div>
                <select
                  value={orderStatusFilter}
                  onChange={(e) => setOrderStatusFilter(e.target.value as 'all' | OrderStatus)}
                  aria-label="Filter pesanan berdasarkan status"
                  className="px-3 py-2 text-xs bg-white border border-[#DCE2EA] focus:outline-none focus:border-[#082452]"
                >
                  <option value="all">Semua Status</option>
                  {ORDER_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {ORDER_STATUS_META[st].label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Tampilan Kartu Responsif untuk Ponsel (tidak terpotong scroll horizontal) */}
              <div className="md:hidden space-y-3">
                {filteredOrders.length === 0 ? (
                  <div className="bg-white border border-[#DCE2EA] p-8 text-center text-xs text-[#64748B]">
                    Tidak ada pesanan yang sesuai dengan pencarian atau filter.
                  </div>
                ) : (
                  filteredOrders.map((ord) => (
                    <div
                      key={ord.id}
                      className="bg-white border border-[#DCE2EA] p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-mono-nums text-sm font-semibold text-[#082452]">
                            {ord.orderCode}
                          </p>
                          <p className="text-xs font-medium text-[#082452] mt-0.5">
                            {ord.customerName} ·{' '}
                            <span className="font-mono-nums text-[#42526E]">
                              {ord.customerPhone}
                            </span>
                          </p>
                        </div>
                        <StatusIndicator status={ord.status} compact />
                      </div>

                      <div className="text-xs text-[#42526E] space-y-1">
                        <p className="line-clamp-2 text-[#082452]">{ord.itemsSummary}</p>
                        <p className="font-mono-nums">
                          {formatDateID(ord.pickupDate)} · {ord.pickupWindow} WIB ·{' '}
                          <strong className="text-[#082452]">
                            {formatCurrency(ord.totalCents)}
                          </strong>
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => selectOrderForEdit(ord)}
                        className="w-full py-2.5 px-4 bg-[#082452] text-white text-xs font-semibold uppercase tracking-[0.1em] hover:bg-[#04142E] transition-colors cursor-pointer"
                      >
                        Kelola Pesanan
                      </button>
                    </div>
                  ))
                )}
              </div>

              {/* Tabel Daftar Pesanan (Desktop) */}
              <div className="hidden md:block bg-white border border-[#DCE2EA] overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#DCE2EA] bg-[#F1F3F6] text-xs font-medium text-[#42526E]">
                        <th className="py-2.5 px-4">Kode Pesanan</th>
                        <th className="py-2.5 px-4">Pelanggan &amp; WhatsApp</th>
                        <th className="py-2.5 px-4">Layanan &amp; Jadwal</th>
                        <th className="py-2.5 px-4">Status Cucian</th>
                        <th className="py-2.5 px-4 text-right">Total Biaya (Rp)</th>
                        <th className="py-2.5 px-4 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4E8EE] text-xs">
                      {filteredOrders.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-10 text-center text-[#64748B]">
                            Tidak ada pesanan yang sesuai dengan pencarian atau filter.
                          </td>
                        </tr>
                      ) : (
                        filteredOrders.map((ord) => (
                          <tr
                            key={ord.id}
                            onClick={() => selectOrderForEdit(ord)}
                            className="hover:bg-[#F8FAFC] cursor-pointer"
                          >
                            <td className="py-2.5 px-4 font-mono-nums font-semibold text-[#082452] whitespace-nowrap">
                              {ord.orderCode}
                            </td>
                            <td className="py-2.5 px-4">
                              <p className="font-medium text-[#082452]">{ord.customerName}</p>
                              <p className="text-[#64748B] font-mono-nums">{ord.customerPhone}</p>
                            </td>
                            <td className="py-2.5 px-4">
                              <p className="text-[#082452] line-clamp-1">{ord.itemsSummary}</p>
                              <p className="text-[#64748B] font-mono-nums">
                                {formatDateID(ord.pickupDate)} · {ord.pickupWindow} WIB
                              </p>
                            </td>
                            <td className="py-2.5 px-4">
                              <StatusIndicator status={ord.status} compact />
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono-nums font-medium text-[#082452]">
                              {formatCurrency(ord.totalCents)}
                            </td>
                            <td className="py-2.5 px-4 text-right">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  selectOrderForEdit(ord);
                                }}
                                className="px-3 py-1.5 text-xs font-medium bg-[#082452] text-white hover:bg-[#04142E] transition-colors cursor-pointer whitespace-nowrap"
                              >
                                Kelola Pesanan
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {section === 'catalog' && (
            <div className="space-y-6">
              <div className="bg-white border border-[#DCE2EA] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-[#082452]">
                    {catalogFromDb
                      ? 'Kelola Layanan & Kelola Harga (IDR)'
                      : 'Inisialisasi Katalog Layanan & Harga Rupiah'}
                  </p>
                  <p className="text-xs text-[#42526E] mt-0.5">
                    {catalogFromDb
                      ? 'Ubah tarif Rupiah atau rincian layanan secara langsung, atau sinkronkan ulang 8 layanan standar Rupiah.'
                      : 'Katalog saat ini menggunakan daftar standar bawaan. Sinkronkan ke database agar perubahan harga tampil untuk semua pengunjung.'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={savingService}
                  onClick={() => void handleSeedCatalog()}
                  className="px-4 py-2 bg-[#082452] text-white text-xs font-medium hover:bg-[#04142E] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                >
                  Sinkronkan Katalog Bawaan (IDR)
                </button>
              </div>

              <div className="bg-white border border-[#DCE2EA] overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#DCE2EA] bg-[#F1F3F6] text-xs font-medium text-[#42526E]">
                        <th className="py-2.5 px-4">Layanan</th>
                        <th className="py-2.5 px-4">Kategori</th>
                        <th className="py-2.5 px-4">Satuan</th>
                        <th className="py-2.5 px-4 text-right">Harga Layanan</th>
                        <th className="py-2.5 px-4 text-right">Durasi</th>
                        <th className="py-2.5 px-4">Status</th>
                        <th className="py-2.5 px-4 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4E8EE] text-xs">
                      {services.map((svc) => (
                        <tr key={svc.id} className="hover:bg-[#F8FAFC]">
                          <td className="py-2.5 px-4 font-medium text-[#082452]">{svc.name}</td>
                          <td className="py-2.5 px-4 text-[#42526E]">{CATEGORY_LABELS[svc.category]}</td>
                          <td className="py-2.5 px-4 text-[#42526E]">{svc.unitLabel}</td>
                          <td className="py-2.5 px-4 text-right font-mono-nums font-semibold text-[#082452]">
                            {formatCurrency(svc.priceCents)}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono-nums">{svc.turnaroundHours} Jam</td>
                          <td className="py-2.5 px-4">
                            <span className={svc.active ? 'text-[#166534] font-medium' : 'text-[#64748B]'}>
                              {svc.active ? 'Aktif' : 'Disembunyikan'}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-right space-x-2">
                            <button
                              type="button"
                              onClick={() => populateServiceForm(svc)}
                              className="text-[#082452] font-medium hover:underline cursor-pointer"
                            >
                              Ubah
                            </button>
                            {confirmDeleteSvcId === svc.id ? (
                              <button
                                type="button"
                                onClick={() => void handleDeleteService(svc.id)}
                                className="text-[#991B1B] font-semibold hover:underline cursor-pointer"
                              >
                                Hapus Permanen
                              </button>
                            ) : (
                              <button
                                type="button"
                                aria-label={`Hapus ${svc.name}`}
                                onClick={() => setConfirmDeleteSvcId(svc.id)}
                                className="text-[#64748B] hover:text-[#991B1B] cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5 inline" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <form onSubmit={handleSaveService} className="bg-white border border-[#DCE2EA] p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-[#082452]">
                    {editingService ? `Ubah Layanan & Harga: ${editingService.name}` : 'Tambah Layanan Baru'}
                  </h2>
                  {editingService && (
                    <button
                      type="button"
                      onClick={resetServiceForm}
                      className="text-xs text-[#42526E] hover:text-[#082452] cursor-pointer"
                    >
                      Buat Layanan Baru
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label htmlFor="svc-id" className="block text-xs font-medium text-[#344054] mb-1">
                      ID Slug Layanan
                    </label>
                    <input
                      id="svc-id"
                      type="text"
                      required
                      disabled={Boolean(editingService)}
                      value={svcId}
                      onChange={(e) => setSvcId(e.target.value)}
                      placeholder="dry-clean-kebaya"
                      className="w-full px-3 py-2 text-xs font-mono-nums bg-[#F1F3F6] border border-[#DCE2EA] disabled:opacity-60"
                    />
                  </div>
                  <div>
                    <label htmlFor="svc-name" className="block text-xs font-medium text-[#344054] mb-1">
                      Nama Layanan
                    </label>
                    <input
                      id="svc-name"
                      type="text"
                      required
                      maxLength={VALIDATION_LIMITS.serviceNameMax}
                      value={svcName}
                      onChange={(e) => setSvcName(e.target.value)}
                      placeholder="Dry Clean Mantel Wol"
                      className="w-full px-3 py-2 text-xs bg-[#F1F3F6] border border-[#DCE2EA]"
                    />
                  </div>
                  <div>
                    <label htmlFor="svc-cat" className="block text-xs font-medium text-[#344054] mb-1">
                      Kategori
                    </label>
                    <select
                      id="svc-cat"
                      value={svcCategory}
                      onChange={(e) => setSvcCategory(e.target.value as ServiceCategory)}
                      className="w-full px-3 py-2 text-xs bg-[#F1F3F6] border border-[#DCE2EA]"
                    >
                      {SERVICE_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {CATEGORY_LABELS[cat]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="svc-desc" className="block text-xs font-medium text-[#344054] mb-1">
                    Deskripsi Perawatan
                  </label>
                  <input
                    id="svc-desc"
                    type="text"
                    required
                    minLength={10}
                    maxLength={VALIDATION_LIMITS.serviceDescMax}
                    value={svcDescription}
                    onChange={(e) => setSvcDescription(e.target.value)}
                    placeholder="Jelaskan standar pencucian, pengeringan, dan finishing pakaian..."
                    className="w-full px-3 py-2 text-xs bg-[#F1F3F6] border border-[#DCE2EA]"
                  />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div>
                    <label htmlFor="svc-unit" className="block text-xs font-medium text-[#344054] mb-1">
                      Label Satuan
                    </label>
                    <input
                      id="svc-unit"
                      type="text"
                      required
                      maxLength={VALIDATION_LIMITS.serviceUnitMax}
                      value={svcUnitLabel}
                      onChange={(e) => setSvcUnitLabel(e.target.value)}
                      placeholder="per potong"
                      className="w-full px-3 py-2 text-xs bg-[#F1F3F6] border border-[#DCE2EA]"
                    />
                  </div>
                  <div>
                    <label htmlFor="svc-price" className="block text-xs font-medium text-[#344054] mb-1">
                      Harga Layanan (Rp)
                    </label>
                    <input
                      id="svc-price"
                      type="number"
                      step="500"
                      min="500"
                      required
                      value={svcPriceIdr}
                      onChange={(e) => setSvcPriceIdr(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono-nums bg-[#F1F3F6] border border-[#DCE2EA]"
                    />
                  </div>
                  <div>
                    <label htmlFor="svc-hours" className="block text-xs font-medium text-[#344054] mb-1">
                      Durasi (Jam)
                    </label>
                    <input
                      id="svc-hours"
                      type="number"
                      min="4"
                      max="240"
                      required
                      value={svcTurnaround}
                      onChange={(e) => setSvcTurnaround(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono-nums bg-[#F1F3F6] border border-[#DCE2EA]"
                    />
                  </div>
                  <div>
                    <label htmlFor="svc-sort" className="block text-xs font-medium text-[#344054] mb-1">
                      Urutan Tampil
                    </label>
                    <input
                      id="svc-sort"
                      type="number"
                      min="0"
                      max="1000"
                      required
                      value={svcSortOrder}
                      onChange={(e) => setSvcSortOrder(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono-nums bg-[#F1F3F6] border border-[#DCE2EA]"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2">
                  <label className="flex items-center gap-2 text-xs text-[#344054] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={svcActive}
                      onChange={(e) => setSvcActive(e.target.checked)}
                    />
                    <span>Tampilkan dan aktifkan untuk pemesanan pelanggan</span>
                  </label>

                  <button
                    type="submit"
                    disabled={savingService}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#082452] text-white text-xs font-medium hover:bg-[#04142E] cursor-pointer disabled:opacity-60"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>
                      {savingService
                        ? 'Menyimpan...'
                        : editingService
                          ? 'Simpan Perubahan Harga'
                          : 'Tambah Layanan'}
                    </span>
                  </button>
                </div>
              </form>
            </div>
          )}

          {section === 'inquiries' && (
            <div className="space-y-4">
              <div className="bg-white border border-[#DCE2EA] p-5">
                <h2 className="text-base font-semibold text-[#082452]">
                  Pesan Masuk &amp; Pertanyaan Pelanggan
                </h2>
                <p className="text-xs text-[#42526E] mt-1">
                  Tindak lanjuti permintaan kerja sama komersial dan konsultasi perawatan pakaian dari pelanggan.
                </p>
              </div>

              {inquiries.length === 0 ? (
                <div className="bg-white border border-[#DCE2EA] p-10 text-center text-sm text-[#64748B]">
                  Belum ada pesan pelanggan yang masuk.
                </div>
              ) : (
                inquiries.map((inq) => {
                  const draft = replyDrafts[inq.id] ?? { status: inq.status, reply: inq.adminReply };
                  return (
                    <div key={inq.id} className="bg-white border border-[#DCE2EA] p-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
                        <span>
                          <strong className="text-[#082452]">{inq.name}</strong>
                          {inq.phone ? ` · ${inq.phone}` : ''}
                          {inq.email ? ` (${inq.email})` : ''} · {INQUIRY_TYPE_LABELS[inq.inquiryType]}
                          {inq.company ? ` · ${inq.company}` : ''}
                        </span>
                        <span className="font-mono-nums">{formatDateTimeID(inq.createdAtMs)}</span>
                      </div>

                      <p className="text-sm text-[#082452]">{inq.message}</p>

                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-start pt-2 border-t border-[#E4E8EE]">
                        <select
                          value={draft.status}
                          onChange={(e) =>
                            setReplyDrafts((prev) => ({
                              ...prev,
                              [inq.id]: { ...draft, status: e.target.value as InquiryRecord['status'] },
                            }))
                          }
                          className="px-3 py-2 text-xs bg-[#F1F3F6] border border-[#DCE2EA]"
                        >
                          <option value="new">{INQUIRY_STATUS_LABELS.new}</option>
                          <option value="in_review">{INQUIRY_STATUS_LABELS.in_review}</option>
                          <option value="resolved">{INQUIRY_STATUS_LABELS.resolved}</option>
                        </select>
                        <input
                          type="text"
                          value={draft.reply}
                          maxLength={VALIDATION_LIMITS.inquiryMessageMax}
                          onChange={(e) =>
                            setReplyDrafts((prev) => ({
                              ...prev,
                              [inq.id]: { ...draft, reply: e.target.value },
                            }))
                          }
                          placeholder="Catatan tindak lanjut WhatsApp / internal..."
                          className="sm:col-span-2 px-3 py-2 text-xs bg-[#F1F3F6] border border-[#DCE2EA]"
                        />
                        <button
                          type="button"
                          disabled={savingInquiryId === inq.id}
                          onClick={() => void handleSaveInquiry(inq.id)}
                          className="px-4 py-2 bg-[#082452] text-white text-xs font-medium hover:bg-[#04142E] cursor-pointer disabled:opacity-60"
                        >
                          {savingInquiryId === inq.id ? 'Menyimpan...' : 'Simpan Catatan'}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {section === 'team' && isSuperAdmin && (
            <div className="space-y-6">
              <div className="bg-white border border-[#DCE2EA] p-5 space-y-3">
                <h2 className="text-base font-semibold text-[#082452]">Daftar Staf Resmi</h2>
                <p className="text-xs text-[#42526E]">
                  Akun Super Admin utama (<span className="font-mono-nums">{user.email}</span>) selalu memiliki
                  hak akses penuh. Tambahkan operator kasir menggunakan UID Firebase.
                </p>

                <div className="divide-y divide-[#E4E8EE] border-t border-[#E4E8EE]">
                  {members.length === 0 ? (
                    <p className="py-4 text-xs text-[#64748B]">Belum ada staf tambahan terdaftar.</p>
                  ) : (
                    members.map((m) => (
                      <div key={m.uid} className="py-3 flex items-center justify-between gap-4 text-xs">
                        <div>
                          <p className="font-medium text-[#082452]">
                            {m.displayName} ({m.email})
                          </p>
                          <p className="text-[#64748B] font-mono-nums">
                            UID: {m.uid} · Peran: {m.role === 'super_admin' ? 'Super Admin' : 'Operator Kasir'}
                          </p>
                        </div>
                        {m.uid !== user.uid && (
                          <button
                            type="button"
                            onClick={() => void handleRemoveAdminMember(m.uid)}
                            className="text-[#991B1B] font-medium hover:underline cursor-pointer"
                          >
                            Cabut Akses
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>

              <form onSubmit={handleAddAdminMember} className="bg-white border border-[#DCE2EA] p-6 space-y-4">
                <h3 className="text-sm font-semibold text-[#082452]">Berikan Akses Operasional</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="adm-uid" className="block text-xs font-medium text-[#344054] mb-1">
                      UID Pengguna Firebase
                    </label>
                    <input
                      id="adm-uid"
                      type="text"
                      required
                      value={newAdminUid}
                      onChange={(e) => setNewAdminUid(e.target.value)}
                      placeholder="UID Pengguna"
                      className="w-full px-3 py-2 text-xs font-mono-nums bg-[#F1F3F6] border border-[#DCE2EA]"
                    />
                  </div>
                  <div>
                    <label htmlFor="adm-email" className="block text-xs font-medium text-[#344054] mb-1">
                      Email Staf
                    </label>
                    <input
                      id="adm-email"
                      type="email"
                      required
                      value={newAdminEmail}
                      onChange={(e) => setNewAdminEmail(e.target.value)}
                      placeholder="kasir@washolaundry.com"
                      className="w-full px-3 py-2 text-xs bg-[#F1F3F6] border border-[#DCE2EA]"
                    />
                  </div>
                  <div>
                    <label htmlFor="adm-name" className="block text-xs font-medium text-[#344054] mb-1">
                      Nama Staf
                    </label>
                    <input
                      id="adm-name"
                      type="text"
                      required
                      value={newAdminName}
                      onChange={(e) => setNewAdminName(e.target.value)}
                      placeholder="Kepala Operasional"
                      className="w-full px-3 py-2 text-xs bg-[#F1F3F6] border border-[#DCE2EA]"
                    />
                  </div>
                  <div>
                    <label htmlFor="adm-role" className="block text-xs font-medium text-[#344054] mb-1">
                      Peran Akses
                    </label>
                    <select
                      id="adm-role"
                      value={newAdminRole}
                      onChange={(e) => setNewAdminRole(e.target.value as 'operator' | 'super_admin')}
                      className="w-full px-3 py-2 text-xs bg-[#F1F3F6] border border-[#DCE2EA]"
                    >
                      <option value="operator">Operator Kasir (Pesanan, Layanan, Pelanggan)</option>
                      <option value="super_admin">Super Admin (Penuh + Kelola Tim)</option>
                    </select>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={savingMember}
                  className="px-4 py-2 bg-[#082452] text-white text-xs font-medium hover:bg-[#04142E] cursor-pointer"
                >
                  {savingMember ? 'Menyimpan...' : 'Berikan Akses Staf'}
                </button>
              </form>
            </div>
          )}

          {section === 'audit' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white border border-[#DCE2EA] p-4">
                  <p className="text-xs text-[#64748B]">Total Pemasukan</p>
                  <p className="text-2xl font-semibold text-[#082452] font-mono-nums mt-1">
                    {formatCurrency(totalPemasukanIdr)}
                  </p>
                </div>
                <div className="bg-white border border-[#DCE2EA] p-4">
                  <p className="text-xs text-[#64748B]">Transaksi Lunas</p>
                  <p className="text-2xl font-semibold text-[#166534] font-mono-nums mt-1">
                    {paidCount} / {nonCancelledOrders.length}
                  </p>
                </div>
                <div className="bg-white border border-[#DCE2EA] p-4">
                  <p className="text-xs text-[#64748B]">Tagihan Belum Lunas</p>
                  <p className="text-2xl font-semibold text-[#92400E] font-mono-nums mt-1">
                    {formatCurrency(unpaidRevenueIdr)}
                  </p>
                </div>
              </div>

              <div className="bg-white border border-[#DCE2EA] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold text-[#082452]">
                    Laporan Transaksi &amp; Cadangan Data
                  </h2>
                  <p className="text-xs text-[#42526E] mt-1">
                    Unduh arsip JSON lengkap berisi seluruh transaksi Rupiah, daftar layanan, pesan
                    pelanggan, dan catatan audit untuk pembukuan bisnis.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleExportBackup}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#082452] text-white text-xs font-medium hover:bg-[#04142E] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Unduh Cadangan JSON</span>
                </button>
              </div>

              <div className="bg-white border border-[#DCE2EA] overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#DCE2EA] bg-[#F1F3F6]">
                  <h3 className="text-xs font-semibold text-[#082452]">Buku Laporan Transaksi</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#DCE2EA] text-xs font-medium text-[#42526E]">
                        <th className="py-2.5 px-4">Tanggal</th>
                        <th className="py-2.5 px-4">Kode</th>
                        <th className="py-2.5 px-4">Pelanggan</th>
                        <th className="py-2.5 px-4">Pembayaran</th>
                        <th className="py-2.5 px-4 text-right">Nominal (Rp)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4E8EE] text-xs">
                      {nonCancelledOrders.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-8 text-center text-[#64748B]">
                            Belum ada transaksi tercatat.
                          </td>
                        </tr>
                      ) : (
                        nonCancelledOrders.slice(0, 30).map((ord) => (
                          <tr key={ord.id} className="hover:bg-[#F8FAFC]">
                            <td className="py-2.5 px-4 font-mono-nums text-[#64748B] whitespace-nowrap">
                              {formatDateID(ord.pickupDate)}
                            </td>
                            <td className="py-2.5 px-4 font-mono-nums font-medium text-[#082452]">
                              {ord.orderCode}
                            </td>
                            <td className="py-2.5 px-4 text-[#082452]">{ord.customerName}</td>
                            <td className="py-2.5 px-4 text-[#42526E]">
                              {PAYMENT_METHOD_LABELS[ord.paymentMethod]} ·{' '}
                              {PAYMENT_STATUS_LABELS[ord.paymentStatus]}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono-nums font-semibold text-[#082452]">
                              {formatCurrency(ord.totalCents)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="bg-white border border-[#DCE2EA] overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#DCE2EA] bg-[#F1F3F6]">
                  <h3 className="text-xs font-semibold text-[#082452]">Catatan Audit Operasional</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#DCE2EA] text-xs font-medium text-[#42526E]">
                        <th className="py-2.5 px-4">Waktu (WIB)</th>
                        <th className="py-2.5 px-4">Petugas</th>
                        <th className="py-2.5 px-4">Aksi</th>
                        <th className="py-2.5 px-4">Ringkasan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4E8EE] text-xs">
                      {auditLogs.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="py-8 text-center text-[#64748B]">
                            Belum ada perubahan administratif yang tercatat.
                          </td>
                        </tr>
                      ) : (
                        auditLogs.map((log) => (
                          <tr key={log.id} className="hover:bg-[#F8FAFC]">
                            <td className="py-2.5 px-4 font-mono-nums text-[#64748B] whitespace-nowrap">
                              {formatDateTimeID(log.createdAtMs)}
                            </td>
                            <td className="py-2.5 px-4 text-[#082452]">{log.actorEmail}</td>
                            <td className="py-2.5 px-4 font-mono-nums text-[#082452]">{log.action}</td>
                            <td className="py-2.5 px-4 text-[#42526E]">{log.summary}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {section === 'account' && (
            <div className="space-y-6">
              <div className="bg-white border border-[#DCE2EA] p-6 space-y-2">
                <h2 className="text-base font-semibold text-[#082452]">
                  Ubah Username &amp; Password Admin
                </h2>
                <p className="text-xs text-[#42526E]">
                  Username aktif saat ini:{' '}
                  <strong className="font-mono-nums text-[#082452]">{adminUsername}</strong> · Akun
                  Google terhubung:{' '}
                  <span className="font-mono-nums text-[#082452]">{user.email}</span>
                </p>
                {adminSource === 'env' && (
                  <p className="text-xs text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] p-3 mt-2">
                    Variabel lingkungan server <code>ADMIN_USERNAME</code> dan{' '}
                    <code>ADMIN_PASSWORD</code> sedang aktif di Secrets dan mengunci kredensial
                    dasbor. Kosongkan keduanya di Secrets jika ingin mengubah username &amp; password
                    langsung dari halaman ini.
                  </p>
                )}
              </div>

              <form
                onSubmit={handleUpdateCredentialsSubmit}
                className="bg-white border border-[#DCE2EA] p-6 space-y-4"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="acc-current-pw"
                      className="block text-xs font-medium text-[#344054] mb-1"
                    >
                      Password Saat Ini (wajib untuk konfirmasi)
                    </label>
                    <input
                      id="acc-current-pw"
                      type={showAccountPasswords ? 'text' : 'password'}
                      required
                      disabled={adminSource === 'env'}
                      autoComplete="current-password"
                      value={currentPwdInput}
                      onChange={(e) => setCurrentPwdInput(e.target.value)}
                      placeholder="Masukkan password saat ini"
                      className="w-full px-3 py-2.5 text-xs bg-[#F1F3F6] border border-[#DCE2EA] disabled:opacity-60"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="acc-new-usn"
                      className="block text-xs font-medium text-[#344054] mb-1"
                    >
                      Username Baru
                    </label>
                    <input
                      id="acc-new-usn"
                      type="text"
                      required
                      disabled={adminSource === 'env'}
                      maxLength={VALIDATION_LIMITS.adminUsernameMax}
                      value={newUsernameInput}
                      onChange={(e) => setNewUsernameInput(e.target.value)}
                      placeholder="mis. kasir_washo"
                      className="w-full px-3 py-2.5 text-xs font-mono-nums bg-[#F1F3F6] border border-[#DCE2EA] disabled:opacity-60"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="acc-new-pw"
                      className="block text-xs font-medium text-[#344054] mb-1"
                    >
                      Password Baru (kosongkan jika tidak ganti password)
                    </label>
                    <input
                      id="acc-new-pw"
                      type={showAccountPasswords ? 'text' : 'password'}
                      disabled={adminSource === 'env'}
                      autoComplete="new-password"
                      maxLength={VALIDATION_LIMITS.adminPasswordMax}
                      value={newPwdInput}
                      onChange={(e) => setNewPwdInput(e.target.value)}
                      placeholder="Minimal 6 karakter"
                      className="w-full px-3 py-2.5 text-xs bg-[#F1F3F6] border border-[#DCE2EA] disabled:opacity-60"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="acc-confirm-pw"
                      className="block text-xs font-medium text-[#344054] mb-1"
                    >
                      Konfirmasi Password Baru
                    </label>
                    <input
                      id="acc-confirm-pw"
                      type={showAccountPasswords ? 'text' : 'password'}
                      disabled={adminSource === 'env'}
                      autoComplete="new-password"
                      maxLength={VALIDATION_LIMITS.adminPasswordMax}
                      value={confirmNewPwdInput}
                      onChange={(e) => setConfirmNewPwdInput(e.target.value)}
                      placeholder="Ulangi password baru"
                      className="w-full px-3 py-2.5 text-xs bg-[#F1F3F6] border border-[#DCE2EA] disabled:opacity-60"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <label className="inline-flex items-center gap-2 text-xs text-[#42526E] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showAccountPasswords}
                      onChange={(e) => setShowAccountPasswords(e.target.checked)}
                    />
                    <span>Tampilkan karakter password</span>
                  </label>

                  <button
                    type="submit"
                    disabled={savingCredentials || adminSource === 'env'}
                    className="px-5 py-2.5 bg-[#082452] text-white text-xs font-semibold uppercase tracking-[0.08em] hover:bg-[#04142E] cursor-pointer disabled:opacity-50"
                  >
                    {savingCredentials ? 'Menyimpan...' : 'Simpan Username & Password Baru'}
                  </button>
                </div>
              </form>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
