export function BrandLogo({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="40" height="40" rx="11" fill="#1D4ED8" />
      <path
        d="M20 7.5L30.5 11.8V19.6C30.5 25.9 26.05 31.1 20 32.8C13.95 31.1 9.5 25.9 9.5 19.6V11.8L20 7.5Z"
        fill="#FFFFFF"
        fillOpacity="0.16"
        stroke="#FFFFFF"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <path
        d="M14.5 21.2L18.1 17.6L21.3 20.8L25.8 15.8"
        stroke="#FFFFFF"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="25.8" cy="15.8" r="1.9" fill="#93C5FD" />
    </svg>
  );
}
