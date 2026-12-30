interface BrandMarkProps {
  className?: string;
}

export function BrandMark({ className = 'w-7 h-7' }: BrandMarkProps) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="36" height="36" rx="9" fill="#145C45" />
      <path
        d="M18 8.5L28 13.5L18 18.5L8 13.5L18 8.5Z"
        stroke="#F4F0E6"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <path
        d="M12.2 15.8V21.7C12.2 21.7 14.8 24 18 24C21.2 24 23.8 21.7 23.8 21.7V15.8"
        stroke="#F4F0E6"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M27.5 13.8V21"
        stroke="#D6B66A"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="27.5" cy="22.8" r="1.6" fill="#D6B66A" />
    </svg>
  );
}
