export const Logo = (props: any) => {
  return (
    <svg viewBox="0 0 697 150" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
      <rect x="21" y="35" width="84" height="84" rx="21" fill="url(#activesurveys_wordmark_gradient)" />
      <path
        d="M42 79L57 94L85 62"
        stroke="white"
        strokeWidth="10"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <line x1="125" y1="40" x2="125" y2="114" stroke="#E2E8F0" strokeWidth="2" />
      <text
        x="145"
        y="101"
        fill="#0F172A"
        fontFamily="Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"
        fontSize="68"
        fontWeight="700"
        letterSpacing="-1">
        ActiveSurveys
      </text>
      <defs>
        <linearGradient
          id="activesurveys_wordmark_gradient"
          x1="21"
          y1="35"
          x2="105"
          y2="119"
          gradientUnits="userSpaceOnUse">
          <stop stopColor="#00C4B8" />
          <stop offset="1" stopColor="#2563EB" />
        </linearGradient>
      </defs>
    </svg>
  );
};
