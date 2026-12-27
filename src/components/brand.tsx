import Link from "next/link";

export interface BrandMarkProps {
  size?: number;
  className?: string;
}

/**
 * Crisp folded-paper receipt ghost mark designed to stay recognizable at 32px.
 * Features: crooked top-right folded corner, two dark oval eyes,
 * two unequal bottom folds, and a tiny vermilion registration mark.
 */
export function BrandMark({ size = 32, className }: BrandMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {/* Soft warm-ink drop shadow offset down-right */}
      <path
        d="M8.5 5.2L19.4 4.2L25.5 9.8V26.8L20.5 24.4L13.5 27.6L8.5 25V5.2Z"
        fill="var(--ink, oklch(18% 0.014 60))"
        fillOpacity="0.12"
      />

      {/* Curled back edge hint (3/4 paper strip depth) */}
      <path
        d="M7.2 5.4C5.4 6.2 4.6 8.2 4.6 10.6V23.2C4.6 24.4 5.8 25.1 7.4 24.5V5.4Z"
        fill="var(--bg-paper-alt, oklch(94.6% 0.014 82))"
        stroke="var(--ink, oklch(18% 0.014 60))"
        strokeWidth="1.25"
        strokeLinejoin="round"
      />

      {/* Main folded receipt paper silhouette with two unequal bottom folds */}
      <path
        d="M7.2 4.4L18.6 3.4L24.8 9.2V25.8L19.8 23.2L12.6 26.8L7.2 24.2V4.4Z"
        fill="var(--bg-card, oklch(98.6% 0.008 85))"
        stroke="var(--ink, oklch(18% 0.014 60))"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />

      {/* Subtle right-side matte shadow bevel (upper-left light) */}
      <path
        d="M23.1 9.4V24.1L24.1 24.6V9.2L23.1 9.4Z"
        fill="var(--ink, oklch(18% 0.014 60))"
        fillOpacity="0.08"
      />

      {/* Slightly crooked folded top-right corner */}
      <path
        d="M18.6 3.4L18.1 9.8L24.8 9.2L18.6 3.4Z"
        fill="var(--bg-paper-alt, oklch(94.6% 0.014 82))"
        stroke="var(--ink, oklch(18% 0.014 60))"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      {/* Crease shadow tucked under crooked fold */}
      <path
        d="M17.8 9.9L24.4 9.5L24.4 11.4L18.3 11.2L17.8 9.9Z"
        fill="var(--ink, oklch(18% 0.014 60))"
        fillOpacity="0.1"
      />

      {/* Unequal bottom fold crease highlight */}
      <path
        d="M12.6 26.8L13.1 22.9L19.8 23.2"
        stroke="var(--ink, oklch(18% 0.014 60))"
        strokeWidth="0.9"
        strokeOpacity="0.28"
        strokeLinejoin="round"
      />

      {/* Two dark oval eyes */}
      <ellipse
        cx="13.2"
        cy="13.9"
        rx="1.65"
        ry="2.35"
        fill="var(--ink, oklch(18% 0.014 60))"
      />
      <ellipse
        cx="19.1"
        cy="13.5"
        rx="1.5"
        ry="2.2"
        fill="var(--ink, oklch(18% 0.014 60))"
      />

      {/* Tiny vermilion registration mark (crosshair + center dot) */}
      <g transform="translate(11.3, 19.8)">
        <line
          x1="-2.2"
          y1="0"
          x2="2.2"
          y2="0"
          stroke="var(--vermilion, oklch(58% 0.195 28))"
          strokeWidth="1"
          strokeLinecap="round"
        />
        <line
          x1="0"
          y1="-2.2"
          x2="0"
          y2="2.2"
          stroke="var(--vermilion, oklch(58% 0.195 28))"
          strokeWidth="1"
          strokeLinecap="round"
        />
        <circle
          cx="0"
          cy="0"
          r="1.05"
          fill="var(--vermilion, oklch(58% 0.195 28))"
        />
      </g>
    </svg>
  );
}

export interface BrandProps {
  className?: string;
  showWordmark?: boolean;
  size?: number;
  href?: string;
}

export function Brand({
  className,
  showWordmark = true,
  size = 32,
  href = "/",
}: BrandProps) {
  return (
    <Link
      className={className ? `brand ${className}` : "brand"}
      href={href}
      aria-label="DriftGuard home"
    >
      <BrandMark size={size} />
      {showWordmark ? <span>DriftGuard</span> : null}
    </Link>
  );
}
