import { AnimatePresence, motion } from 'motion/react';
import { ArrowUpRight, Plus } from 'lucide-react';
import { useState } from 'react';
import {
  CATEGORY_LABELS,
  formatCurrency,
  SERVICE_CATEGORIES,
  type CatalogService,
  type ServiceCategory,
} from '../../shared/domain';
import { EDITORIAL_EASE, MaskedTextReveal } from './MotionPrimitives';

interface ServicesEditorialSectionProps {
  services: CatalogService[];
  onAddServiceToBooking: (serviceId: string) => void;
}

const CATEGORY_IMAGE_MAP: Record<ServiceCategory, { src: string; alt: string; note: string }> = {
  wash_fold: {
    src: '/src/assets/images/service_wash_fold_1797340762905.jpg',
    alt: 'Kemeja katun dan handuk tebal terlipat rapi',
    note: 'Pencucian deterjen nabati hipoalergenik & lipatan presisi',
  },
  dry_clean: {
    src: '/src/assets/images/service_dry_clean_1797340762890.jpg',
    alt: 'Blazer wol dan blus sutra di gantungan kayu cedar',
    note: 'Pelarut hidrokarbon bebas bau & setrika uap terkontrol',
  },
  footwear_leather: {
    src: '/src/assets/images/service_footwear_leather_1797340763119.jpg',
    alt: 'Sneakers kulit putih dan sepatu suede yang dirawat bersih',
    note: 'Sikat tangan lembut, sterilisasi ozon & pelembap lanolin',
  },
  home_linens: {
    src: '/src/assets/images/service_home_linens_1797340763008.jpg',
    alt: 'Sprei katun Mesir dan handuk hotel terlipat halus',
    note: 'Sanitasi suhu tinggi & setrika rol halus',
  },
  commercial: {
    src: '/src/assets/images/hero_washo_atelier_1797340762928.jpg',
    alt: 'Tumpukan linen komersial dan ruang operasional WASHŌ',
    note: 'Pengambilan terjadwal berkala untuk hotel, restoran & klinik',
  },
};

