import { useState } from 'react';

interface StudioImageProps {
  src: string;
  alt: string;
  className?: string;
  aspectClass?: string;
}

export function StudioImage({ src, alt, className = '', aspectClass = 'aspect-[4/3]' }: StudioImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`relative overflow-hidden bg-[#E4ECF3] dark:bg-[#15212E] flex flex-col items-center justify-center px-6 text-center ${aspectClass} ${className}`}
        role="img"
        aria-label={alt}
      >
        <svg
          width="36"
          height="36"
          viewBox="0 0 36 36"
          fill="none"
          aria-hidden="true"
          className="text-[#8E8B82] dark:text-[#66706B] mb-2"
        >
          <rect x="4" y="6" width="28" height="24" rx="2" stroke="currentColor" strokeWidth="1.25" />
          <path d="M9 24L15 17L20 22L24 18L27 24" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="12.5" cy="12.5" r="2" stroke="currentColor" strokeWidth="1.25" />
        </svg>
        <span className="text-xs text-[#64748B] dark:text-[#8E9692] max-w-[200px] truncate">{alt}</span>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[#E4ECF3] dark:bg-[#15212E] ${aspectClass} ${className}`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
      />
    </div>
  );
}
