import { useId } from 'react';

interface PulseLogoProps {
  size?: number;
  primary?: string;
  secondary?: string;
  animated?: boolean;
}

export function PulseLogo({
  size = 38,
  primary = '#22d3ee',
  secondary = '#a855f7',
  animated = false,
}: PulseLogoProps) {
  const gradId = useId();
  const glowId = useId();

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={animated ? 'drop-shadow-[0_0_12px_var(--pulse-glow)] transition-transform duration-300' : ''}
    >
      <defs>
        <linearGradient id={gradId} x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={primary} />
          <stop offset="100%" stopColor={secondary} />
        </linearGradient>
        <filter id={glowId} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="2.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Dark Glass Emblem Base */}
      <rect x="4" y="4" width="56" height="56" rx="16" fill="#090c14" stroke={`url(#${gradId})`} strokeWidth="2.5" />

      {/* Outer Sonic Arc */}
      <path
        d="M16 44C11.5 38 11.5 26 16 20M48 20C52.5 26 52.5 38 48 44"
        stroke={`url(#${gradId})`}
        strokeWidth="2.5"
        strokeLinecap="round"
        opacity="0.55"
      />

      {/* Heartbeat / Audio Pulse Waveform */}
      <path
        d="M15 33H21L25.5 18L31.5 46L37.5 23L41.5 37L44.5 33H49"
        stroke={`url(#${gradId})`}
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        filter={`url(#${glowId})`}
      >
        {animated && (
          <animate
            attributeName="stroke-width"
            values="3.2;4.4;3.2"
            dur="1.1s"
            repeatCount="indefinite"
          />
        )}
      </path>
    </svg>
  );
}