export function ServicesEditorialSection({
  services,
  onAddServiceToBooking,
}: ServicesEditorialSectionProps) {
  const [selectedCategory, setSelectedCategory] = useState<'all' | ServiceCategory>('all');
  const [focusedServiceId, setFocusedServiceId] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState<Record<string, boolean>>({});

  const activeServices = services.filter((s) => s.active);
  const filteredServices =
    selectedCategory === 'all'
      ? activeServices
      : activeServices.filter((s) => s.category === selectedCategory);

  const focusedService =
    activeServices.find((s) => s.id === focusedServiceId) ??
    filteredServices[0] ??
    activeServices[0];

  const previewCategory: ServiceCategory =
    focusedService?.category ??
    (selectedCategory === 'all' ? 'wash_fold' : selectedCategory);
  const previewMedia = CATEGORY_IMAGE_MAP[previewCategory];

  return (
    <section id="layanan" className="bg-white border-b border-[#DCE2EA] py-20 lg:py-28">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 mb-14">
          <div className="space-y-3">
            <MaskedTextReveal>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#42526E]">
                02 · Layanan &amp; Harga Layanan
              </p>
            </MaskedTextReveal>
            <MaskedTextReveal delay={0.08}>
              <h2
                className="font-editorial font-semibold text-[#082452] leading-[1.05]"
                style={{ fontSize: 'clamp(2.1rem, 4vw, 3.4rem)' }}
              >
                Perawatan terukur untuk setiap jenis pakaian
              </h2>
            </MaskedTextReveal>
          </div>

          {/* Interactive Category Filter Bar */}
          <div
            role="tablist"
            aria-label="Filter kategori layanan"
            className="flex flex-wrap items-center gap-1.5 border-b border-[#DCE2EA] pb-2"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedCategory === 'all'}
              onClick={() => setSelectedCategory('all')}
              className={`px-3.5 py-2 text-xs font-semibold uppercase tracking-[0.08em] transition-colors cursor-pointer ${
                selectedCategory === 'all'
                  ? 'bg-[#082452] text-white'
                  : 'text-[#42526E] hover:text-[#082452] hover:bg-[#F1F3F6]'
              }`}
            >
              Semua
            </button>
            {SERVICE_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={selectedCategory === cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-2 text-xs font-semibold uppercase tracking-[0.08em] transition-colors cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-[#082452] text-white'
                    : 'text-[#42526E] hover:text-[#082452] hover:bg-[#F1F3F6]'
                }`}
              >
                {CATEGORY_LABELS[cat]}
              </button>
            ))}
          </div>
        </div>

        {/* Asymmetrical Split: Sticky Image Stage + Interactive Editorial Rows */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          <div className="lg:col-span-5 lg:sticky lg:top-24">
            <div className="bg-[#F1F3F6] border border-[#DCE2EA] overflow-hidden">
              <div className="aspect-[4/4.3] relative overflow-hidden">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={previewMedia.src}
                    initial={{ opacity: 0, scale: 1.05 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.45, ease: EDITORIAL_EASE }}
                    className="absolute inset-0"
                  >
                    {!imgFailed[previewMedia.src] ? (
                      <img
                        src={previewMedia.src}
                        alt={previewMedia.alt}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setImgFailed((prev) => ({ ...prev, [previewMedia.src]: true }))
                        }
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-[#E4E8EE]" />
                    )}
                  </motion.div>
                </AnimatePresence>
              </div>
              <div className="p-5 bg-[#082452] text-white flex items-center justify-between gap-4">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.14em] text-white/70">
                    {CATEGORY_LABELS[previewCategory]}
                  </p>
                  <p className="text-sm font-medium mt-0.5">{previewMedia.note}</p>
                </div>
                <ArrowUpRight className="w-4 h-4 shrink-0 text-white/80" aria-hidden="true" />
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 border-t border-[#082452]">
            {filteredServices.length === 0 ? (
              <div className="py-12 text-sm text-[#42526E]">
                Belum ada layanan aktif pada kategori ini.
              </div>
            ) : (
              <div className="divide-y divide-[#DCE2EA]">
                {filteredServices.map((service, idx) => {
                  const isFocused = focusedService?.id === service.id;
                  return (
                    <motion.div
                      key={service.id}
                      initial={{ opacity: 0, y: 16 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, amount: 0.1 }}
                      transition={{ duration: 0.45, delay: Math.min(idx * 0.04, 0.24), ease: EDITORIAL_EASE }}
                      onMouseEnter={() => setFocusedServiceId(service.id)}
                      onFocus={() => setFocusedServiceId(service.id)}
                      className={`py-6 px-3 sm:px-4 transition-colors ${
                        isFocused ? 'bg-[#F1F3F6]/80' : 'hover:bg-[#F1F3F6]/50'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-start gap-4 sm:gap-6 min-w-0">
                          <span className="font-mono-nums text-xs text-[#64748B] pt-1 shrink-0">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <div className="space-y-1.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-[0.1em] text-[#42526E]">
                              <span>{CATEGORY_LABELS[service.category]}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono-nums">{service.turnaroundHours} Jam</span>
                            </div>
                            <h3 className="text-lg font-semibold text-[#082452] leading-snug">
                              {service.name}
                            </h3>
                            <p className="text-sm text-[#42526E] leading-relaxed">
                              {service.description}
                            </p>
                          </div>
                        </div>

                        <div className="flex sm:flex-col items-center sm:items-end justify-between gap-3 shrink-0 pl-8 sm:pl-0">
                          <div className="sm:text-right">
                            <p className="text-lg font-semibold text-[#082452] font-mono-nums">
                              {formatCurrency(service.priceCents)}
                            </p>
                            <p className="text-[11px] text-[#64748B]">{service.unitLabel}</p>
                          </div>
                          <motion.button
                            whileHover={{ y: -1 }}
                            whileTap={{ scale: 0.97 }}
                            type="button"
                            onClick={() => onAddServiceToBooking(service.id)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold uppercase tracking-[0.08em] bg-[#082452] text-white hover:bg-[#04142E] transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Tambah ke Pesanan</span>
                          </motion.button>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
