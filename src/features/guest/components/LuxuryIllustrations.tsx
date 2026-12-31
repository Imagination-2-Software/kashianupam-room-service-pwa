import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement> & { className?: string };

/**
 * Subtle Banaras Ghat architectural silhouette for Splash & Heritage Banner.
 */
export function BanarasGhatSilhouette({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 420 120"
      fill="none"
      aria-hidden="true"
      className={className}
      preserveAspectRatio="none"
    >
      <path
        d="M0 120V92H22V76L34 52L46 76V92H64V66L74 44L84 66V92H106V80H126V58L140 24L154 58V80H176V70L188 46L200 70V92H228V74L244 36L260 74V92H284V64L296 42L308 64V92H334V78H352V52L366 28L380 52V78H400V88H420V120H0Z"
        fill="currentColor"
      />
      {/* Ghat steps */}
      <path d="M0 104H420V109H0V104Z" fill="currentColor" fillOpacity="0.65" />
      <path d="M0 112H420V120H0V112Z" fill="currentColor" fillOpacity="0.85" />
    </svg>
  );
}

/**
 * Realistic 3D-shaded Luxury Hotel Keycard illustration for Room Entry.
 */
export function LuxuryKeycardIllustration({ className = 'h-16 w-24' }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 76" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="keycardBg" x1="0" y1="0" x2="120" y2="76" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6E1D34" />
          <stop offset="55%" stopColor="#521526" />
          <stop offset="100%" stopColor="#2B0913" />
        </linearGradient>
        <linearGradient id="goldFoil" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F2DCA6" />
          <stop offset="50%" stopColor="#D4AF68" />
          <stop offset="100%" stopColor="#9A722B" />
        </linearGradient>
      </defs>
      <rect x="4" y="6" width="112" height="66" rx="10" fill="url(#keycardBg)" stroke="#D4AF68" strokeOpacity="0.55" strokeWidth="1.5" />
      <rect x="4" y="18" width="112" height="8" fill="#1C060C" fillOpacity="0.55" />
      {/* Gold EMV-style smart chip */}
      <rect x="16" y="34" width="18" height="14" rx="3" fill="url(#goldFoil)" />
      <path d="M22 34V48M28 34V48M16 41H34" stroke="#521526" strokeOpacity="0.45" strokeWidth="0.9" />
      {/* Decorative crest lines */}
      <circle cx="94" cy="48" r="11" stroke="url(#goldFoil)" strokeWidth="1.2" strokeOpacity="0.7" />
      <path d="M88 50L94 40L100 50H88Z" fill="url(#goldFoil)" fillOpacity="0.85" />
      <rect x="16" y="56" width="44" height="3" rx="1.5" fill="url(#goldFoil)" fillOpacity="0.7" />
    </svg>
  );
}

/**
 * 3D Golden Hotel Reception Bell (used in Banner 04 & Reception Category).
 */
export function ReceptionBell3D({ className = 'h-14 w-14' }: IconProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="bellDome" cx="35%" cy="30%" r="65%">
          <stop offset="0%" stopColor="#FFF0C2" />
          <stop offset="45%" stopColor="#D4AF68" />
          <stop offset="100%" stopColor="#7C5618" />
        </radialGradient>
        <linearGradient id="bellBase" x1="8" y1="48" x2="56" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3D2B1F" />
          <stop offset="50%" stopColor="#1E140E" />
          <stop offset="100%" stopColor="#3D2B1F" />
        </linearGradient>
      </defs>
      <ellipse cx="32" cy="55" rx="22" ry="4" fill="#000" fillOpacity="0.18" />
      <rect x="29" y="10" width="6" height="5" rx="2" fill="#D4AF68" />
      <circle cx="32" cy="10" r="3.5" fill="#FFF0C2" stroke="#9A722B" strokeWidth="1" />
      <path d="M12 44C12 29.6 20.9 18 32 18C43.1 18 52 29.6 52 44H12Z" fill="url(#bellDome)" />
      <path d="M20 30C22 25 26 22 30 21" stroke="#FFFDF5" strokeOpacity="0.7" strokeWidth="2.5" strokeLinecap="round" />
      <rect x="9" y="44" width="46" height="6" rx="3" fill="#D4AF68" />
      <rect x="12" y="49" width="40" height="5" rx="2.5" fill="url(#bellBase)" />
    </svg>
  );
}

/**
 * 3D Miniature Product Illustrations for Quick Essentials
 */
