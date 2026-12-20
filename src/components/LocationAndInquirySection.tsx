import { Clock, MapPin, Navigation } from 'lucide-react';
import { motion } from 'motion/react';
import { useState, type FormEvent } from 'react';
import {
  INQUIRY_TYPE_LABELS,
  INQUIRY_TYPES,
  VALIDATION_LIMITS,
  type InquiryType,
} from '../../shared/domain';
import { useAuth } from '../context/AuthContext';
import { getReadableErrorMessage } from '../lib/firestoreError';
import { submitInquiry } from '../lib/washoService';
import { EDITORIAL_EASE, MaskedTextReveal } from './MotionPrimitives';

const HUB_LOCATIONS = [
  {
    id: 'flagship',
    name: 'WASHŌ Atelier Utama Kemang',
    address: 'Jl. Kemang Raya No. 42, Suite 100',
    district: 'Kemang Selatan · Jakarta Selatan 12730',
    hours: 'Senin – Minggu · 08:00 – 20:00 WIB',
    phone: '+62 21 555-0148',
    coords: '6.2607° S, 106.8136° E',
    x: 52,
    y: 48,
  },
  {
    id: 'westside',
    name: 'Titik Drop WASHŌ Senopati',
    address: 'Jl. Senopati No. 118, Lantai Dasar',
    district: 'Kebayoran Baru · Jakarta Selatan 12110',
    hours: 'Setiap Hari · 07:00 – 21:00 WIB',
    phone: '+62 21 555-0192',
    coords: '6.2315° S, 106.8112° E',
    x: 24,
    y: 66,
  },
  {
    id: 'east-hub',
    name: 'Hub Linen WASHŌ Menteng',
    address: 'Jl. Teuku Umar No. 88, Area Taman',
    district: 'Menteng · Jakarta Pusat 10350',
    hours: 'Senin – Sabtu · 08:00 – 19:30 WIB',
    phone: '+62 21 555-0164',
    coords: '6.1912° S, 106.8358° E',
    x: 78,
    y: 34,
  },
];

