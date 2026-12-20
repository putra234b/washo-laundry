import { ArrowRight, Check, Clock, Layers, MapPin, MessageSquare, Search } from 'lucide-react';
import { motion, useScroll, useTransform } from 'motion/react';
import { useRef, useState, type FormEvent } from 'react';
import {
  AnimatedCounter,
  EDITORIAL_EASE,
  ImageClipReveal,
  MaskedTextReveal,
} from './MotionPrimitives';
import type { AppRoute } from './Navbar';
import { WashoLogo } from './WashoLogo';

interface HeroSectionProps {
  onNavigate: (route: AppRoute) => void;
}

export function HeroSection({ onNavigate }: HeroSectionProps) {
  const heroRef = useRef<HTMLElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const imageParallaxY = useTransform(scrollYProgress, [0, 1], ['0%', '14%']);
  const imageScale = useTransform(scrollYProgress, [0, 1], [1, 1.07]);

  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [atelierImgFailed, setAtelierImgFailed] = useState(false);

  const [postalInput, setPostalInput] = useState('');
  const [postalChecking, setPostalChecking] = useState(false);
  const [postalResult, setPostalResult] = useState<{
    hub: string;
    sameDayCutoff: string;
    postalCode: string;
  } | null>(null);
  const [postalError, setPostalError] = useState<string | null>(null);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handlePostalCheck = async (e: FormEvent) => {
    e.preventDefault();
    setPostalError(null);
    setPostalResult(null);
    const trimmed = postalInput.trim();
    if (trimmed.length < 2) {
      setPostalError('Masukkan kode pos untuk memeriksa jangkauan antar jemput.');
      return;
    }

    setPostalChecking(true);
    try {
      const res = await fetch(
        `/api/service-areas/check?postalCode=${encodeURIComponent(trimmed)}`
      );
      const data = await res.json();
      if (!res.ok) {
        setPostalError(data.error || 'Gagal memeriksa jangkauan kode pos.');
        return;
      }
      setPostalResult({
        hub: data.hub,
        sameDayCutoff: data.sameDayCutoff,
        postalCode: data.postalCode,
      });
    } catch {
      setPostalError('Koneksi terputus. Silakan coba kembali.');
    } finally {
      setPostalChecking(false);
    }
  };

  return (
    <>
      {/* 1. IMMERSIVE HERO EXPERIENCE */}
      <section
        ref={heroRef}
        className="relative bg-white border-b border-[#DCE2EA] overflow-hidden"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch min-h-[calc(100vh-9.5rem)]">
            {/* Foreground Editorial Composition */}
            <div className="lg:col-span-6 flex flex-col justify-between gap-8 py-2">
              <div className="space-y-6">
                {/* Official Brand Mark + Operating Hours */}
                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.7, delay: 0.1, ease: EDITORIAL_EASE }}
                  className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[#E4E8EE]"
                >
                  <WashoLogo size="md" variant="clean" />
                  <div className="text-left sm:text-right">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#42526E] flex items-center gap-1.5 sm:justify-end">
                      <Clock className="w-3.5 h-3.5 text-[#082452]" aria-hidden="true" />
                      <span>Jam Operasional Harian</span>
                    </p>
                    <p className="text-sm font-mono-nums font-medium text-[#082452] mt-0.5">
                      Senin – Minggu · 08:00 – 20:00 WIB
                    </p>
                  </div>
                </motion.div>

                {/* Oversized Masked Editorial Headline */}
                <div className="space-y-3 pt-2">
                  <div className="overflow-hidden">
                    <motion.h1
                      initial={{ y: '105%' }}
                      animate={{ y: '0%' }}
                      transition={{ duration: 0.85, delay: 0.15, ease: EDITORIAL_EASE }}
                      className="font-editorial font-semibold tracking-tight text-[#082452] leading-[0.98]"
                      style={{ fontSize: 'clamp(2.5rem, 5.1vw, 4.65rem)' }}
                    >
                      KESEGARAN,
                      <br />
                      DIDEFINISIKAN ULANG.
                    </motion.h1>
                  </div>

                  <div className="overflow-hidden">
                    <motion.p
                      initial={{ y: '105%' }}
                      animate={{ y: '0%' }}
                      transition={{ duration: 0.8, delay: 0.28, ease: EDITORIAL_EASE }}
                      className="font-editorial italic text-xl sm:text-2xl text-[#42526E]"
                    >
                      Washō Way, Everyday!
                    </motion.p>
                  </div>
                </div>

                <motion.p
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.7, delay: 0.36, ease: EDITORIAL_EASE }}
                  className="text-sm sm:text-base text-[#42526E] leading-relaxed max-w-lg"
                >
                  Perawatan pakaian dan linen berstandar presisi Jepang untuk kebutuhan harian,
                  busana istimewa, hingga perhotelan. Pesan langsung tanpa perlu membuat akun,
                  dapatkan kode pesanan, dan pantau status cucian kapan saja.
                </motion.p>

                {/* Four Prominent Primary Action Buttons */}
                <motion.div
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.7, delay: 0.44, ease: EDITORIAL_EASE }}
                  className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 max-w-lg"
                >
                  <motion.button
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.98 }}
                    type="button"
                    onClick={() => onNavigate('book')}
                    className="inline-flex items-center justify-between px-6 py-3.5 bg-[#082452] text-white text-xs font-semibold uppercase tracking-[0.12em] hover:bg-[#04142E] transition-colors cursor-pointer"
                  >
                    <span>Pesan Laundry</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </motion.button>
                  <motion.button
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.98 }}
                    type="button"
                    onClick={() => onNavigate('track')}
                    className="inline-flex items-center justify-between px-6 py-3.5 bg-[#F1F3F6] text-[#082452] border border-[#DCE2EA] text-xs font-semibold uppercase tracking-[0.12em] hover:bg-[#E4E8EE] transition-colors cursor-pointer"
                  >
                    <span>Lacak Pesanan</span>
                    <Search className="w-4 h-4" aria-hidden="true" />
                  </motion.button>
                  <motion.button
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.98 }}
                    type="button"
                    onClick={() => scrollToSection('layanan')}
                    className="inline-flex items-center justify-between px-6 py-3 bg-white text-[#082452] border border-[#082452]/30 text-xs font-semibold uppercase tracking-[0.12em] hover:border-[#082452] transition-colors cursor-pointer"
                  >
                    <span>Lihat Layanan</span>
                    <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                  </motion.button>
                  <motion.button
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.98 }}
                    type="button"
                    onClick={() => scrollToSection('hubungi-kami')}
                    className="inline-flex items-center justify-between px-6 py-3 bg-white text-[#082452] border border-[#082452]/30 text-xs font-semibold uppercase tracking-[0.12em] hover:border-[#082452] transition-colors cursor-pointer"
                  >
                    <span>Hubungi Kami</span>
                    <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                  </motion.button>
                </motion.div>
              </div>

              {/* Courier Coverage Bar */}
              <motion.form
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, delay: 0.52, ease: EDITORIAL_EASE }}
                onSubmit={handlePostalCheck}
                className="pt-5 border-t border-[#E4E8EE] space-y-2"
              >
                <label
                  htmlFor="hero-postal-check"
                  className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#42526E]"
                >
                  Cek Area Antar Jemput Kurir
                </label>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <div className="relative flex-1 max-w-xs">
                    <MapPin
                      className="w-4 h-4 text-[#42526E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="hero-postal-check"
                      type="text"
                      value={postalInput}
                      onChange={(e) => setPostalInput(e.target.value)}
                      placeholder="Masukkan kode pos (mis. 12730)"
                      maxLength={24}
                      className="w-full pl-9 pr-3 py-2.5 text-sm bg-[#F1F3F6] border border-[#DCE2EA] text-[#082452] placeholder:text-[#64748B] focus:outline-none focus:border-[#082452]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={postalChecking}
                    className="px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.1em] text-[#082452] bg-white border border-[#082452] hover:bg-[#082452] hover:text-white transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {postalChecking ? 'Memeriksa...' : 'Cek Area'}
                  </button>
                </div>
                {postalError && (
                  <p className="text-xs text-[#991B1B]" role="alert">
                    {postalError}
                  </p>
                )}
                {postalResult && (
                  <p className="text-xs text-[#082452] flex items-center gap-1.5 font-medium">
                    <Check className="w-3.5 h-3.5 text-[#15803D] shrink-0" aria-hidden="true" />
                    <span>
                      Zona <span className="font-mono-nums">{postalResult.postalCode}</span> ·{' '}
                      {postalResult.hub} (Batas jemput hari sama{' '}
                      <span className="font-mono-nums">{postalResult.sameDayCutoff}</span>)
                    </span>
                  </p>
                )}
              </motion.form>
            </div>

            {/* Cinematic White-Linen Hero Photography with Clip Reveal + Scroll Parallax */}
            <div className="lg:col-span-6 relative">
              <motion.div
                initial={{ clipPath: 'inset(0% 0% 100% 0%)' }}
                animate={{ clipPath: 'inset(0% 0% 0% 0%)' }}
                transition={{ duration: 1.05, delay: 0.12, ease: [0.76, 0, 0.24, 1] }}
                className="relative h-full min-h-[380px] lg:min-h-[560px] overflow-hidden bg-[#F1F3F6]"
              >
                <motion.div
                  style={{ y: imageParallaxY, scale: imageScale }}
                  className="w-full h-full"
                >
                  {!heroImgFailed ? (
                    <img
                      src="/src/assets/images/service_home_linens_1797340763008.jpg"
                      alt="Tumpukan handuk dan linen putih bersih dengan pencahayaan alami di WASHŌ LAUNDRY"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-[#F1F3F6] text-[#082452]">
                      WASHŌ LAUNDRY
                    </div>
                  )}
                </motion.div>

                {/* Minimalist Navy Bottom Caption Strip inside Hero Frame */}
                <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-[#04142E]/85 via-[#04142E]/40 to-transparent p-6 sm:p-8 flex items-end justify-between text-white">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.16em] text-white/80">
                      Standar Perawatan Linen &amp; Pakaian
                    </p>
                    <p className="font-editorial text-lg sm:text-xl mt-0.5">
                      Selesai Presisi dalam 48 Jam
                    </p>
                  </div>
                  <span className="font-mono-nums text-xs tracking-wider text-white/90">
                    LAYANAN EKSPRES 24 JAM
                  </span>
                </div>
              </motion.div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. BRAND INTRODUCTION — ASYMMETRICAL EDITORIAL MANIFESTO */}
      <section
        id="tentang-kami"
        className="bg-[#F1F3F6] border-b border-[#DCE2EA] py-20 lg:py-28 overflow-hidden"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
            <div className="lg:col-span-5 lg:order-1 order-2">
              <ImageClipReveal className="aspect-[4/5] overflow-hidden bg-white border border-[#DCE2EA]">
                {!atelierImgFailed ? (
                  <img
                    src="/src/assets/images/hero_washo_atelier_1797340762928.jpg"
                    alt="Meja penerimaan dan ruang uap pakaian WASHŌ LAUNDRY"
                    referrerPolicy="no-referrer"
                    onError={() => setAtelierImgFailed(true)}
                    className="w-full h-full object-cover hover:scale-[1.03] transition-transform duration-700 ease-out"
                  />
                ) : (
                  <div className="w-full h-full bg-[#DCE2EA]" />
                )}
              </ImageClipReveal>
            </div>

            <div className="lg:col-span-7 lg:order-2 order-1 space-y-10">
              <div className="space-y-4">
                <MaskedTextReveal>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#42526E]">
                    01 · Tentang Kami
                  </p>
                </MaskedTextReveal>
                <MaskedTextReveal delay={0.08}>
                  <h2
                    className="font-editorial font-semibold text-[#082452] leading-[1.06]"
                    style={{ fontSize: 'clamp(2.1rem, 4.2vw, 3.6rem)' }}
                  >
                    Perawatan pakaian yang dirancang untuk menjaga umur serat kain.
                  </h2>
                </MaskedTextReveal>
              </div>

              <MaskedTextReveal delay={0.14}>
                <p className="text-base text-[#42526E] leading-relaxed max-w-2xl">
                  Laundry konvensional mencuci pakaian secara massal tanpa membedakan karakteristik
                  kain. WASHŌ memisahkan setiap pesanan berdasarkan komposisi serat, ketahanan
                  warna, dan struktur jahitan—memadukan ketelitian khas Jepang dengan peralatan uap
                  terkontrol.
                </p>
              </MaskedTextReveal>

              {/* Real Quantified Operational Counters */}
              <div className="grid grid-cols-3 gap-6 pt-8 border-t border-[#DCE2EA]">
                <div>
                  <p className="text-3xl sm:text-4xl font-semibold text-[#082452]">
                    <AnimatedCounter value={48} suffix=" Jam" />
                  </p>
                  <p className="text-xs text-[#42526E] mt-1.5">Siklus standar jemput hingga antar</p>
                </div>
                <div>
                  <p className="text-3xl sm:text-4xl font-semibold text-[#082452]">
                    <AnimatedCounter value={7} />
                  </p>
                  <p className="text-xs text-[#42526E] mt-1.5">Tahap pantauan status cucian</p>
                </div>
                <div>
                  <p className="text-3xl sm:text-4xl font-semibold text-[#082452]">
                    <AnimatedCounter value={100} prefix="Rp" suffix="rb+" />
                  </p>
                  <p className="text-xs text-[#42526E] mt-1.5">Gratis antar jemput bolak-balik</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
