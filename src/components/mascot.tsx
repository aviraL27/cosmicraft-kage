"use client";
import { useReducedMotion } from "./use-reduced-motion";

import { useEffect, useId, useRef, useState } from "react";
import { motion, useInView, useSpring } from "framer-motion";

export type GhostPose =
  | "hero"
  | "detect"
  | "quarantine"
  | "verify"
  | "footer"
  | "compact";

export interface GhostMascotProps {
  pose?: GhostPose;
  /** Triggers one small celebratory nod in `verify` pose when true. */
  verified?: boolean;
  /** Optional normalized gaze override (-1..1). */
  lookAt?: { x: number; y: number } | null;
  /** Rendered width in pixels (aspect ratio preserved per pose). */
  size?: number;
  className?: string;
  /** Accessible label; when omitted the mascot is decorative (aria-hidden). */
  label?: string;
  /** Enables gentle desktop pointer tracking in `hero` pose. */
  interactive?: boolean;
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function RegMark({
  x,
  y,
  scale = 1,
  color = "var(--vermilion, oklch(58% 0.195 28))",
}: {
  x: number;
  y: number;
  scale?: number;
  color?: string;
}) {
  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`}>
      <circle
        cx="0"
        cy="0"
        r="4.2"
        fill="none"
        stroke={color}
        strokeWidth="1.25"
        strokeOpacity="0.88"
      />
      <line
        x1="-6.8"
        y1="0"
        x2="6.8"
        y2="0"
        stroke={color}
        strokeWidth="1.15"
        strokeLinecap="round"
      />
      <line
        x1="0"
        y1="-6.8"
        x2="0"
        y2="6.8"
        stroke={color}
        strokeWidth="1.15"
        strokeLinecap="round"
      />
      <circle cx="0" cy="0" r="1.75" fill={color} />
    </g>
  );
}

/**
 * Original DriftGuard folded-paper receipt ghost.
 * Always made from one warm-white folded strip of receipt paper with:
 * - two dark oval eyes
 * - slightly crooked folded top-right corner
 * - tiny vermilion registration mark
 * - curled paper back in 3/4 views for real depth
 * - two unequal bottom folds
 */
export function GhostMascot({
  pose = "hero",
  verified = false,
  lookAt = null,
  size,
  className,
  label,
  interactive = true,
}: GhostMascotProps) {
  const uid = useId().replace(/:/g, "");
  const reducedMotion = useReducedMotion() ?? false;
  const hostRef = useRef<HTMLDivElement>(null);

  const visible=useInView(hostRef);

  // Subtle natural blink state (only active when motion is allowed).
  const [blinking, setBlinking] = useState(false);

  // Fast pupil springs + slightly delayed head/body follow springs.
  const pupilX = useSpring(0, { stiffness: 320, damping: 24, mass: 0.5 });
  const pupilY = useSpring(0, { stiffness: 320, damping: 24, mass: 0.5 });
  const headX = useSpring(0, { stiffness: 120, damping: 18, mass: 0.9 });
  const headY = useSpring(0, { stiffness: 120, damping: 18, mass: 0.9 });
  const headRotate = useSpring(0, { stiffness: 110, damping: 18, mass: 0.95 });

  // One-shot nod when `verified` flips true in `verify` pose.
  const [nodSeq, setNodSeq] = useState(0);
  const prevVerifiedRef = useRef(verified);
  useEffect(() => {
    if (pose === "verify" && verified && !prevVerifiedRef.current && !reducedMotion) {
      setNodSeq((n) => n + 1);
    }
    prevVerifiedRef.current = verified;
  }, [pose, verified, reducedMotion]);

  // Occasional composed blink on hero/footer/verify (no jitter).
  useEffect(() => {
    if (!visible || reducedMotion || pose === "compact" || (pose==="hero" && !interactive)) return;
    let timeoutId: ReturnType<typeof setTimeout>;
    let blinkOffId: ReturnType<typeof setTimeout>;
    const schedule = () => {
      const delay = pose === "hero" ? 3600 + Math.random() * 2400 : 4800 + Math.random() * 2800;
      timeoutId = setTimeout(() => {
        setBlinking(true);
        blinkOffId = setTimeout(() => {
          setBlinking(false);
          schedule();
        }, 145);
      }, delay);
    };
    schedule();
    return () => {
      clearTimeout(timeoutId);
      clearTimeout(blinkOffId);
    };
  }, [pose, reducedMotion, visible, interactive]);

  // External gaze override if provided.
  useEffect(() => {
    if (!lookAt) return;
    if (reducedMotion) {
      pupilX.jump(clamp(lookAt.x, -1, 1) * 2.5);
      pupilY.jump(clamp(lookAt.y, -1, 1) * 1.8);
      return;
    }
    pupilX.set(clamp(lookAt.x, -1, 1) * 3.4);
    pupilY.set(clamp(lookAt.y, -1, 1) * 2.2);
    headX.set(clamp(lookAt.x, -1, 1) * 2.2);
    headY.set(clamp(lookAt.y, -1, 1) * 1.4);
    headRotate.set(clamp(lookAt.x, -1, 1) * 2.1);
  }, [lookAt, reducedMotion, pupilX, pupilY, headX, headY, headRotate]);

  // Desktop pointer tracking for `hero` pose only (fine pointer devices, no simulated cursor).
  useEffect(() => {
    if (pose !== "hero" || !interactive || reducedMotion || lookAt) return;
    if (typeof window === "undefined") return;
    const finePointer = window.matchMedia("(pointer: fine)");
    if (!finePointer.matches) return;

    const restToReader = () => {
      pupilX.set(-2.2);
      pupilY.set(1.1);
      headX.set(-1.1);
      headY.set(0.6);
      headRotate.set(-1.2);
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const node = hostRef.current;
      if (!node) return;
      const rect = node.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.44;
      const dx = event.clientX - cx;
      const dy = event.clientY - cy;
      const nx = clamp(dx / 320, -1, 1);
      const ny = clamp(dy / 260, -1, 1);
      pupilX.set(nx * 3.8);
      pupilY.set(ny * 2.5);
      headX.set(nx * 2.5);
      headY.set(ny * 1.6);
      headRotate.set(nx * 2.6);
    };

    const handleLeave = () => restToReader();

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    document.addEventListener("pointerleave", handleLeave);
    window.addEventListener("blur", handleLeave);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("pointerleave", handleLeave);
      window.removeEventListener("blur", handleLeave);
    };
  }, [pose, interactive, reducedMotion, lookAt, pupilX, pupilY, headX, headY, headRotate]);

  const a11yProps = label
    ? { role: "img" as const, "aria-label": label }
    : { "aria-hidden": true as const };

  // Compact quiet ghost mark for `/app`
  if (pose === "compact") {
    const w = size ?? 36;
    return (
      <div
        ref={hostRef}
        className={className}
        style={{ width: w, height: w, display: "inline-flex", lineHeight: 0 }}
        {...a11yProps}
      >
        <svg viewBox="0 0 40 40" width="100%" height="100%" fill="none">
          <path
            d="M11 6.5L25 5.4L32.4 12.2V33.6L25.9 30.6L16.8 34.8L10.6 31.6V6.5Z"
            fill="var(--ink, oklch(18% 0.014 60))"
            fillOpacity="0.09"
            transform="translate(1.2, 1.4)"
          />
          <path
            d="M9.8 6.8C7.4 7.8 6.2 10.4 6.2 13.4V29.4C6.2 31 7.8 31.8 9.8 31V6.8Z"
            fill="var(--bg-paper-alt, oklch(94.6% 0.014 82))"
            stroke="var(--ink, oklch(18% 0.014 60))"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M9.8 5.6L24.2 4.4L31.8 11.4V32.4L25.3 29.2L16.2 33.4L9.8 30.2V5.6Z"
            fill="var(--bg-card, oklch(98.6% 0.008 85))"
            stroke="var(--ink, oklch(18% 0.014 60))"
            strokeWidth="1.55"
            strokeLinejoin="round"
          />
          <path
            d="M24.2 4.4L23.5 12.2L31.8 11.4L24.2 4.4Z"
            fill="var(--bg-paper-alt, oklch(94.6% 0.014 82))"
            stroke="var(--ink, oklch(18% 0.014 60))"
            strokeWidth="1.35"
            strokeLinejoin="round"
          />
          <ellipse cx="17" cy="17.6" rx="1.95" ry="2.75" fill="var(--ink, oklch(18% 0.014 60))" />
          <ellipse cx="24.2" cy="17.1" rx="1.8" ry="2.6" fill="var(--ink, oklch(18% 0.014 60))" />
          <RegMark x={14.6} y={24.8} scale={0.44} />
        </svg>
      </div>
    );
  }

  // Quarantine pose: peering OVER the edge of the blue translucent acrylic tray.
  // Genuinely different pose — shows ONLY its eyes, folded crooked corner, and top rim!
  if (pose === "quarantine") {
    const w = size ?? 120;
    const h = Math.round(w * 0.56);
    return (
      <div
        ref={hostRef}
        className={className}
        style={{ width: w, height: h, display: "inline-flex", lineHeight: 0 }}
        {...a11yProps}
      >
        <svg viewBox="0 0 120 68" width="100%" height="100%" fill="none">
          <defs>
            <linearGradient id={`${uid}-q-paper`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="oklch(99.2% 0.005 85)" />
              <stop offset="68%" stopColor="var(--bg-card, oklch(98.6% 0.008 85))" />
              <stop offset="100%" stopColor="var(--bg-paper-alt, oklch(94.6% 0.014 82))" />
            </linearGradient>
            <clipPath id={`${uid}-q-rim`}>
              <rect x="0" y="0" width="120" height="63" />
            </clipPath>
          </defs>
          <g clipPath={`url(#${uid}-q-rim)`}>
            {/* Subtle rear curl peeking left */}
            <path
              d="M24 22C16 25 13 36 13 54V66H24V22Z"
              fill="var(--bg-paper-alt, oklch(94.6% 0.014 82))"
              stroke="var(--ink, oklch(18% 0.014 60))"
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
            {/* Top half of folded paper head peering over rim */}
            <path
              d="M24 14.5L78.5 10.5L101.5 31.5V66H24V14.5Z"
              fill={`url(#${uid}-q-paper)`}
              stroke="var(--ink, oklch(18% 0.014 60))"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            {/* Crease shadow beneath crooked corner */}
            <path
              d="M74 33.5L100.5 31.5L100.5 38.5L77 38L74 33.5Z"
              fill="var(--ink, oklch(18% 0.014 60))"
              fillOpacity="0.1"
            />
            {/* Crooked folded top-right corner */}
            <path
              d="M78.5 10.5L75.2 33.4L101.5 31.5L78.5 10.5Z"
              fill="var(--bg-paper-alt, oklch(94.6% 0.014 82))"
              stroke="var(--ink, oklch(18% 0.014 60))"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            {/* Tiny faint top highlight along upper-left edge */}
            <path
              d="M26 16.5L76.4 12.8"
              stroke="oklch(100% 0 0)"
              strokeOpacity="0.7"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            {/* Two watchful dark oval eyes peering downward toward the tray interior */}
            <motion.g
              animate={
                reducedMotion
                  ? undefined
                  : {
                      scaleY: blinking ? 0.14 : 1,
                    }
              }
              transition={{ duration: 0.11 }}
              style={{ transformOrigin: "58px 47px" }}
            >
              <ellipse
                cx="47.5"
                cy="47.5"
                rx="5.2"
                ry="7.4"
                fill="var(--ink, oklch(18% 0.014 60))"
              />
              <ellipse
                cx="46.1"
                cy="44.8"
                rx="1.4"
                ry="1.8"
                fill="var(--bg-card, oklch(98.6% 0.008 85))"
                fillOpacity="0.45"
              />
              <ellipse
                cx="70.5"
                cy="46.2"
                rx="4.85"
                ry="7.0"
                fill="var(--ink, oklch(18% 0.014 60))"
              />
              <ellipse
                cx="69.2"
                cy="43.6"
                rx="1.3"
                ry="1.65"
                fill="var(--bg-card, oklch(98.6% 0.008 85))"
                fillOpacity="0.45"
              />
            </motion.g>
          </g>
          {/* Thin hairline representing tray rim edge touch */}
          <line
            x1="12"
            y1="63"
            x2="108"
            y2="63"
            stroke="var(--acrylic-edge, oklch(52% 0.125 235))"
            strokeWidth="1.5"
            strokeOpacity="0.45"
            strokeLinecap="round"
          />
        </svg>
      </div>
    );
  }

