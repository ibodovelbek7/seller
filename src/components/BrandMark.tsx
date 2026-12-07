import React from 'react';

interface BrandMarkProps {
  className?: string;
}

export const BrandMark: React.FC<BrandMarkProps> = ({ className = 'w-9 h-9' }) => (
  <div
    className={`inline-flex items-center justify-center rounded-xl bg-gradient-to-br from-primary to-primary-container text-on-primary shadow-xs shrink-0 ${className}`}
    aria-label="OlibKel Seller"
  >
    <svg viewBox="0 0 36 36" fill="none" className="w-[62%] h-[62%]">
      <path
        d="M7 13.5C7 10.4624 9.46243 8 12.5 8H23.5C26.5376 8 29 10.4624 29 13.5V15.5C29 17.7091 27.2091 19.5 25 19.5C23.524 19.5 22.2348 18.7005 21.5426 17.5106C20.8504 18.7005 19.5612 19.5 18.0852 19.5C16.5882 19.5 15.2848 18.6785 14.5998 17.4623C13.9025 18.6751 12.5934 19.5 11.0852 19.5C8.83002 19.5 7 17.6699 7 15.4148V13.5Z"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M9.5 19.5V25.5C9.5 27.1569 10.8431 28.5 12.5 28.5H23.5C25.1569 28.5 26.5 27.1569 26.5 25.5V19.5"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M15 28.5V23.5C15 22.6716 15.6716 22 16.5 22H19.5C20.3284 22 21 22.6716 21 23.5V28.5"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  </div>
);
