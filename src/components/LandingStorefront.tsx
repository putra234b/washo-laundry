import type { CatalogService, PickupWindow } from '../../shared/domain';
import { HeroSection } from './HeroSection';
import { LocationAndInquirySection } from './LocationAndInquirySection';
import type { AppRoute } from './Navbar';
import { ProcessAndGallerySection } from './ProcessAndGallerySection';
import { ServicesEditorialSection } from './ServicesEditorialSection';

interface LandingStorefrontProps {
  services: CatalogService[];
  onAddServiceToBooking: (serviceId: string) => void;
  onSelectWindowAndBook: (windowSlot: PickupWindow) => void;
  onNavigate: (route: AppRoute) => void;
}

export function LandingStorefront({
  services,
  onAddServiceToBooking,
  onSelectWindowAndBook,
  onNavigate,
}: LandingStorefrontProps) {
  return (
    <div>
      <HeroSection onNavigate={onNavigate} />
      <ServicesEditorialSection
        services={services}
        onAddServiceToBooking={onAddServiceToBooking}
      />
      <ProcessAndGallerySection onSelectWindowAndBook={onSelectWindowAndBook} />
      <LocationAndInquirySection />
    </div>
  );
}
