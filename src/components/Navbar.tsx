import { AnimatePresence, motion } from 'motion/react';
import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { EDITORIAL_EASE } from './MotionPrimitives';
import { WashoLogo } from './WashoLogo';

export type AppRoute = 'home' | 'book' | 'track' | 'admin';

interface NavbarProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  cartItemCount: number;
}

export function Navbar({ currentRoute, onNavigate, cartItemCount }: NavbarProps) {
  const { user, isAdmin, adminSessionActive, adminUsername, signOutUser } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: { route: AppRoute; label: string }[] = [
    { route: 'home', label: 'Beranda' },
    {
      route: 'book',
      label: cartItemCount > 0 ? `Pesan Laundry (${cartItemCount})` : 'Pesan Laundry',
    },
    { route: 'track', label: 'Lacak Pesanan' },
    { route: 'admin', label: isAdmin && adminSessionActive ? 'Dasbor' : 'Masuk Admin' },
  ];

  const handleLinkClick = (route: AppRoute) => {
    setMobileMenuOpen(false);
    onNavigate(route);
  };

  return (
    <motion.header
      initial={{ y: -16, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.55, ease: EDITORIAL_EASE }}
      className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#DCE2EA]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-[72px] flex items-center justify-between gap-8">
        {/* Zone 1: Official WASHŌ LAUNDRY logo */}
        <button
          type="button"
          onClick={() => handleLinkClick('home')}
          aria-label="Beranda WASHŌ LAUNDRY"
          className="inline-flex items-center shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#082452] cursor-pointer"
        >
          <WashoLogo size="sm" variant="clean" />
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav aria-label="Navigasi Utama" className="hidden md:flex items-center gap-7">
          {navItems.map((item) => {
            const active = currentRoute === item.route;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => handleLinkClick(item.route)}
                className={`relative py-2 text-xs tracking-[0.06em] uppercase font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#082452] ${
                  active ? 'text-[#082452]' : 'text-[#42526E] hover:text-[#082452]'
                }`}
              >
                <span>{item.label}</span>
                {active && (
                  <motion.span
                    layoutId="washo-nav-active"
                    transition={{ duration: 0.3, ease: EDITORIAL_EASE }}
                    className="absolute left-0 right-0 bottom-0 h-[2px] bg-[#082452]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Direct Ordering CTA or Admin Sign-Out */}
        <div className="flex items-center gap-3 shrink-0">
          {user || adminSessionActive ? (
            <motion.button
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.98 }}
              type="button"
              onClick={() => void signOutUser()}
              className="hidden md:inline-flex items-center px-4 py-2 text-xs font-semibold tracking-wide text-[#082452] bg-[#F1F3F6] border border-[#DCE2EA] hover:bg-[#E4E8EE] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Keluar ({adminUsername || user?.displayName?.split(' ')[0] || 'Admin'})
            </motion.button>
          ) : (
            <motion.button
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.98 }}
              type="button"
              onClick={() => handleLinkClick('book')}
              className="hidden md:inline-flex items-center px-5 py-2.5 text-xs font-semibold tracking-wide uppercase text-white bg-[#082452] hover:bg-[#04142E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Pesan Laundry
            </motion.button>
          )}

          <button
            type="button"
            aria-label={mobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 text-[#082452] hover:bg-[#F1F3F6] transition-colors cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Animated Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            key="mobile-drawer"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.35, ease: EDITORIAL_EASE }}
            className="md:hidden overflow-hidden border-t border-[#DCE2EA] bg-white"
          >
            <div className="px-5 py-5 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#F1F3F6]">
                <WashoLogo size="sm" variant="clean" />
                <span className="text-[11px] font-mono-nums text-[#42526E]">08:00 – 20:00 WIB</span>
              </div>

              <div className="space-y-1">
                {navItems.map((item, idx) => (
                  <motion.button
                    key={item.route}
                    initial={{ x: -12, opacity: 0 }}
                    animate={{ x: 0, opacity: 1 }}
                    transition={{ delay: idx * 0.04, duration: 0.28 }}
                    type="button"
                    onClick={() => handleLinkClick(item.route)}
                    className={`block w-full text-left px-3 py-3 text-sm font-semibold tracking-wide uppercase transition-colors cursor-pointer ${
                      currentRoute === item.route
                        ? 'bg-[#082452] text-white'
                        : 'text-[#082452] hover:bg-[#F1F3F6]'
                    }`}
                  >
                    {item.label}
                  </motion.button>
                ))}
              </div>

              {(user || adminSessionActive) && (
                <div className="pt-3 border-t border-[#DCE2EA]">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      void signOutUser();
                    }}
                    className="w-full px-4 py-3 text-xs font-semibold uppercase tracking-wider text-[#082452] bg-[#F1F3F6] cursor-pointer"
                  >
                    Keluar ({adminUsername || user?.email || 'Admin'})
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.header>
  );
}
