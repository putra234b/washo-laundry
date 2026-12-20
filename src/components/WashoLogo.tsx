export const OFFICIAL_LOGO_SRC = '/assets/aistudio/Screenshot_20261215-182320_fcbf230b.jpg';

interface WashoLogoProps {
  className?: string;
  variant?: 'clean' | 'plaque';
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

const SIZE_CLASSES: Record<NonNullable<WashoLogoProps['size']>, string> = {
  sm: 'h-10 w-auto',
  md: 'h-14 w-auto',
  lg: 'h-24 w-auto',
  xl: 'h-32 w-auto',
};

export function WashoLogo({
  className = '',
  variant = 'clean',
  size = 'md',
}: WashoLogoProps) {
  const imageNode = (
    <img
      src={OFFICIAL_LOGO_SRC}
      alt="WASHŌ LAUNDRY — Washō Way, Everyday!"
      referrerPolicy="no-referrer"
      className={`${SIZE_CLASSES[size]} object-contain select-none scale-[1.03]`}
    />
  );

  if (variant === 'plaque') {
    return (
      <div
        className={`inline-flex items-center justify-center bg-white p-3 sm:p-4 overflow-hidden border border-[#DCE2EA] ${className}`}
      >
        {imageNode}
      </div>
    );
  }

  return (
    <div
      className={`inline-flex items-center justify-center bg-white overflow-hidden ${className}`}
    >
      {imageNode}
    </div>
  );
}
