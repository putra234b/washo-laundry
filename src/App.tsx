import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { useCallback, useEffect, useState } from 'react';
import {
  DEFAULT_SERVICES_CATALOG,
  type CatalogService,
  type PickupWindow,
} from '../shared/domain';
import { AdminConsolePage } from './components/AdminConsolePage';
import { BookingPage } from './components/BookingPage';
import { BrandPreloader } from './components/BrandPreloader';
import { EditorialCursor } from './components/EditorialCursor';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { LandingStorefront } from './components/LandingStorefront';
import { EDITORIAL_EASE } from './components/MotionPrimitives';
import { Navbar, type AppRoute } from './components/Navbar';
import { TrackOrderPage } from './components/TrackOrderPage';
import { AuthProvider } from './context/AuthContext';
import { fetchCatalogServices } from './lib/washoService';

function getInitialRoute(): AppRoute {
  const hash = window.location.hash.replace('#', '').toLowerCase();
  if (hash === 'book' || hash === 'track' || hash === 'admin') {
    return hash;
  }
  if (hash === 'portal') {
    return 'track';
  }
  return 'home';
}

function WashoPlatformShell() {
  const [route, setRoute] = useState<AppRoute>(getInitialRoute);
  const [preloaderDone, setPreloaderDone] = useState(false);
  const [services, setServices] = useState<CatalogService[]>(DEFAULT_SERVICES_CATALOG);
  const [catalogFromDb, setCatalogFromDb] = useState(false);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [preferredWindow, setPreferredWindow] = useState<PickupWindow>('08:00-11:00');
  const [trackingPrefill, setTrackingPrefill] = useState<{ orderCode: string; whatsapp: string }>({
    orderCode: '',
    whatsapp: '',
  });

  const loadServices = useCallback(async () => {
    try {
      const res = await fetchCatalogServices();
      setServices(res.services);
      setCatalogFromDb(res.fromDatabase);
    } catch {
      // Retain baseline catalog gracefully if network degrades
    }
  }, []);

  useEffect(() => {
    void loadServices();
  }, [loadServices]);

  useEffect(() => {
    const onHashChange = () => setRoute(getInitialRoute());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((nextRoute: AppRoute) => {
    setRoute(nextRoute);
    const targetHash = nextRoute === 'home' ? '#services' : `#${nextRoute}`;
    if (window.location.hash !== targetHash) {
      window.history.pushState(null, '', targetHash);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleAddServiceToBooking = (serviceId: string) => {
    setQuantities((prev) => ({
      ...prev,
      [serviceId]: Math.min(50, (prev[serviceId] ?? 0) + 1),
    }));
    navigate('book');
  };

  const handleSelectWindowAndBook = (windowSlot: PickupWindow) => {
    setPreferredWindow(windowSlot);
    navigate('book');
  };

  const handleUpdateQuantity = (serviceId: string, qty: number) => {
    setQuantities((prev) => {
      const next = { ...prev };
      if (qty <= 0) {
        delete next[serviceId];
      } else {
        next[serviceId] = qty;
      }
      return next;
    });
  };

  const handleTrackOrder = (orderCode: string, whatsapp: string) => {
    setTrackingPrefill({ orderCode, whatsapp });
    navigate('track');
  };

  const cartItemCount = Object.values(quantities).reduce((sum, n) => sum + n, 0);

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#0A192F]">
      {!preloaderDone && <BrandPreloader onComplete={() => setPreloaderDone(true)} />}
      <EditorialCursor />
      <Navbar currentRoute={route} onNavigate={navigate} cartItemCount={cartItemCount} />

      <main className="flex-1">
        <AnimatePresence mode="wait">
          <motion.div
            key={route}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.28, ease: EDITORIAL_EASE }}
          >
            {route === 'home' && (
              <LandingStorefront
                services={services}
                onAddServiceToBooking={handleAddServiceToBooking}
                onSelectWindowAndBook={handleSelectWindowAndBook}
                onNavigate={navigate}
              />
            )}
            {route === 'book' && (
              <BookingPage
                services={services}
                quantities={quantities}
                initialPickupWindow={preferredWindow}
                onUpdateQuantity={handleUpdateQuantity}
                onClearQuantities={() => setQuantities({})}
                onOrderCreated={handleTrackOrder}
                onNavigate={navigate}
              />
            )}
            {route === 'track' && (
              <TrackOrderPage
                initialOrderCode={trackingPrefill.orderCode}
                initialWhatsapp={trackingPrefill.whatsapp}
              />
            )}
            {route === 'admin' && (
              <AdminConsolePage
                services={services}
                catalogFromDb={catalogFromDb}
                onRefreshServices={loadServices}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      <Footer onNavigate={navigate} />
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ErrorBoundary>
        <AuthProvider>
          <WashoPlatformShell />
        </AuthProvider>
      </ErrorBoundary>
    </MotionConfig>
  );
}
