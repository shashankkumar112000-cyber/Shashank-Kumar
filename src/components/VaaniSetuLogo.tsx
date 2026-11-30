import React from 'react';

export const VAANISETU_LOGO_SRC = '/assets/vaanisetu-logo-192.png';
const VAANISETU_LOGO_WEBP_SRC = '/assets/vaanisetu-logo-192.webp';

interface VaaniSetuLogoProps {
  className?: string;
  alt?: string;
}

export const VaaniSetuLogo: React.FC<VaaniSetuLogoProps> = React.memo(({
  className = 'w-11 h-11',
  alt = 'VaaniSetu logo',
}) => {
  return (
    <picture className="shrink-0">
      <source srcSet={VAANISETU_LOGO_WEBP_SRC} type="image/webp" />
      <img
        src={VAANISETU_LOGO_SRC}
        alt={alt}
        width={192}
        height={192}
        fetchPriority="high"
        decoding="async"
        className={`${className} aspect-square object-contain rounded-full shrink-0 select-none`}
      />
    </picture>
  );
});