  // Footer pose: seated calmly on the edge of the wordmark looking toward the CTA
  if (pose === "footer") {
    const w = size ?? 108;
    const h = Math.round(w * 1.12);
    return (
      <div
        ref={hostRef}
        className={className}
        style={{ width: w, height: h, display: "inline-flex", lineHeight: 0 }}
        {...a11yProps}
      >
        <svg viewBox="0 0 120 134" width="100%" height="100%" fill="none">
          <defs>
            <linearGradient id={`${uid}-f-paper`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="oklch(99.2% 0.005 85)" />
              <stop offset="72%" stopColor="var(--bg-card, oklch(98.6% 0.008 85))" />
              <stop offset="100%" stopColor="var(--bg-paper-alt, oklch(94.6% 0.014 82))" />
            </linearGradient>
          </defs>
          {/* Contact shadow sitting flat on wordmark edge */}
          <ellipse
            cx="62"
            cy="122"
            rx="38"
            ry="6.5"
            fill="var(--ink, oklch(18% 0.014 60))"
            fillOpacity="0.14"
          />
          {/* Curled paper back resting behind */}
          <path
            d="M28 24C14 31 11 52 12 80C12.8 97 19 109 30 113V24Z"
            fill="var(--bg-paper-alt, oklch(94.6% 0.014 82))"
            stroke="var(--ink, oklch(18% 0.014 60))"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Seated body curving gently forward with two unequal folds resting on baseline */}
          <path
            d="M28 19L76 14L97 35V106C97 112 91 118 82 120L71 114L50 121L30 113C27 104 28 84 28 19Z"
            fill={`url(#${uid}-f-paper)`}
            stroke="var(--ink, oklch(18% 0.014 60))"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Soft seated lap crease showing paper strip bending forward */}
          <path
            d="M29 94C48 92 72 92 95 96"
            stroke="var(--ink, oklch(18% 0.014 60))"
            strokeWidth="1.4"
            strokeOpacity="0.16"
            fill="none"
          />
          <path
            d="M29 97L49 120L71 114"
            stroke="var(--ink, oklch(18% 0.014 60))"
            strokeWidth="1.2"
            strokeOpacity="0.18"
            strokeLinejoin="round"
          />
          {/* Crooked top-right fold */}
          <path
            d="M76 14L72.5 36.5L97 35L76 14Z"
            fill="var(--bg-paper-alt, oklch(94.6% 0.014 82))"
            stroke="var(--ink, oklch(18% 0.014 60))"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M72 37L96 35.5L96 42L74.5 41.2L72 37Z"
            fill="var(--ink, oklch(18% 0.014 60))"
            fillOpacity="0.09"
          />
          {/* Calm eyes angled right toward CTA */}
          <motion.g
            animate={reducedMotion ? undefined : { scaleY: blinking ? 0.14 : 1 }}
            transition={{ duration: 0.12 }}
            style={{ transformOrigin: "64px 55px" }}
          >
            <ellipse cx="56" cy="55" rx="4.7" ry="6.8" fill="var(--ink, oklch(18% 0.014 60))" />
            <ellipse cx="77" cy="53.8" rx="4.3" ry="6.3" fill="var(--ink, oklch(18% 0.014 60))" />
          </motion.g>
          {/* Vermilion registration mark */}
          <RegMark x={46} y={81} scale={0.95} />
        </svg>
      </div>
    );
  }

  // Verify pose: watches repaired strip pass through a gauge; one small nod when `verified` triggers.
  if (pose === "verify") {
    const w = size ?? 124;
    const h = Math.round(w * 1.18);
    return (
      <div
        ref={hostRef}
        className={className}
        style={{ width: w, height: h, display: "inline-flex", lineHeight: 0 }}
        {...a11yProps}
      >
        <svg viewBox="0 0 132 156" width="100%" height="100%" fill="none">
          <defs>
            <linearGradient id={`${uid}-v-paper`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="oklch(99.2% 0.005 85)" />
              <stop offset="68%" stopColor="var(--bg-card, oklch(98.6% 0.008 85))" />
              <stop offset="100%" stopColor="var(--bg-paper-alt, oklch(94.6% 0.014 82))" />
            </linearGradient>
          </defs>
          {/* Soft floor shadow */}
          <ellipse
            cx="68"
            cy="144"
            rx="38"
            ry="6.8"
            fill="var(--ink, oklch(18% 0.014 60))"
            fillOpacity="0.14"
          />
          <motion.g
            key={nodSeq}
            initial={nodSeq > 0 ? { y: 0, rotate: 0 } : false}
            animate={
              nodSeq > 0 && !reducedMotion
                ? { y: [0, 7, -1.5, 0], rotate: [0, -4.5, 0.8, 0] }
                : { y: 0, rotate: 0 }
            }
            transition={{ duration: 0.56, ease: [0.22, 1, 0.36, 1] }}
            style={{ transformOrigin: "66px 128px" }}
          >
            {/* Paper curls back on right side for side-3/4 silhouette */}
            <path
              d="M95 26C109 34 114 54 113 84C112 103 107 116 97 124V26Z"
              fill="var(--bg-paper-alt, oklch(94.6% 0.014 82))"
              stroke="var(--ink, oklch(18% 0.014 60))"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            {/* Front folded receipt strip looking left toward gauge */}
            <path
              d="M27 32L51 14L95 20V128L76 116L48 135L27 121V32Z"
              fill={`url(#${uid}-v-paper)`}
              stroke="var(--ink, oklch(18% 0.014 60))"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            {/* Crooked top-left fold facing gauge */}
            <path
              d="M51 14L53.5 34.5L27 32L51 14Z"
              fill="var(--bg-paper-alt, oklch(94.6% 0.014 82))"
              stroke="var(--ink, oklch(18% 0.014 60))"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            {/* Unequal bottom fold crease */}
            <path
              d="M48 135L51 112L76 116"
              stroke="var(--ink, oklch(18% 0.014 60))"
              strokeWidth="1.25"
              strokeOpacity="0.22"
              strokeLinejoin="round"
            />
            {/* Attentive eyes looking left toward the repair gauge */}
            <motion.g
              animate={reducedMotion ? undefined : { scaleY: blinking ? 0.14 : 1 }}
              transition={{ duration: 0.11 }}
              style={{ transformOrigin: "54px 62px" }}
            >
              <ellipse cx="45" cy="63" rx="4.4" ry="6.9" fill="var(--ink, oklch(18% 0.014 60))" />
              <ellipse cx="66" cy="61.5" rx="4.8" ry="7.2" fill="var(--ink, oklch(18% 0.014 60))" />
            </motion.g>
            {/* Registration mark shifts to verified green ring subtly when verified */}
            <RegMark
              x={76}
              y={95}
              scale={0.98}
              color={
                verified
                  ? "var(--verified, oklch(43% 0.12 152))"
                  : "var(--vermilion, oklch(58% 0.195 28))"
              }
            />
          </motion.g>
        </svg>
      </div>
    );
  }

  // Detect pose: gaze shifts forward-right toward incoming strip mismatch.
  if (pose === "detect") {
    const w = size ?? 126;
    const h = Math.round(w * 1.18);
    return (
      <div
        ref={hostRef}
        className={className}
        style={{ width: w, height: h, display: "inline-flex", lineHeight: 0 }}
        {...a11yProps}
      >
        <svg viewBox="0 0 132 156" width="100%" height="100%" fill="none">
          <defs>
            <linearGradient id={`${uid}-d-paper`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="oklch(99.2% 0.005 85)" />
              <stop offset="70%" stopColor="var(--bg-card, oklch(98.6% 0.008 85))" />
              <stop offset="100%" stopColor="var(--bg-paper-alt, oklch(94.6% 0.014 82))" />
            </linearGradient>
          </defs>
          <ellipse
            cx="68"
            cy="144"
            rx="40"
            ry="6.8"
            fill="var(--ink, oklch(18% 0.014 60))"
            fillOpacity="0.14"
          />
          <g transform="rotate(4 66 130)">
            {/* Back curl */}
            <path
              d="M27 24C13 33 10 58 13 92C14.5 110 21 122 30 128V24Z"
              fill="var(--bg-paper-alt, oklch(94.6% 0.014 82))"
              stroke="var(--ink, oklch(18% 0.014 60))"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path
              d="M27 20L80 14L103 36V129L79 116L52 135L27 122V20Z"
              fill={`url(#${uid}-d-paper)`}
              stroke="var(--ink, oklch(18% 0.014 60))"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path
              d="M80 14L76.5 37.5L103 36L80 14Z"
              fill="var(--bg-paper-alt, oklch(94.6% 0.014 82))"
              stroke="var(--ink, oklch(18% 0.014 60))"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <path
              d="M76 38L102 36.5L102 44L78.5 43L76 38Z"
              fill="var(--ink, oklch(18% 0.014 60))"
              fillOpacity="0.1"
            />
            {/* Eyes shifted right/down toward mismatch */}
            <ellipse cx="64" cy="67" rx="4.9" ry="7.2" fill="var(--ink, oklch(18% 0.014 60))" />
            <ellipse cx="86" cy="66" rx="4.4" ry="6.8" fill="var(--ink, oklch(18% 0.014 60))" />
            {/* Tiny vermilion alert glint beside mark */}
            <RegMark x={49} y={98} scale={1.0} />
            <circle
              cx="63"
              cy="94"
              r="2.2"
              fill="var(--vermilion, oklch(58% 0.195 28))"
              fillOpacity="0.7"
            />
          </g>
        </svg>
      </div>
    );
  }

  // Default: `hero` — 3/4 view looking at visitor; paper curls back on itself for real depth;
  // desktop pupils follow pointer within small radius, head follows slightly after.
  const w = size ?? 172;
  const h = Math.round(w * 1.18);
  return (
    <div
      ref={hostRef}
      className={className}
      style={{ width: w, height: h, display: "inline-flex", lineHeight: 0 }}
      {...a11yProps}
    >
      <svg viewBox="0 0 180 212" width="100%" height="100%" fill="none">
        <defs>
          <linearGradient id={`${uid}-h-front`} x1="0.08" y1="0.04" x2="0.92" y2="0.96">
            <stop offset="0%" stopColor="oklch(99.3% 0.004 85)" />
            <stop offset="65%" stopColor="var(--bg-card, oklch(98.6% 0.008 85))" />
            <stop offset="100%" stopColor="var(--bg-paper-alt, oklch(94.6% 0.014 82))" />
          </linearGradient>
          <linearGradient id={`${uid}-h-curl`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="oklch(88% 0.016 78)" />
            <stop offset="55%" stopColor="var(--bg-paper-alt, oklch(94.6% 0.014 82))" />
            <stop offset="100%" stopColor="oklch(83% 0.018 76)" />
          </linearGradient>
        </defs>

        {/* Soft warm-ink contact shadow cast down-right */}
        <ellipse
          cx="98"
          cy="196"
          rx="54"
          ry="9.5"
          fill="var(--ink, oklch(18% 0.014 60))"
          fillOpacity="0.14"
        />
        <ellipse
          cx="93"
          cy="195"
          rx="36"
          ry="5.5"
          fill="var(--ink, oklch(18% 0.014 60))"
          fillOpacity="0.1"
        />

        {/* Entire paper ghost group with subtle delayed head follow */}
        <motion.g
          style={{
            x: reducedMotion ? 0 : headX,
            y: reducedMotion ? 0 : headY,
            rotate: reducedMotion ? 0 : headRotate,
            transformOrigin: "92px 178px",
          }}
        >
          {/* Back curled paper return strip — gives real 3/4 silhouette depth */}
          <path
            d="M44 33C26 39 17 57 17 85V145C17 161 24 171 39 173L49 169V33Z"
            fill={`url(#${uid}-h-curl)`}
            stroke="var(--ink, oklch(18% 0.014 60))"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {/* Inner dark fold crease inside curl */}
          <path
            d="M39 36C31 44 28 60 28 84V146C28 159 33 167 42 170"
            stroke="var(--ink, oklch(18% 0.014 60))"
            strokeWidth="1.2"
            strokeOpacity="0.22"
            fill="none"
          />
          {/* Subtle receipt perforations along far edge */}
          <path
            d="M20.5 72L20.5 76M20.5 84L20.5 88M20.5 96L20.5 100M20.5 108L20.5 112"
            stroke="var(--ink, oklch(18% 0.014 60))"
            strokeWidth="1"
            strokeOpacity="0.2"
            strokeLinecap="round"
          />

          {/* Main front folded receipt strip with two unequal bottom folds */}
          <path
            d="M44 24.5L117 17.5L147 47V176.5L116 159L77 185L44 167.5V24.5Z"
            fill={`url(#${uid}-h-front)`}
            stroke="var(--ink, oklch(18% 0.014 60))"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />

          {/* Right-edge thickness shadow (unified upper-left light) */}
          <path
            d="M140 49V172.5L146 175.8V47L140 49Z"
            fill="var(--ink, oklch(18% 0.014 60))"
            fillOpacity="0.07"
          />

          {/* Subtle upper-left specular highlight along top edge */}
          <path
            d="M47 27.5L114 21"
            stroke="oklch(100% 0 0)"
            strokeOpacity="0.85"
            strokeWidth="2"
            strokeLinecap="round"
          />

          {/* Soft diagonal fold shadow beneath the unequal bottom folds */}
          <path
            d="M45 167L77 184L82 153L116 159L145 175"
            stroke="var(--ink, oklch(18% 0.014 60))"
            strokeWidth="1.25"
            strokeOpacity="0.18"
            fill="none"
            strokeLinejoin="round"
          />
          <path
            d="M77 184L82 153L116 159L114 146L45 166L77 184Z"
            fill="var(--ink, oklch(18% 0.014 60))"
            fillOpacity="0.045"
          />

          {/* Crease shadow tucked under the crooked top-right fold */}
          <path
            d="M111.5 49.5L145.5 47.5L145.5 57L115 56L111.5 49.5Z"
            fill="var(--ink, oklch(18% 0.014 60))"
            fillOpacity="0.11"
          />

          {/* Slightly crooked folded top-right corner */}
          <path
            d="M117 17.5L112 49.8L147 47L117 17.5Z"
            fill="var(--bg-paper-alt, oklch(94.6% 0.014 82))"
            stroke="var(--ink, oklch(18% 0.014 60))"
            strokeWidth="2.3"
            strokeLinejoin="round"
          />

          {/* Faint printed receipt micro-lines on lower-right hem */}
          <g stroke="var(--ink, oklch(18% 0.014 60))" strokeOpacity="0.14" strokeWidth="1.4" strokeLinecap="round">
            <line x1="98" y1="128" x2="128" y2="126.5" />
            <line x1="98" y1="136" x2="121" y2="134.8" />
          </g>

          {/* Vermilion registration mark near lower-left fold */}
          <RegMark x={70} y={131} scale={1.18} />

          {/* Two dark oval eyes with fast pupil tracking & occasional blink */}
          <motion.g
            style={{
              x: reducedMotion ? 0 : pupilX,
              y: reducedMotion ? 0 : pupilY,
            }}
          >
            <motion.g
              animate={reducedMotion ? undefined : { scaleY: blinking ? 0.12 : 1 }}
              transition={{ duration: 0.11 }}
              style={{ transformOrigin: "96px 86px" }}
            >
              <ellipse
                cx="81"
                cy="87"
                rx="6.8"
                ry="10.2"
                fill="var(--ink, oklch(18% 0.014 60))"
              />
              <ellipse
                cx="78.8"
                cy="82.5"
                rx="1.8"
                ry="2.6"
                fill="var(--bg-card, oklch(98.6% 0.008 85))"
                fillOpacity="0.48"
              />
              <ellipse
                cx="113"
                cy="85"
                rx="6.2"
                ry="9.6"
                fill="var(--ink, oklch(18% 0.014 60))"
              />
              <ellipse
                cx="111"
                cy="80.8"
                rx="1.6"
                ry="2.3"
                fill="var(--bg-card, oklch(98.6% 0.008 85))"
                fillOpacity="0.48"
              />
            </motion.g>
          </motion.g>
        </motion.g>
      </svg>
    </div>
  );
}