export function LocationAndInquirySection() {
  const { user } = useAuth();
  const [selectedHubId, setSelectedHubId] = useState('flagship');
  const activeHub = HUB_LOCATIONS.find((h) => h.id === selectedHubId) ?? HUB_LOCATIONS[0];

  const [inqName, setInqName] = useState('');
  const [inqEmail, setInqEmail] = useState('');
  const [inqCompany, setInqCompany] = useState('');
  const [inqPhone, setInqPhone] = useState('');
  const [inqType, setInqType] = useState<InquiryType>('garment_care');
  const [inqMessage, setInqMessage] = useState('');
  const [inqSubmitting, setInqSubmitting] = useState(false);
  const [inqError, setInqError] = useState<string | null>(null);
  const [inqSuccessId, setInqSuccessId] = useState<string | null>(null);

  const handleInquirySubmit = async (e: FormEvent) => {
    e.preventDefault();
    setInqError(null);
    setInqSuccessId(null);

    const nameVal = (inqName || user?.displayName || '').trim();
    const emailVal = (inqEmail || user?.email || '').trim();
    if (nameVal.length < 2) {
      setInqError('Mohon masukkan nama lengkap Anda.');
      return;
    }
    if (!emailVal && !inqPhone.trim()) {
      setInqError('Mohon isi nomor WhatsApp atau email agar tim kami dapat menghubungi Anda.');
      return;
    }
    if (inqMessage.trim().length < VALIDATION_LIMITS.inquiryMessageMin) {
      setInqError('Mohon jelaskan kebutuhan pakaian atau pertanyaan Anda (minimal 10 karakter).');
      return;
    }

    setInqSubmitting(true);
    try {
      const actorId = user?.emailVerified ? user.uid : 'guest';
      const id = await submitInquiry(actorId, {
        name: nameVal,
        email: emailVal,
        company: inqCompany,
        phone: inqPhone,
        inquiryType: inqType,
        message: inqMessage,
      });
      setInqSuccessId(id);
      setInqMessage('');
      setInqCompany('');
    } catch (err) {
      setInqError(getReadableErrorMessage(err, 'Gagal mengirim pesan pertanyaan.'));
    } finally {
      setInqSubmitting(false);
    }
  };

  return (
    <section id="lokasi-kami" className="bg-[#F1F3F6] py-20 lg:py-28">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        {/* Top Row: Clean Architectural Map Composition + Official Address */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.65, ease: EDITORIAL_EASE }}
            className="lg:col-span-5 bg-white border border-[#DCE2EA] p-7 sm:p-9 flex flex-col justify-between gap-8"
          >
            <div className="space-y-4">
              <MaskedTextReveal>
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#42526E]">
                  06 · Lokasi Kami &amp; Titik Drop
                </p>
              </MaskedTextReveal>
              <MaskedTextReveal delay={0.08}>
                <h2
                  className="font-editorial font-semibold text-[#082452] leading-[1.08]"
                  style={{ fontSize: 'clamp(1.9rem, 3.2vw, 2.75rem)' }}
                >
                  Kunjungi atelier utama atau titik serah terima kami
                </h2>
              </MaskedTextReveal>
            </div>

            <div className="space-y-4 pt-4 border-t border-[#E4E8EE]">
              <div className="flex flex-wrap gap-2">
                {HUB_LOCATIONS.map((hub) => (
                  <button
                    key={hub.id}
                    type="button"
                    onClick={() => setSelectedHubId(hub.id)}
                    className={`px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] transition-colors cursor-pointer ${
                      selectedHubId === hub.id
                        ? 'bg-[#082452] text-white'
                        : 'bg-[#F1F3F6] text-[#42526E] hover:text-[#082452]'
                    }`}
                  >
                    {hub.id === 'flagship' ? 'Kemang' : hub.id === 'westside' ? 'Senopati' : 'Menteng'}
                  </button>
                ))}
              </div>

              <div className="space-y-2 pt-2">
                <p className="font-editorial text-xl font-semibold text-[#082452]">
                  {activeHub.name}
                </p>
                <p className="text-sm text-[#0A192F] flex items-start gap-2">
                  <MapPin className="w-4 h-4 text-[#082452] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    {activeHub.address}
                    <br />
                    <span className="text-[#42526E]">{activeHub.district}</span>
                  </span>
                </p>
                <p className="text-sm text-[#42526E] flex items-center gap-2 font-mono-nums">
                  <Clock className="w-4 h-4 text-[#082452] shrink-0" aria-hidden="true" />
                  <span>{activeHub.hours}</span>
                </p>
                <p className="text-xs font-mono-nums text-[#64748B] pt-1">
                  {activeHub.phone} · {activeHub.coords}
                </p>
              </div>
            </div>
          </motion.div>

          {/* Clean Architectural Vector Map Composition */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.7, delay: 0.1, ease: EDITORIAL_EASE }}
            className="lg:col-span-7 bg-white border border-[#DCE2EA] relative min-h-[340px] overflow-hidden flex flex-col justify-between"
          >
            <div className="px-6 py-4 border-b border-[#E4E8EE] flex items-center justify-between text-xs">
              <span className="font-semibold uppercase tracking-[0.14em] text-[#082452] flex items-center gap-2">
                <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Peta Area Layanan Atelier</span>
              </span>
              <span className="font-mono-nums text-[#42526E]">{activeHub.coords}</span>
            </div>

            <div className="relative flex-1 bg-[#F8FAFC]">
              <svg
                viewBox="0 0 800 420"
                className="w-full h-full min-h-[260px]"
                role="img"
                aria-label="Peta arsitektural atelier utama WASHŌ LAUNDRY dan titik serah terima"
              >
                <g stroke="#E2E8F0" strokeWidth="1.5">
                  <line x1="0" y1="90" x2="800" y2="90" />
                  <line x1="0" y1="180" x2="800" y2="180" />
                  <line x1="0" y1="270" x2="800" y2="270" />
                  <line x1="0" y1="350" x2="800" y2="350" />
                  <line x1="120" y1="0" x2="120" y2="420" />
                  <line x1="260" y1="0" x2="260" y2="420" />
                  <line x1="416" y1="0" x2="416" y2="420" />
                  <line x1="560" y1="0" x2="560" y2="420" />
                  <line x1="680" y1="0" x2="680" y2="420" />
                </g>

                <g stroke="#CBD5E1" strokeWidth="4">
                  <line x1="0" y1="202" x2="800" y2="202" />
                  <line x1="416" y1="0" x2="416" y2="420" />
                </g>

                <circle
                  cx="416"
                  cy="202"
                  r="145"
                  fill="rgba(8, 36, 82, 0.04)"
                  stroke="#082452"
                  strokeOpacity="0.22"
                  strokeDasharray="6 6"
                />

                <g fill="#64748B" fontSize="11" fontFamily="monospace">
                  <text x="24" y="194">JL. KEMANG RAYA</text>
                  <text x="426" y="42">KORIDOR SUDIRMAN</text>
                  <text x="585" y="262">JL. TEUKU UMAR</text>
                  <text x="140" y="340">JL. SENOPATI</text>
                </g>

                {HUB_LOCATIONS.map((hub) => {
                  const cx = (hub.x / 100) * 800;
                  const cy = (hub.y / 100) * 420;
                  const isSelected = hub.id === selectedHubId;
                  return (
                    <g
                      key={hub.id}
                      onClick={() => setSelectedHubId(hub.id)}
                      className="cursor-pointer"
                    >
                      {isSelected && (
                        <circle cx={cx} cy={cy} r="22" fill="rgba(8, 36, 82, 0.14)" />
                      )}
                      <circle
                        cx={cx}
                        cy={cy}
                        r={isSelected ? 10 : 7}
                        fill={isSelected ? '#082452' : '#FFFFFF'}
                        stroke="#082452"
                        strokeWidth="2.5"
                      />
                      <rect
                        x={cx + 14}
                        y={cy - 14}
                        width="162"
                        height="26"
                        fill={isSelected ? '#082452' : '#FFFFFF'}
                        stroke="#082452"
                        strokeOpacity={isSelected ? 1 : 0.35}
                      />
                      <text
                        x={cx + 22}
                        y={cy + 3}
                        fontSize="11"
                        fontWeight="600"
                        fill={isSelected ? '#FFFFFF' : '#082452'}
                      >
                        {hub.id === 'flagship'
                          ? 'WASHŌ Kemang'
                          : hub.id === 'westside'
                            ? 'Titik Senopati'
                            : 'Hub Menteng'}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </motion.div>
        </div>

        {/* Bottom Row: Direct Guest-Friendly Contact Form */}
        <motion.div
          id="hubungi-kami"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.65, ease: EDITORIAL_EASE }}
          className="bg-white border border-[#DCE2EA] p-7 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-10"
        >
          <div className="lg:col-span-5 space-y-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#42526E]">
              Hubungi Kami · Konsultasi Komersial &amp; Perawatan
            </p>
            <h3 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#082452] leading-tight">
              Kerja sama linen perhotelan &amp; konsultasi pakaian khusus
            </h3>
            <p className="text-sm text-[#42526E] leading-relaxed">
              Kirimkan jadwal pengangkutan linen rutin, kemitraan butik, atau pertanyaan perawatan
              bahan sensitif langsung ke tim kami tanpa perlu masuk akun.
            </p>
          </div>

          <form onSubmit={handleInquirySubmit} className="lg:col-span-7 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="inq-name" className="block text-xs font-semibold text-[#082452] mb-1">
                  Nama Lengkap
                </label>
                <input
                  id="inq-name"
                  type="text"
                  required
                  maxLength={VALIDATION_LIMITS.nameMax}
                  value={inqName}
                  onChange={(e) => setInqName(e.target.value)}
                  placeholder="Budi Santoso"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F1F3F6] border border-[#DCE2EA] text-[#082452] focus:outline-none focus:border-[#082452]"
                />
              </div>
              <div>
                <label htmlFor="inq-phone" className="block text-xs font-semibold text-[#082452] mb-1">
                  Nomor WhatsApp
                </label>
                <input
                  id="inq-phone"
                  type="tel"
                  required
                  maxLength={VALIDATION_LIMITS.phoneMax}
                  value={inqPhone}
                  onChange={(e) => setInqPhone(e.target.value)}
                  placeholder="0812 3456 7890"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F1F3F6] border border-[#DCE2EA] text-[#082452] focus:outline-none focus:border-[#082452]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="inq-type" className="block text-xs font-semibold text-[#082452] mb-1">
                  Jenis Pertanyaan
                </label>
                <select
                  id="inq-type"
                  value={inqType}
                  onChange={(e) => setInqType(e.target.value as InquiryType)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F1F3F6] border border-[#DCE2EA] text-[#082452] focus:outline-none focus:border-[#082452]"
                >
                  {INQUIRY_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {INQUIRY_TYPE_LABELS[t]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="inq-email" className="block text-xs font-semibold text-[#082452] mb-1">
                  Email (opsional)
                </label>
                <input
                  id="inq-email"
                  type="email"
                  maxLength={VALIDATION_LIMITS.emailMax}
                  value={inqEmail}
                  onChange={(e) => setInqEmail(e.target.value)}
                  placeholder="nama@domain.id"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F1F3F6] border border-[#DCE2EA] text-[#082452] focus:outline-none focus:border-[#082452]"
                />
              </div>
              <div>
                <label htmlFor="inq-company" className="block text-xs font-semibold text-[#082452] mb-1">
                  Perusahaan (opsional)
                </label>
                <input
                  id="inq-company"
                  type="text"
                  maxLength={VALIDATION_LIMITS.companyMax}
                  value={inqCompany}
                  onChange={(e) => setInqCompany(e.target.value)}
                  placeholder="Studio Kanso Jakarta"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F1F3F6] border border-[#DCE2EA] text-[#082452] focus:outline-none focus:border-[#082452]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="inq-message" className="block text-xs font-semibold text-[#082452] mb-1">
                Detail Perawatan Pakaian atau Pertanyaan
              </label>
              <textarea
                id="inq-message"
                rows={3}
                required
                maxLength={VALIDATION_LIMITS.inquiryMessageMax}
                value={inqMessage}
                onChange={(e) => setInqMessage(e.target.value)}
                placeholder="Ceritakan perkiraan volume linen mingguan, jadwal penjemputan, atau bahan pakaian yang memerlukan perhatian khusus..."
                className="w-full px-3.5 py-2.5 text-sm bg-[#F1F3F6] border border-[#DCE2EA] text-[#082452] focus:outline-none focus:border-[#082452]"
              />
            </div>

            {inqError && (
              <p className="text-xs text-[#991B1B]" role="alert">
                {inqError}
              </p>
            )}

            {inqSuccessId && (
              <div className="p-3 bg-[#ECFDF3] border border-[#ABEFC6] text-xs text-[#067647]">
                Pesan berhasil dikirim (<span className="font-mono-nums">{inqSuccessId}</span>).
                Tim kami akan segera menghubungi Anda melalui WhatsApp atau email.
              </div>
            )}

            <motion.button
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.99 }}
              type="submit"
              disabled={inqSubmitting}
              className="px-7 py-3 bg-[#082452] text-white text-xs font-semibold uppercase tracking-[0.12em] hover:bg-[#04142E] transition-colors cursor-pointer disabled:opacity-60"
            >
              {inqSubmitting ? 'Mengirim Pesan...' : 'Kirim Pesan'}
            </motion.button>
          </form>
        </motion.div>
      </div>
    </section>
  );
}
