import type { SVGProps } from 'react';

export function Logo(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 36 36"
      fill="none"
      {...props}
    >
      <rect width="36" height="36" rx="9" fill="currentColor" fillOpacity="0.16" />
      <path
        d="M8 22V13.5C8 11.567 9.567 10 11.5 10H24.5C26.433 10 28 11.567 28 13.5V22"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M8 18.5H28"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <rect
        x="7"
        y="21"
        width="22"
        height="4.5"
        rx="2"
        stroke="currentColor"
        strokeWidth="2"
      />
      <circle cx="11.5" cy="26.5" r="1.75" fill="currentColor" />
      <circle cx="24.5" cy="26.5" r="1.75" fill="currentColor" />
      <path d="M15 14H21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
