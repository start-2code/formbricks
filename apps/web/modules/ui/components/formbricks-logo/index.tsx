interface FormbricksLogoProps {
  className?: string;
}

export const FormbricksLogo = ({ className }: FormbricksLogoProps) => {
  return (
    <svg
      width="220"
      height="220"
      viewBox="0 0 220 220"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}>
      <rect x="20" y="20" width="180" height="180" rx="45" fill="url(#activesurveys_logo_gradient)" />
      <path
        d="M65 113L97 145L157 78"
        stroke="white"
        strokeWidth="22"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <defs>
        <linearGradient
          id="activesurveys_logo_gradient"
          x1="20"
          y1="20"
          x2="200"
          y2="200"
          gradientUnits="userSpaceOnUse">
          <stop stopColor="#00C4B8" />
          <stop offset="1" stopColor="#2563EB" />
        </linearGradient>
      </defs>
    </svg>
  );
};
