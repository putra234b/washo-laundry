import { AnimatePresence, motion, useScroll, useSpring, useTransform } from 'motion/react';
import { ArrowRight, Expand, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { PICKUP_WINDOWS, type PickupWindow } from '../../shared/domain';
import { EDITORIAL_EASE, ImageClipReveal, MaskedTextReveal } from './MotionPrimitives';

interface ProcessAndGallerySectionProps {
  onSelectWindowAndBook: (windowSlot: PickupWindow) => void;
}

const PROCESS_STEPS = [
  {
    num: '01',
    title: 'Pencatatan & Segel di Tempat',
    detail:
      'Setiap bundel cucian dihitung, disegel rapi, dan dipasangkan dengan kode pesanan WASHŌ unik untuk dipantau di halaman Lacak Pesanan menggunakan nomor WhatsApp Anda.',
  },
  {
    num: '02',
    title: 'Pemilahan Serat & Ketahanan Warna',
    detail:
      'Pakaian dipilah berdasarkan bobot serat, ketahanan warna, dan jenis noda sebelum masuk ke pencucian botani lembut atau pelarut hidrokarbon bebas bau.',
  },
  {
    num: '03',
    title: 'Setrika Uap Presisi & Pemeriksaan Cahaya Alami',
    detail:
      'Kemeja, jas, dan linen halus disetrika di atas cetakan uap ergonomis lalu diperiksa di bawah lampu spektrum alami untuk memastikan kerah, kancing, dan lipatan sempurna.',
  },
  {
    num: '04',
    title: 'Pengemasan Higienis Siap Masuk Lemari',
    detail:
      'Cucian dikembalikan terlipat rapi dengan pelapis pelindung atau digantung dalam pelindung katun bernapas sesuai jadwal antar pilihan Anda.',
  },
];

const GALLERY_ITEMS = [
  {
    id: 'atelier-counter',
    src: '/src/assets/images/hero_washo_atelier_1797340762928.jpg',
    alt: 'Meja penerimaan berbahan kayu dan batu alam WASHŌ LAUNDRY dengan lipatan linen',
    title: 'Meja Penerimaan Atelier Kemang',
    category: 'Arsitektur & Penerimaan',
    spanClass: 'md:col-span-7 aspect-[16/10]',
  },
  {
    id: 'tailored-suit',
    src: '/src/assets/images/service_dry_clean_1797340762890.jpg',
    alt: 'Blazer wol dan blus sutra disetrika uap di gantungan kayu cedar',
    title: 'Penyelesaian Jas & Sutra Hidrokarbon',
    category: 'Divisi Dry Cleaning',
    spanClass: 'md:col-span-5 aspect-[4/5]',
  },
  {
    id: 'footwear-care',
    src: '/src/assets/images/service_footwear_leather_1797340763119.jpg',
    alt: 'Sneakers kulit putih dan sepatu suede bersih terawat di atas batu kapur',
    title: 'Restorasi Sepatu & Kulit Suede',
    category: 'Workshop Sepatu & Kulit',
    spanClass: 'md:col-span-4 aspect-square',
  },
  {
    id: 'cotton-stacks',
    src: '/src/assets/images/service_wash_fold_1797340762905.jpg',
    alt: 'Lipatan presisi pakaian katun putih, abu-abu, dan biru dongker',
    title: 'Lipatan Presisi Cuci & Lipat',
    category: 'Cuci & Lipat',
    spanClass: 'md:col-span-4 aspect-[4/3]',
  },
  {
    id: 'egyptian-linens',
    src: '/src/assets/images/service_home_linens_1797340763008.jpg',
    alt: 'Sarung duvet katun Mesir dan handuk hotel terlipat di bangku kayu',
    title: 'Linen Rumah & Perhotelan',
    category: 'Linen Rumah',
    spanClass: 'md:col-span-4 aspect-[4/3]',
  },
];

export function ProcessAndGallerySection({
  onSelectWindowAndBook,
}: ProcessAndGallerySectionProps) {
  const pickupRef = useRef<HTMLElement | null>(null);
  const { scrollYProgress: pickupScroll } = useScroll({
    target: pickupRef,
    offset: ['start end', 'end start'],
  });
  const pickupParallax = useTransform(pickupScroll, [0, 1], ['-6%', '6%']);

  const timelineRef = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress: timelineProgress } = useScroll({
    target: timelineRef,
    offset: ['start 75%', 'end 65%'],
  });
  const smoothTimeline = useSpring(timelineProgress, { stiffness: 120, damping: 24 });

  const [lightboxItem, setLightboxItem] = useState<(typeof GALLERY_ITEMS)[number] | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  return (
    <>
      {/* 4. ANTAR JEMPUT — FULL-BLEED PHOTOGRAPHIC SPREAD */}
      <section
        ref={pickupRef}
        id="antar-jemput"
        className="relative bg-[#04142E] text-white overflow-hidden border-b border-[#082452]"
      >
        <motion.div
          style={{ y: pickupParallax }}
          className="absolute inset-0 pointer-events-none opacity-45"
        >
          <img
            src="/src/assets/images/service_wash_fold_1797340762905.jpg"
            alt=""
            referrerPolicy="no-referrer"
            className="w-full h-[115%] object-cover"
          />
        </motion.div>
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#04142E]/95 via-[#082452]/80 to-[#04142E]/65"
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-28">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-end">
            <div className="lg:col-span-7 space-y-6">
              <MaskedTextReveal>
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/75">
                  03 · Layanan Antar Jemput
                </p>
              </MaskedTextReveal>
              <MaskedTextReveal delay={0.08}>
                <h2
                  className="font-editorial font-semibold leading-[1.04]"
                  style={{ fontSize: 'clamp(2.25rem, 4.5vw, 3.85rem)' }}
                >
                  Antar jemput ke pintu Anda. Tanpa repot.
                </h2>
              </MaskedTextReveal>
              <MaskedTextReveal delay={0.14}>
                <p className="text-sm sm:text-base text-white/80 leading-relaxed max-w-xl">
                  Pilih slot waktu 3 jam antara pukul 08:00 hingga 20:00 WIB. Pesanan mulai dari
                  Rp100.000 berhak mendapatkan layanan antar jemput gratis pulang-pergi.
                </p>
              </MaskedTextReveal>
            </div>

            <div className="lg:col-span-5 space-y-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/75">
                Pilih Cepat Slot Penjemputan Hari Ini atau Besok
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                {PICKUP_WINDOWS.map((win) => (
                  <motion.button
                    key={win}
                    whileHover={{ y: -2, backgroundColor: '#ffffff', color: '#082452' }}
                    whileTap={{ scale: 0.98 }}
                    type="button"
                    onClick={() => onSelectWindowAndBook(win)}
                    className="px-4 py-3.5 text-left border border-white/30 bg-white/10 backdrop-blur-xs text-white transition-colors cursor-pointer"
                  >
                    <span className="block font-mono-nums text-sm font-semibold">{win} WIB</span>
                    <span className="block text-[11px] opacity-80 mt-0.5">Jadwalkan slot →</span>
                  </motion.button>
                ))}
              </div>

              <motion.button
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.98 }}
                type="button"
                onClick={() => onSelectWindowAndBook('08:00-11:00')}
                className="w-full py-3.5 px-6 bg-white text-[#082452] text-xs font-semibold uppercase tracking-[0.12em] hover:bg-[#F1F3F6] transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Buka Jadwal Antar Jemput</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </motion.button>
            </div>
          </div>
        </div>
      </section>

      {/* 5. HOW IT WORKS — SEQUENTIAL STORYTELLING WITH SCROLL PROGRESS SPINE */}
      <section className="bg-[#F1F3F6] border-b border-[#DCE2EA] py-20 lg:py-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-4 lg:sticky lg:top-24 space-y-4">
              <MaskedTextReveal>
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#42526E]">
                  04 · Cara Kerja WASHŌ
                </p>
              </MaskedTextReveal>
              <MaskedTextReveal delay={0.08}>
                <h2
                  className="font-editorial font-semibold text-[#082452] leading-[1.06]"
                  style={{ fontSize: 'clamp(2rem, 3.6vw, 3rem)' }}
                >
                  Empat tahap tenang dari pintu rumah hingga lemari Anda
                </h2>
              </MaskedTextReveal>
              <p className="text-sm text-[#42526E] leading-relaxed">
                Setiap perpindahan proses memperbarui catatan pelacakan secara langsung sehingga
                Anda dapat memantau status cucian secara akurat.
              </p>
            </div>

            <div ref={timelineRef} className="lg:col-span-8 relative pl-8 sm:pl-12">
              {/* Vertical Scroll-Driven Progress Rail */}
              <div
                aria-hidden="true"
                className="absolute left-2 sm:left-4 top-2 bottom-2 w-[2px] bg-[#DCE2EA]"
              >
                <motion.div
                  style={{ scaleY: smoothTimeline, transformOrigin: 'top center' }}
                  className="w-full h-full bg-[#082452]"
                />
              </div>

              <div className="space-y-12">
                {PROCESS_STEPS.map((step, index) => (
                  <motion.article
                    key={step.num}
                    initial={{ opacity: 0, x: 24 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true, amount: 0.25 }}
                    transition={{ duration: 0.6, delay: index * 0.06, ease: EDITORIAL_EASE }}
                    className="relative bg-white border border-[#DCE2EA] p-6 sm:p-8"
                  >
                    <div
                      aria-hidden="true"
                      className="absolute -left-[29px] sm:-left-[39px] top-8 w-3 h-3 bg-[#082452] border-2 border-[#F1F3F6]"
                    />
                    <div className="flex items-baseline justify-between gap-4 mb-3">
                      <span className="font-mono-nums text-xs font-semibold text-[#42526E]">
                        TAHAP {step.num}
                      </span>
                      <span className="text-[11px] uppercase tracking-[0.12em] text-[#64748B]">
                        Pemeriksaan Terverifikasi
                      </span>
                    </div>
                    <h3 className="font-editorial text-xl sm:text-2xl font-semibold text-[#082452] mb-2">
                      {step.title}
                    </h3>
                    <p className="text-sm text-[#42526E] leading-relaxed">{step.detail}</p>
                  </motion.article>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. ASYMMETRIC EDITORIAL STUDIO GALLERY */}
      <section id="galeri" className="bg-white border-b border-[#DCE2EA] py-20 lg:py-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div className="space-y-3">
              <MaskedTextReveal>
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#42526E]">
                  05 · Galeri
                </p>
              </MaskedTextReveal>
              <MaskedTextReveal delay={0.08}>
                <h2
                  className="font-editorial font-semibold text-[#082452] leading-[1.06]"
                  style={{ fontSize: 'clamp(2rem, 3.8vw, 3.2rem)' }}
                >
                  Ketelitian di setiap lipatan
                </h2>
              </MaskedTextReveal>
            </div>
            <p className="text-sm text-[#42526E] max-w-md">
              Pilih foto di bawah ini untuk melihat detail tekstur kain, hasil setrika uap, dan
              suasana studio perawatan kami.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
            {GALLERY_ITEMS.map((item, idx) => (
              <ImageClipReveal
                key={item.id}
                delay={idx * 0.05}
                className={`${item.spanClass} relative group overflow-hidden bg-[#F1F3F6] border border-[#DCE2EA] cursor-pointer`}
              >
                <button
                  type="button"
                  data-cursor="expand"
                  onClick={() => setLightboxItem(item)}
                  aria-label={`Lihat detail ${item.title}`}
                  className="w-full h-full block text-left relative cursor-pointer"
                >
                  {!failedImages[item.id] ? (
                    <img
                      src={item.src}
                      alt={item.alt}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedImages((prev) => ({ ...prev, [item.id]: true }))
                      }
                      className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.05]"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs text-[#42526E]">
                      {item.title}
                    </div>
                  )}

                  <div className="absolute inset-0 bg-gradient-to-t from-[#04142E]/85 via-[#04142E]/20 to-transparent opacity-80 group-hover:opacity-100 transition-opacity duration-300" />
                  <div className="absolute bottom-0 inset-x-0 p-5 flex items-end justify-between gap-4 text-white">
                    <div>
                      <p className="text-[11px] uppercase tracking-[0.14em] text-white/75">
                        {item.category}
                      </p>
                      <p className="font-editorial text-lg mt-0.5">{item.title}</p>
                    </div>
                    <span className="w-9 h-9 inline-flex items-center justify-center border border-white/40 bg-white/10 backdrop-blur-xs shrink-0 group-hover:bg-white group-hover:text-[#082452] transition-colors">
                      <Expand className="w-4 h-4" aria-hidden="true" />
                    </span>
                  </div>
                </button>
              </ImageClipReveal>
            ))}
          </div>
        </div>
      </section>

      {/* Gallery Lightbox Modal */}
      <AnimatePresence>
        {lightboxItem && (
          <motion.div
            key="gallery-lightbox"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={() => setLightboxItem(null)}
            className="fixed inset-0 z-50 bg-[#04142E]/90 backdrop-blur-sm flex items-center justify-center p-4 sm:p-8"
          >
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              transition={{ duration: 0.35, ease: EDITORIAL_EASE }}
              onClick={(e) => e.stopPropagation()}
              className="max-w-4xl w-full bg-white border border-[#DCE2EA] overflow-hidden"
            >
              <div className="aspect-[16/10] bg-[#F1F3F6] overflow-hidden">
                <img
                  src={lightboxItem.src}
                  alt={lightboxItem.alt}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-5 sm:p-6 flex items-center justify-between gap-4 bg-white">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#42526E]">
                    {lightboxItem.category}
                  </p>
                  <p className="font-editorial text-xl text-[#082452] mt-0.5">
                    {lightboxItem.title}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setLightboxItem(null)}
                  aria-label="Tutup pratinjau galeri"
                  className="inline-flex items-center justify-center w-10 h-10 border border-[#DCE2EA] text-[#082452] hover:bg-[#082452] hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