export function WaterBottle3D({ className = 'h-12 w-12' }: IconProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="bottleGlass" x1="20" y1="16" x2="44" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E0F4FF" />
          <stop offset="50%" stopColor="#9AD7F5" />
          <stop offset="100%" stopColor="#489EC9" />
        </linearGradient>
      </defs>
      <ellipse cx="32" cy="57" rx="13" ry="3" fill="#000" fillOpacity="0.12" />
      <rect x="26" y="7" width="12" height="6" rx="2" fill="#521526" />
      <path d="M27 13H37L41 21V51C41 53.8 38.8 56 36 56H28C25.2 56 23 53.8 23 51V21L27 13Z" fill="url(#bottleGlass)" />
      <rect x="23" y="30" width="18" height="12" fill="#FAF7F0" />
      <rect x="25" y="34" width="14" height="2" rx="1" fill="#D4AF68" />
      <rect x="27" y="38" width="10" height="1.5" rx="0.75" fill="#521526" fillOpacity="0.6" />
      <path d="M26 22V50" stroke="#FFF" strokeOpacity="0.65" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export function FoldedTowels3D({ className = 'h-12 w-12' }: IconProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="towelLight" x1="10" y1="16" x2="54" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#E6DFD3" />
        </linearGradient>
      </defs>
      <ellipse cx="32" cy="55" rx="22" ry="3.5" fill="#000" fillOpacity="0.12" />
      {/* Bottom towel */}
      <rect x="10" y="38" width="44" height="14" rx="5" fill="#DED5C5" />
      <rect x="12" y="38" width="40" height="10" rx="4" fill="url(#towelLight)" />
      {/* Middle towel */}
      <rect x="12" y="26" width="40" height="13" rx="5" fill="#E5DDD0" />
      <rect x="14" y="26" width="36" height="9" rx="4" fill="#FFFFFF" />
      {/* Top rolled towel */}
      <rect x="15" y="15" width="34" height="12" rx="6" fill="url(#towelLight)" stroke="#D4AF68" strokeOpacity="0.45" strokeWidth="1" />
      <circle cx="44" cy="21" r="4" fill="#D4AF68" fillOpacity="0.25" />
    </svg>
  );
}

