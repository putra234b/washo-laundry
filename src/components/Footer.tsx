import { motion } from 'motion/react';
import { EDITORIAL_EASE } from './MotionPrimitives';
import type { AppRoute } from './Navbar';
import { WashoLogo } from './WashoLogo';

interface FooterProps {
  onNavigate: (route: AppRoute) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="bg-[#04142E] text-white border-t border-[#082452]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.65, ease: EDITORIAL_EASE }}
          className="grid grid-cols-1 md:grid-cols-12 gap-12 pb-14 border-b border-white/15"
        >
          {/* Official Logo Plaque + Closing Tagline */}
          <div className="md:col-span-5 space-y-6">
            <WashoLogo size="lg" variant="plaque" />
            <div className="space-y-2">
              <p className="font-editorial text-2xl sm:text-3xl text-white">
                Kesegaran, Didefinisikan Ulang.
              </p>
              <p className="text-sm text-white/75 max-w-sm leading-relaxed">
                Perawatan laundry rumah tangga presisi, dry cleaning pakaian istimewa, perawatan
                sepatu dan kulit, serta pengelolaan linen komersial.
              </p>
            </div>
          </div>

          {/* Navigation */}
          <div className="md:col-span-3 space-y-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/60">
              Navigasi
            </p>
            <ul className="space-y-2.5 text-sm">
              {(
                [
                  ['home', 'Beranda & Layanan'],
                  ['book', 'Pesan Laundry'],
                  ['track', 'Lacak Pesanan'],
                  ['admin', 'Masuk Admin'],
                ] as [AppRoute, string][]
              ).map(([route, label]) => (
                <li key={route}>
                  <button
                    type="button"
                    onClick={() => onNavigate(route)}
                    className="text-white/85 hover:text-white transition-colors hover:translate-x-1 inline-block cursor-pointer"
                  >
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Official Address & Operating Hours */}
          <div className="md:col-span-4 space-y-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/60">
              Lokasi Kami &amp; Jam Operasional
            </p>
            <div className="space-y-3 text-sm text-white/85">
              <p>
                Jl. Kemang Raya No. 42, Atelier Suite 100
                <br />
                Jakarta Selatan 12730, Indonesia
              </p>
              <p className="font-mono-nums text-xs text-white/75">
                Setiap Hari: 08:00 – 20:00 WIB
                <br />
                Layanan Kurir: +62 21 555-0148
                <br />
                Layanan Pelanggan: concierge@washolaundry.com
              </p>
            </div>
          </div>
        </motion.div>

        <div className="pt-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-white/65">
          <p>© {new Date().getFullYear()} WASHŌ LAUNDRY. Washō Way, Everyday!</p>
          <p className="tracking-wider uppercase font-semibold text-white/75">
            AP CREATIVE — Solusi Digital untuk Bisnis
          </p>
        </div>
      </div>
    </footer>
  );
}