export function RoomCleaning3D({ className = 'h-12 w-12' }: IconProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <ellipse cx="32" cy="56" rx="20" ry="3" fill="#000" fillOpacity="0.12" />
      {/* Luxury housekeeping trolley / duster */}
      <rect x="12" y="42" width="40" height="8" rx="3" fill="#521526" />
      <rect x="14" y="22" width="36" height="20" rx="3" fill="#D4AF68" />
      <rect x="17" y="25" width="30" height="14" rx="2" fill="#FAF7F0" />
      <rect x="20" y="16" width="24" height="6" rx="3" fill="#FFFFFF" stroke="#D4AF68" strokeWidth="1" />
      <circle cx="19" cy="53" r="4" fill="#1C1917" />
      <circle cx="45" cy="53" r="4" fill="#1C1917" />
      <path d="M50 18L53 12M54 22L59 20" stroke="#D4AF68" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function LuxuryPillow3D({ className = 'h-12 w-12' }: IconProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="pillowGrad" cx="40%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="70%" stopColor="#F5EFE6" />
          <stop offset="100%" stopColor="#DDD2C0" />
        </radialGradient>
      </defs>
      <ellipse cx="32" cy="53" rx="22" ry="4" fill="#000" fillOpacity="0.12" />
      <path
        d="M11 22C11 17 15 14 20 15C28 16.5 36 16.5 44 15C49 14 53 17 53 22C51.5 29 51.5 35 53 42C53 47 49 50 44 49C36 47.5 28 47.5 20 49C15 50 11 47 11 42C12.5 35 12.5 29 11 22Z"
        fill="url(#pillowGrad)"
        stroke="#D4AF68"
        strokeWidth="1.2"
      />
      <path d="M18 25C26 27 38 27 46 25" stroke="#D4AF68" strokeOpacity="0.35" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function MasalaTea3D({ className = 'h-12 w-12' }: IconProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <ellipse cx="30" cy="55" rx="18" ry="3.5" fill="#000" fillOpacity="0.14" />
      <ellipse cx="30" cy="51" rx="19" ry="4.5" fill="#FAF7F0" stroke="#D4AF68" strokeWidth="1.2" />
      <path d="M15 27H45L41 47C40.4 49.5 38 51 35 51H25C22 51 19.6 49.5 19 47L15 27Z" fill="#FFFFFF" stroke="#E2D9CC" strokeWidth="1" />
      <path d="M44 31H48C51 31 53 33.2 53 36C53 38.8 51 41 48 41H43" stroke="#D4AF68" strokeWidth="2.5" strokeLinecap="round" />
      <ellipse cx="30" cy="27" rx="15" ry="4" fill="#B86B2B" />
      <path d="M24 18C24 15 26 13 25 10M31 17C31 14 33 12 32 9M37 18C37 15 39 13 38 10" stroke="#D4AF68" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function ArtisanCoffee3D({ className = 'h-12 w-12' }: IconProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <ellipse cx="30" cy="55" rx="18" ry="3.5" fill="#000" fillOpacity="0.15" />
      <path d="M16 25H44L41 48C40.5 51 38 53 35 53H25C22 53 19.5 51 19 48L16 25Z" fill="#3B2314" />
      <path d="M44 29H48C51 29 53 31.2 53 34C53 36.8 51 39 48 39H43" stroke="#D4AF68" strokeWidth="2.5" strokeLinecap="round" />
      <ellipse cx="30" cy="25" rx="14" ry="4" fill="#E8C99B" />
      <path d="M27 25C28.5 23.5 31.5 23.5 33 25" stroke="#5E351B" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M25 17C25 14 27 12 26 9M32 16C32 13 34 11 33 8" stroke="#D4AF68" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Additional 3D Category Illustrations for Phase 7
 */
export function Toiletries3D({ className = 'h-12 w-12' }: IconProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <ellipse cx="32" cy="56" rx="20" ry="3" fill="#000" fillOpacity="0.12" />
      {/* Shampoo bottle */}
      <rect x="24" y="10" width="6" height="5" rx="1.5" fill="#D4AF68" />
      <rect x="17" y="15" width="20" height="38" rx="6" fill="#103B32" />
      <rect x="20" y="25" width="14" height="16" rx="2" fill="#FAF7F0" />
      <rect x="22" y="29" width="10" height="2" rx="1" fill="#D4AF68" />
      {/* Soap bar */}
      <rect x="34" y="40" width="18" height="13" rx="5" fill="#FAF7F0" stroke="#D4AF68" strokeWidth="1.2" />
    </svg>
  );
}

export function RoomEssentials3D({ className = 'h-12 w-12' }: IconProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <ellipse cx="32" cy="55" rx="21" ry="3" fill="#000" fillOpacity="0.12" />
      {/* Steam Iron */}
      <path d="M12 46H52L46 28H24C18 28 13 36 12 46Z" fill="#521526" />
      <path d="M10 46H53V50H10V46Z" fill="#D4AF68" />
      <path d="M24 28V22H42L45 28" stroke="#1C1917" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Maintenance3D({ className = 'h-12 w-12' }: IconProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <ellipse cx="32" cy="56" rx="19" ry="3" fill="#000" fillOpacity="0.12" />
      {/* AC Remote & Wrench */}
      <rect x="22" y="10" width="20" height="44" rx="5" fill="#101D35" stroke="#D4AF68" strokeWidth="1.2" />
      <rect x="26" y="15" width="12" height="11" rx="2" fill="#E0F4FF" />
      <circle cx="32" cy="34" r="3.5" fill="#D4AF68" />
      <circle cx="27" cy="43" r="2" fill="#FAF7F0" fillOpacity="0.7" />
      <circle cx="37" cy="43" r="2" fill="#FAF7F0" fillOpacity="0.7" />
    </svg>
  );
}

export function GuestComfort3D({ className = 'h-12 w-12' }: IconProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <ellipse cx="32" cy="56" rx="20" ry="3" fill="#000" fillOpacity="0.12" />
      {/* Luxury Gift Box */}
      <rect x="14" y="26" width="36" height="27" rx="4" fill="#521526" />
      <rect x="11" y="20" width="42" height="9" rx="3" fill="#6E1D34" />
      <rect x="29" y="20" width="6" height="33" fill="#D4AF68" />
      <path d="M32 20C27 14 21 15 23 19C24.5 21 30 20 32 20ZM32 20C37 14 43 15 41 19C39.5 21 34 20 32 20Z" fill="#D4AF68" />
    </svg>
  );
}

/**
 * Helper to resolve a Quick Essential service name to its 3D illustration.
 */
export function getQuickEssentialIllustration(name: string, className = 'h-12 w-12') {
  const lower = name.toLowerCase();
  if (lower.includes('water')) return <WaterBottle3D className={className} />;
  if (lower.includes('towel')) return <FoldedTowels3D className={className} />;
  if (lower.includes('clean')) return <RoomCleaning3D className={className} />;
  if (lower.includes('pillow')) return <LuxuryPillow3D className={className} />;
  if (lower.includes('tea') || lower.includes('chai')) return <MasalaTea3D className={className} />;
  if (lower.includes('coffee')) return <ArtisanCoffee3D className={className} />;
  return <RoomCleaning3D className={className} />;
}

export function ServiceTray3D({ className = 'h-12 w-12' }: IconProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <ellipse cx="32" cy="54" rx="22" ry="3.5" fill="#000" fillOpacity="0.14" />
      {/* Cloche / Tray Dome */}
      <circle cx="32" cy="18" r="3.5" fill="#D4AF68" />
      <path d="M14 42C14 30 22 21 32 21C42 21 50 30 50 42H14Z" fill="#641B30" />
      <path d="M21 32C23 27.5 26.5 25 30 24" stroke="#F8E9ED" strokeOpacity="0.55" strokeWidth="2" strokeLinecap="round" />
      {/* Gold Tray */}
      <rect x="8" y="42" width="48" height="6" rx="3" fill="#D4AF68" />
      <rect x="12" y="47" width="40" height="3" rx="1.5" fill="#9A722B" />
    </svg>
  );
}

/**
 * Helper to resolve a Service Category name/slug to its Phase 7 3D illustration.
 */
export function getCategoryIllustration(name: string, slug?: string, className = 'h-12 w-12') {
  const key = `${name} ${slug ?? ''}`.toLowerCase();
  if (key === 'all' || key.includes('all services')) return <ServiceTray3D className={className} />;
  if (key.includes('housekeeping')) return <RoomCleaning3D className={className} />;
  if (key.includes('bathroom') || key.includes('toilet') || key.includes('bath'))
    return <Toiletries3D className={className} />;
  if (key.includes('water') || key.includes('beverage') || key.includes('drink'))
    return <MasalaTea3D className={className} />;
  if (key.includes('essential')) return <RoomEssentials3D className={className} />;
  if (key.includes('maintenance') || key.includes('tech')) return <Maintenance3D className={className} />;
  if (key.includes('comfort') || key.includes('special') || key.includes('laundry'))
    return <GuestComfort3D className={className} />;
  if (key.includes('reception') || key.includes('concierge')) return <ReceptionBell3D className={className} />;
  return <ServiceTray3D className={className} />;
}

/**
 * Resolves an individual service item to its closest 3D illustration,
 * falling back to its category illustration.
 */
export function getServiceRowIllustration(
  serviceName: string,
  categoryName?: string,
  categorySlug?: string,
  className = 'h-12 w-12'
) {
  const lower = serviceName.toLowerCase();
  if (lower.includes('water') && !lower.includes('issue') && !lower.includes('problem')) {
    return <WaterBottle3D className={className} />;
  }
  if (lower.includes('towel')) return <FoldedTowels3D className={className} />;
  if (lower.includes('pillow') || lower.includes('blanket') || lower.includes('mattress') || lower.includes('bed')) {
    return <LuxuryPillow3D className={className} />;
  }
  if (lower.includes('tea') || lower.includes('chai')) return <MasalaTea3D className={className} />;
  if (lower.includes('coffee') || lower.includes('milk')) return <ArtisanCoffee3D className={className} />;
  if (lower.includes('clean') || lower.includes('dust')) return <RoomCleaning3D className={className} />;
  if (lower.includes('iron') || lower.includes('hanger') || lower.includes('slipper') || lower.includes('adapter')) {
    return <RoomEssentials3D className={className} />;
  }
  if (lower.includes('shampoo') || lower.includes('soap') || lower.includes('dental') || lower.includes('shaving') || lower.includes('toilet')) {
    return <Toiletries3D className={className} />;
  }
  if (lower.includes('ac') || lower.includes('tv') || lower.includes('wi-fi') || lower.includes('wifi') || lower.includes('plumbing') || lower.includes('light') || lower.includes('fan') || lower.includes('electrical') || lower.includes('lock') || lower.includes('issue') || lower.includes('problem')) {
    return <Maintenance3D className={className} />;
  }
  if (lower.includes('reception') || lower.includes('checkout') || lower.includes('check-in') || lower.includes('manager') || lower.includes('wake-up') || lower.includes('wake up')) {
    return <ReceptionBell3D className={className} />;
  }
  return getCategoryIllustration(categoryName ?? '', categorySlug, className);
}
