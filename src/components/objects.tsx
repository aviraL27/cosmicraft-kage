"use client";
import { useReducedMotion } from "./use-reduced-motion";

import { useEffect, useId, useRef, useState } from "react";
import { animate, motion, useInView, useMotionValue, useMotionValueEvent, useTransform } from "framer-motion";
import { GhostMascot } from "./mascot";

function clamp01(value: number) {
  return Math.max(0, Math.min(1, value));
}

function Crosshair({
  x,
  y,
  r = 6,
  color,
  strokeWidth = 1.6,
  dashed = false,
}: {
  x: number;
  y: number;
  r?: number;
  color: string;
  strokeWidth?: number;
  dashed?: boolean;
}) {
  return (
    <g transform={`translate(${x}, ${y})`}>
      <circle
        cx="0"
        cy="0"
        r={r}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeDasharray={dashed ? "2.4 2" : undefined}
      />
      <line
        x1={-r - 4}
        y1="0"
        x2={r + 4}
        y2="0"
        stroke={color}
        strokeWidth={strokeWidth * 0.9}
        strokeLinecap="round"
      />
      <line
        x1="0"
        y1={-r - 4}
        x2="0"
        y2={r + 4}
        stroke={color}
        strokeWidth={strokeWidth * 0.9}
        strokeLinecap="round"
      />
      <circle cx="0" cy="0" r={Math.max(1.8, r * 0.28)} fill={color} />
    </g>
  );
}

/* ==========================================================================
   1. HeroReaderScene
   3/4 mechanical event reader + narrow paper strip passing through &
   disappearing behind guide / emerging on other side + GhostMascot (hero).
   ========================================================================== */

export interface HeroReaderSceneProps {
  className?: string;
  active?: boolean;
}

export function HeroReaderScene({
  className,
  active = true,
}: HeroReaderSceneProps) {
  const uid = useId().replace(/:/g, "");
  const reducedMotion = useReducedMotion() ?? false;

  const host=useRef<HTMLDivElement>(null);
  const visible=useInView(host,{amount:0.2});
  const clock=useMotionValue(0);
  const played=useRef(false);
  const [take,setTake]=useState(0);
  const [phase,setPhase]=useState(0);
  // All values below are sampled from the same clock, in seconds.
  useEffect(()=>{
    if(reducedMotion){clock.set(2.9);return;}
    if(!active || !visible){if(played.current)clock.set(2.9);return;}
    if(played.current)return;
    played.current=true;
    clock.set(0);
    const controls=animate(clock,2.9,{duration:2.9,ease:"linear"});
    const finish=()=>{if(document.hidden){controls.stop();clock.set(2.9);}};
    document.addEventListener("visibilitychange",finish);
    return ()=>{controls.stop();document.removeEventListener("visibilitychange",finish);};
  },[active,visible,reducedMotion,take,clock]);
  useMotionValueEvent(clock,"change",t=>setPhase(t<0.57?0:t<0.9?1:t<1.99?2:3));
  const feed=useTransform(clock,[0,.18,.86,1.18,2.9],[0,0,21,25,25]);
  const roll=useTransform(clock,[0,.18,.84,1.14,2.9],[0,0,290,320,320]);
  const camera=useTransform(clock,[0,1.78,2.72],[1.105,1.105,1]);
  const trayX=useTransform(clock,[0,1.46,1.88,2.02], [310,310,-5,0]);
  const headTilt=useTransform(clock,[0,.58,.91,1.45,2.12,2.78],[0,0,-5,-5,9,2]);
  const gateOpacity=useTransform(clock,[.8,.9,1.79,2.02],[0,1,1,0]);
  const tip=useTransform(clock,[0,.16,.86,1.6,2.04,2.18,2.45],[312,312,512,512,544,540,540]);
  const root=useTransform(clock,[0,1.55,2.05,2.18,2.45],[248,248,344,338,340]);
  const bend=useTransform(clock,[0,.83,1.07,1.17,1.61,2.08,2.35],[0,0,100,91,91,-9,0]);
  const fall=useTransform(clock,[0,1.64,2.03,2.16,2.38],[0,0,80,67,74]);
  const ribbon=useTransform(()=>{
    const a=root.get(), b=tip.get(), k=bend.get(), y=258+fall.get(), m=(a+b)/2;
    return `M${a} ${y} C${a+16} ${y+3} ${m-12} ${y+12-k} ${m} ${y+12-k} S${b-8} ${y+30} ${b} ${y+30} l-11 28 C${b-22} ${y+58} ${m+9} ${y+41-k} ${m-10} ${y+41-k} S${a+6} ${y+31} ${a-10} ${y+28} Z`;
  });
  const fieldLabel=useTransform(clock,[0,.55,.83,1.46,1.67,2.7],[0,0,1,1,1,1]);
  const register=useTransform(()=>`translate(${tip.get()-20}px, ${302+fall.get()}px) rotate(12deg)`);
  const gaze=phase===0?{x:0,y:0}:phase===3?{x:.45,y:1}:{x:.98,y:.65};
  return (
    <div ref={host} className={`catch-scene ${className ?? ""}`} data-catch-phase={phase}>
      <div className="catch-caption"><span><i/> {["Reading webhook","Reading webhook","Field mismatch","Quarantined"][phase]}</span><small>Illustrated example</small></div>
      <motion.div className="catch-field" style={{opacity:fieldLabel}}><span>Expected</span> customer_email<br/><span>Received</span> buyer.contact.email</motion.div>
      <motion.div className="catch-camera" style={{scale:camera}}>
      <svg viewBox="0 0 640 424" width="100%" height="100%" fill="none" role="img" aria-label="A webhook receipt jams against a field gate, buckles and drops into a blue quarantine tray.">
        <defs>
          {/* Unified upper-left lighting gradients */}
          <linearGradient id={`${uid}-deck`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="oklch(96.4% 0.01 84)" />
            <stop offset="100%" stopColor="oklch(90.5% 0.014 80)" />
          </linearGradient>
          <linearGradient id={`${uid}-metal-top`} x1="0" y1="0" x2="1" y2="0.8">
            <stop offset="0%" stopColor="oklch(89% 0.008 78)" />
            <stop offset="48%" stopColor="oklch(82% 0.01 76)" />
            <stop offset="100%" stopColor="oklch(74% 0.012 72)" />
          </linearGradient>
          <linearGradient id={`${uid}-metal-front`} x1="0" y1="0" x2="0.2" y2="1">
            <stop offset="0%" stopColor="oklch(76% 0.012 75)" />
            <stop offset="100%" stopColor="oklch(62% 0.014 70)" />
          </linearGradient>
          <linearGradient id={`${uid}-metal-side`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="oklch(60% 0.014 70)" />
            <stop offset="100%" stopColor="oklch(49% 0.015 65)" />
          </linearGradient>
          <linearGradient id={`${uid}-paper-in`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="oklch(99% 0.005 85)" />
            <stop offset="100%" stopColor="oklch(94.2% 0.014 82)" />
          </linearGradient>
          <linearGradient id={`${uid}-paper-out`} x1="0" y1="0" x2="0.8" y2="1">
            <stop offset="0%" stopColor="oklch(99.2% 0.004 85)" />
            <stop offset="72%" stopColor="oklch(96.8% 0.011 85)" />
            <stop offset="100%" stopColor="oklch(91.5% 0.016 80)" />
          </linearGradient>
          <radialGradient id={`${uid}-shadow`} cx="0.5" cy="0.5" r="0.5">
            <stop offset="0%" stopColor="oklch(20% 0.02 60)" stopOpacity="0.2" />
            <stop offset="100%" stopColor="oklch(20% 0.02 60)" stopOpacity="0" />
          </radialGradient>
          {/* Clip paths to occlude strip properly behind metal reader hood */}
          <clipPath id={`${uid}-strip-in-clip`}>
            <polygon points="0,120 236,120 236,340 0,340" />
          </clipPath>
          <clipPath id={`${uid}-strip-out-clip`}>
            <polygon points="292,210 640,210 640,424 292,424" />
          </clipPath>
        </defs>

        {/* Sorting-room tabletop subtle drafting grid */}
        <path
          d="M28 322L616 322L616 392L28 392Z"
          fill="var(--bg-paper-alt, oklch(94.6% 0.014 82))"
          fillOpacity="0.5"
        />
        <line
          x1="28"
          y1="322"
          x2="616"
          y2="322"
          stroke="var(--rule, oklch(83% 0.014 80))"
          strokeWidth="1"
        />
        <g stroke="var(--rule, oklch(83% 0.014 80))" strokeOpacity="0.45" strokeWidth="0.9">
          <line x1="90" y1="322" x2="54" y2="392" />
          <line x1="210" y1="322" x2="188" y2="392" />
          <line x1="330" y1="322" x2="322" y2="392" />
          <line x1="450" y1="322" x2="456" y2="392" />
          <line x1="570" y1="322" x2="590" y2="392" />
        </g>

        {/* Soft down-right contact shadow beneath reader assembly */}
        <path
          d="M150 326L412 326L460 356L190 364Z"
          fill={`url(#${uid}-shadow)`}
        />
        <path
          d="M134 316L388 312L426 336L164 342Z"
          fill="var(--ink, oklch(18% 0.014 60))"
          fillOpacity="0.11"
        />

        {/* Incoming narrow paper strip (disappears behind rear/left metal guide) */}
        <g clipPath={`url(#${uid}-strip-in-clip)`}>
          {/* Strip shadow on table */}
          <path
            d="M36 270L240 248L244 260L42 282Z"
            fill="var(--ink, oklch(18% 0.014 60))"
            fillOpacity="0.08"
          />
          <motion.g style={{x:feed}}>
            {/* Paper edge thickness */}
            <path
              d="M28 242L236 226L236 254L28 272Z"
              fill="oklch(86% 0.016 78)"
              stroke="var(--ink, oklch(18% 0.014 60))"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            {/* Top face of incoming strip */}
            <path
              d="M18 232L238 214L246 236L28 256Z"
              fill={`url(#${uid}-paper-in)`}
              stroke="var(--ink, oklch(18% 0.014 60))"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            {/* Tear-off left edge serration */}
            <text
              x="54"
              y="246"
              transform="rotate(-4.6 54 246)"
              fill="var(--ink-secondary, oklch(40% 0.014 60))"
              fontSize="10.5"
              fontFamily="var(--font-mono, monospace)"
              letterSpacing="0.04em"
            >
              evt_019a · email?
            </text>
            <Crosshair
              x={198}
              y={229}
              r={4.5}
              color="var(--vermilion, oklch(58% 0.195 28))"
              strokeWidth={1.3}
            />
          </motion.g>
        </g>

        {/* Mechanical Event Reader — Back Chassis & Rear Housing */}
        <g>
          {/* Rear vertical deck wall */}
          <path
            d="M196 154L362 140L408 176V312L364 328L196 318Z"
            fill={`url(#${uid}-metal-side)`}
            stroke="var(--ink, oklch(18% 0.014 60))"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Top angled metal deck catching upper-left light */}
          <path
            d="M138 196L196 154L362 140L322 184Z"
            fill={`url(#${uid}-metal-top)`}
            stroke="var(--ink, oklch(18% 0.014 60))"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Specular hairline highlight along top-left chamfer */}
          <line
            x1="143"
            y1="194"
            x2="196"
            y2="156.5"
            stroke="oklch(100% 0 0)"
            strokeOpacity="0.65"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          {/* Recessed slot opening where strip feeds inside */}
          <path
            d="M168 228L258 218L264 252L174 264Z"
            fill="oklch(24% 0.016 60)"
            stroke="var(--ink, oklch(18% 0.014 60))"
            strokeWidth="1.5"
          />
          {/* Brass/steel feed roller peeking inside slot */}
          <ellipse
            cx="224"
            cy="238"
            rx="16"
            ry="7"
            transform="rotate(-7 224 238)"
            fill="oklch(68% 0.04 78)"
            stroke="var(--ink, oklch(18% 0.014 60))"
            strokeWidth="1.2"
          />
          {/* Front right beveled cheek */}
          <path
            d="M322 184L362 140L408 176L368 326L322 318Z"
            fill={`url(#${uid}-metal-side)`}
            stroke="var(--ink, oklch(18% 0.014 60))"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Front machined fascia plate */}
          <path
            d="M138 196L322 184L322 318L138 308Z"
            fill={`url(#${uid}-metal-front)`}
            stroke="var(--ink, oklch(18% 0.014 60))"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Upper inspection window & optical sensor bar */}
          <rect
            x="166"
            y="206"
            width="128"
            height="18"
            rx="3"
            transform="skewY(-3.6)"
            fill="oklch(92% 0.012 82)"
            stroke="var(--ink, oklch(18% 0.014 60))"
            strokeWidth="1.5"
          />
          <line
            x1="178"
            y1="205"
            x2="282"
            y2="198"
            stroke="var(--ink-muted, oklch(54% 0.012 60))"
            strokeWidth="1"
            strokeDasharray="3 3"
          />
          {/* Vermilion registration calibration tick + tiny status dot */}
          <circle cx="286" cy="202" r="4" fill="var(--vermilion)"/>
          <g transform="translate(293 286) skewY(-3)"><circle r="12" fill="var(--ink)" stroke="var(--rule)"/><motion.g style={{rotate:roll,transformOrigin:"0px 0px"}} stroke="var(--bg-card)" strokeWidth="2">{[0,60,120].map(angle=><path key={angle} transform={`rotate(${angle})`} d="M-9 0H9"/>)}</motion.g></g>
          {/* Brushed faceplate fasteners / rivets */}
          {[
            [152, 208],
            [308, 198],
            [152, 294],
            [308, 304],
          ].map(([rx, ry]) => (
            <circle
              key={`${rx}-${ry}`}
              cx={rx}
              cy={ry}
              r="3"
              fill="oklch(84% 0.01 78)"
              stroke="var(--ink, oklch(18% 0.014 60))"
              strokeWidth="1.2"
            />
          ))}

          {/* Front lower steel exit mouth hood (occludes the emerging strip base) */}
          <path
            d="M192 252L308 244L308 272L192 280Z"
            fill="oklch(28% 0.014 60)"
            stroke="var(--ink, oklch(18% 0.014 60))"
            strokeWidth="1.5"
          />
          <path
            d="M184 242L314 234L314 252L184 260Z"
            fill={`url(#${uid}-metal-top)`}
            stroke="var(--ink, oklch(18% 0.014 60))"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          {/* Micro label on reader housing (clears bottom-left rivet at 152,294) */}
          <text
            x="166"
            y="297"
            fill="oklch(96% 0.008 85)"
            fontSize="8.8"
            fontFamily="var(--font-mono, monospace)"
            letterSpacing="0.11em"
          >
            CONTRACT GATE
          </text>
        </g>

        {/* The tray's back and front lips surround the falling receipt. */}
        <motion.g style={{x:trayX}} stroke="var(--catch-blue)" strokeWidth="2" strokeLinejoin="round">
          <path d="M300 344l67-27 213 24-53 49z" fill="var(--catch-glass)"/>
          <path d="M367 317v-14l212 24 1 14z" fill="var(--catch-lip)"/>
        </motion.g>
        <motion.path d={ribbon} fill={`url(#${uid}-paper-out)`} stroke="var(--ink)" strokeWidth="2.4"/>
        <motion.g style={{transform:register}}><Crosshair x={0} y={0} r={7} color="var(--vermilion)"/></motion.g>
        <g transform="translate(514 279)"><path d="M0 -18v45l12-5v-41z" fill="var(--ink)"/><path d="M-3 -18l11-6 7 3-12 6z" fill="var(--vermilion)"/></g>
        <motion.g style={{opacity:gateOpacity}} stroke="var(--vermilion)" strokeWidth="4" strokeLinecap="round"><path d="m496 254 -6-9m18 6 1-13m8 16 9-7"/></motion.g>
        <motion.g style={{x:trayX}} stroke="var(--catch-blue)" strokeWidth="2" strokeLinejoin="round">
          <path d="M300 344l227 32v18l-227-32z" fill="var(--catch-lip)"/>
          <path d="M527 376l53-49v18l-53 49z" fill="var(--catch-glass)"/>
          <text
            x="338"
            y="363"
            transform="rotate(8 338 363)"
            fill="var(--catch-blue)"
            stroke="none"
            fontFamily="var(--font-mono)"
            fontWeight="700"
            fontSize="10.5"
            letterSpacing="0.1em"
          >
            QUARANTINE
          </text>
        </motion.g>
      </svg>
      <motion.div className="catch-ghost" style={{rotate:headTilt}}><GhostMascot pose="hero" interactive={false} lookAt={gaze} label="DriftGuard watching the paper gate"/></motion.div>
      </motion.div>
      {!reducedMotion && <button className="catch-replay" aria-label="Replay opening animation" onClick={()=>{played.current=false;setTake(n=>n+1);}}>↺ Replay</button>}
    </div>
  );
}

/* ==========================================================================
   2. IncomingTokenScene
   Overhead view of an original embossed contactless wallet/payment card &
   receipt token (NO third-party logos) tipping smoothly into a compact reader,
   strip emerging carrying a field name.
   ========================================================================== */

export interface IncomingTokenSceneProps {
  className?: string;
  fieldName?: string;
  active?: boolean;
}

export function IncomingTokenScene({
  className,
  fieldName = "buyer.contact.email",
  active = true,
}: IncomingTokenSceneProps) {
  const uid = useId().replace(/:/g, "");
  const reducedMotion = useReducedMotion() ?? false;

  const sceneRef=useRef<HTMLDivElement>(null);
  const onScreen=useInView(sceneRef);
  active=active && onScreen;
  return (
    <svg
      viewBox="0 0 560 320"
      width="100%"
      className={className}
      fill="none"
      role="img"
      aria-label={`Embossed contactless payment card tipping into a compact reader emitting a strip with ${fieldName}`}
      style={{ display: "block", maxWidth: 600 }}
    >
      <defs>
        <linearGradient id={`${uid}-card`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="oklch(28% 0.016 58)" />
          <stop offset="56%" stopColor="oklch(22% 0.014 58)" />
          <stop offset="100%" stopColor="oklch(16% 0.012 58)" />
        </linearGradient>
        <linearGradient id={`${uid}-chip`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="oklch(86% 0.05 82)" />
          <stop offset="100%" stopColor="oklch(68% 0.06 72)" />
        </linearGradient>
        <linearGradient id={`${uid}-reader`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="oklch(90% 0.009 80)" />
          <stop offset="100%" stopColor="oklch(76% 0.012 74)" />
        </linearGradient>
        <linearGradient id={`${uid}-strip`} x1="0" y1="0" x2="0.8" y2="1">
          <stop offset="0%" stopColor="oklch(99% 0.005 85)" />
          <stop offset="100%" stopColor="oklch(94.2% 0.014 82)" />
        </linearGradient>
        <clipPath id={`${uid}-exit-clip`}>
          <rect x="268" y="138" width="292" height="140" />
        </clipPath>
      </defs>

      {/* Tabletop surface rule lines */}
      <rect
        x="18"
        y="18"
        width="524"
        height="284"
        rx="8"
        fill="var(--bg-paper-alt, oklch(94.6% 0.014 82))"
        fillOpacity="0.45"
        stroke="var(--rule, oklch(83% 0.014 80))"
        strokeWidth="1"
      />

      {/* Contact shadow under card & reader */}
      <rect
        x="248"
        y="74"
        width="102"
        height="182"
        rx="14"
        fill="var(--ink, oklch(18% 0.014 60))"
        fillOpacity="0.14"
      />

      {/* Emerging paper strip carrying field name */}
      <g clipPath={`url(#${uid}-exit-clip)`}>
        <motion.g
          animate={active && !reducedMotion ? { x: [0, 14, 0] } : { x: 0 }}
          transition={{ duration: 3.8, repeat: Infinity, ease: "easeInOut" }}
        >
          {/* Strip shadow */}
          <rect
            x="318"
            y="184"
            width="198"
            height="58"
            rx="2"
            fill="var(--ink, oklch(18% 0.014 60))"
            fillOpacity="0.1"
          />
          {/* Thickness edge */}
          <rect
            x="312"
            y="179"
            width="200"
            height="58"
            rx="2"
            fill="oklch(86% 0.016 78)"
            stroke="var(--ink, oklch(18% 0.014 60))"
            strokeWidth="1.4"
          />
          {/* Bright top paper face */}
          <path
            d="M310 174H508L502 186L508 198L502 210L508 222L504 232H310V174Z"
            fill={`url(#${uid}-strip)`}
            stroke="var(--ink, oklch(18% 0.014 60))"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <text
            x="342"
            y="196"
            fill="var(--ink-muted, oklch(54% 0.012 60))"
            fontSize="9"
            fontFamily="var(--font-mono, monospace)"
            letterSpacing="0.08em"
          >
            EMITTED FIELD
          </text>
          <text
            x="342"
            y="214"
            fill="var(--ink, oklch(18% 0.014 60))"
            fontSize="11.5"
            fontFamily="var(--font-mono, monospace)"
            fontWeight="600"
          >
            {fieldName}
          </text>
          <Crosshair
            x={482}
            y={204}
            r={4.2}
            color="var(--vermilion, oklch(58% 0.195 28))"
            strokeWidth={1.3}
          />
        </motion.g>
      </g>

      {/* Compact overhead desktop reader */}
      <g>
        <rect
          x="236"
          y="60"
          width="104"
          height="184"
          rx="12"
          fill={`url(#${uid}-reader)`}
          stroke="var(--ink, oklch(18% 0.014 60))"
          strokeWidth="2"
        />
        {/* Upper-left bevel rim highlight */}
        <path
          d="M248 63H328"
          stroke="oklch(100% 0 0)"
          strokeOpacity="0.8"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        {/* Reader card-entry slot on left */}
        <rect
          x="248"
          y="92"
          width="10"
          height="120"
          rx="4"
          fill="oklch(22% 0.014 60)"
        />
        {/* Reader strip-exit slot on right */}
        <rect
          x="320"
          y="170"
          width="10"
          height="64"
          rx="3"
          fill="oklch(22% 0.014 60)"
        />
        {/* Embossed contactless target zone */}
        <circle
          cx="290"
          cy="118"
          r="19"
          fill="none"
          stroke="var(--ink, oklch(18% 0.014 60))"
          strokeOpacity="0.22"
          strokeWidth="1.2"
          strokeDasharray="3 3"
        />
        <g stroke="var(--ink, oklch(18% 0.014 60))" strokeOpacity="0.55" strokeWidth="1.6" strokeLinecap="round" fill="none">
          <path d="M284 113 A7 7 0 0 1 284 123" />
          <path d="M289 109 A12 12 0 0 1 289 127" />
          <path d="M294 105 A17 17 0 0 1 294 131" />
        </g>
        {/* Status LED dot */}
        <circle
          cx="290"
          cy="158"
          r="4"
          fill="var(--vermilion, oklch(58% 0.195 28))"
        />
        <text
          x="290"
          y="224"
          textAnchor="middle"
          fill="var(--ink-secondary, oklch(40% 0.014 60))"
          fontSize="8.5"
          fontFamily="var(--font-mono, monospace)"
          letterSpacing="0.14em"
        >
          HOOK IN
        </text>
      </g>

      {/* Original embossed contactless payment card (NO third-party logos) */}
      <motion.g
        style={{ transformOrigin: "238px 150px" }}
        animate={
          active && !reducedMotion
            ? { rotate: [-9, -3, -9], x: [0, 10, 0] }
            : { rotate: -6, x: 0 }
        }
        transition={{ duration: 4.2, repeat: Infinity, ease: "easeInOut" }}
      >
        {/* Card cast shadow */}
        <rect
          x="52"
          y="96"
          width="198"
          height="124"
          rx="12"
          fill="var(--ink, oklch(18% 0.014 60))"
          fillOpacity="0.18"
        />
        {/* Card edge thickness */}
        <rect
          x="45"
          y="89"
          width="198"
          height="124"
          rx="12"
          fill="oklch(12% 0.01 58)"
          stroke="var(--ink, oklch(18% 0.014 60))"
          strokeWidth="1.5"
        />
        {/* Card main matte face */}
        <rect
          x="42"
          y="84"
          width="198"
          height="124"
          rx="12"
          fill={`url(#${uid}-card)`}
          stroke="var(--ink, oklch(18% 0.014 60))"
          strokeWidth="1.6"
        />
        {/* Diagonal subtle matte sheen */}
        <path
          d="M54 84L138 84L88 208L42 208V96C42 89 47 84 54 84Z"
          fill="oklch(100% 0 0)"
          fillOpacity="0.05"
        />
        {/* Metallic embossed EMV chip plate */}
        <rect
          x="64"
          y="122"
          width="34"
          height="26"
          rx="4"
          fill={`url(#${uid}-chip)`}
          stroke="oklch(42% 0.04 68)"
          strokeWidth="1.1"
        />
        <path
          d="M64 135H98M78 122V148M86 122V148"
          stroke="oklch(42% 0.04 68)"
          strokeWidth="0.9"
          strokeOpacity="0.65"
        />
        {/* Contactless wave arcs (bespoke geometric) */}
        <g transform="translate(206, 114)" stroke="oklch(92% 0.01 80)" strokeOpacity="0.72" strokeWidth="1.6" strokeLinecap="round" fill="none">
          <path d="M-4 -4 A6 6 0 0 1 -4 4" />
          <path d="M1 -8 A11 11 0 0 1 1 8" />
          <path d="M6 -12 A16 16 0 0 1 6 12" />
        </g>
        {/* Minimal original receipt-fold emblem (no brand logo) */}
        <path
          d="M64 98H80L86 104V112H64V98Z"
          fill="none"
          stroke="var(--vermilion, oklch(58% 0.195 28))"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        {/* Embossed numeric dot groups */}
        {[64, 108, 152, 196].map((gx, gi) => (
          <g key={gx} transform={`translate(${gx}, 172)`} fill="oklch(90% 0.008 82)" fillOpacity={gi === 3 ? 0.92 : 0.45}>
            <circle cx="0" cy="0" r="2.2" />
            <circle cx="8" cy="0" r="2.2" />
            <circle cx="16" cy="0" r="2.2" />
            <circle cx="24" cy="0" r="2.2" />
          </g>
        ))}
        {/* Card label */}
        <text
          x="64"
          y="194"
          fill="oklch(76% 0.012 80)"
          fontSize="8.5"
          fontFamily="var(--font-mono, monospace)"
          letterSpacing="0.14em"
        >
          EVENT TOKEN · CHECKOUT
        </text>
      </motion.g>
    </svg>
  );
}

/* ==========================================================================
   3. MismatchTrayScene
   Full-width visual showing customer_email (contract) vs buyer.contact.email
   (incoming) registration marks visibly missing each other based on `progress`
   (0..1), strip diverting into the blue translucent acrylic quarantine tray
   with GhostMascot (`pose="quarantine"`) peering over the rim.
   ========================================================================== */

export interface MismatchTraySceneProps {
  /** Normalized progress 0..1 (e.g. from scroll or interactive control). */
  progress?: number;
  className?: string;
  expectedField?: string;
  incomingField?: string;
}

export function MismatchTrayScene({
  progress = 0.72,
  className,
  expectedField = "customer_email",
  incomingField = "buyer.contact.email",
}: MismatchTraySceneProps) {
  const uid = useId().replace(/:/g, "");
  const p = clamp01(progress);

  // Stage 0 -> 0.45: incoming strip approaches contract crosshair & visibly misses.
  const approachT = clamp01(p / 0.45);
  // Stage 0.45 -> 1: lateral slide into the blue translucent acrylic tray with definite stop.
  const trayT = clamp01((p - 0.45) / 0.55);
  // Smooth ease-out curve for crisp mechanical stopping at tray bumper.
  const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
  const stripSlideX = -86 + easeOut(approachT) * 144 + easeOut(trayT) * 246;
  const stripSlideY = easeOut(trayT) * 102;
  const stripTilt = easeOut(trayT) * 2.4;

  const contractX = 278;
  const incomingMarkX = 160 + stripSlideX + 188;
  const showMismatchCaliper = p > 0.25 && p < 0.78;
  const caliperOpacity =
    p < 0.45 ? clamp01((p - 0.25) / 0.16) : clamp01((0.78 - p) / 0.22);

  // Diverter gate pivots gently open as strip enters quarantine tray.
  const gateAngle = easeOut(trayT) * -28;

  return (
    <div
      className={className}
      style={{
        position: "relative",
        width: "100%",
        maxWidth: 960,
        margin: "0 auto",
      }}
    >
      <svg
        viewBox="0 0 880 390"
        width="100%"
        height="100%"
        fill="none"
        role="img"
        aria-label={`Registration marks missing each other between ${expectedField} and ${incomingField}, diverting the strip into the translucent blue acrylic quarantine tray`}
        style={{ display: "block" }}
      >
        <defs>
          <linearGradient id={`${uid}-paper-strip`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="oklch(99.2% 0.005 85)" />
            <stop offset="100%" stopColor="oklch(94.8% 0.014 82)" />
          </linearGradient>
          <linearGradient id={`${uid}-acrylic-front`} x1="0" y1="0" x2="0.6" y2="1">
            <stop offset="0%" stopColor="oklch(76% 0.1 235)" stopOpacity="0.22" />
            <stop offset="50%" stopColor="oklch(68% 0.11 235)" stopOpacity="0.3" />
            <stop offset="100%" stopColor="oklch(60% 0.12 235)" stopOpacity="0.38" />
          </linearGradient>
          <linearGradient id={`${uid}-acrylic-floor`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="oklch(91% 0.036 235)" stopOpacity="0.68" />
            <stop offset="100%" stopColor="oklch(82% 0.065 235)" stopOpacity="0.58" />
          </linearGradient>
          <linearGradient id={`${uid}-rail`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="oklch(88% 0.009 80)" />
            <stop offset="100%" stopColor="oklch(72% 0.012 74)" />
          </linearGradient>
        </defs>

        {/* Sorting bench background guide lines */}
        <line
          x1="28"
          y1="142"
          x2="852"
          y2="142"
          stroke="var(--rule, oklch(83% 0.014 80))"
          strokeWidth="1"
          strokeDasharray="4 4"
        />
        <line
          x1="28"
          y1="212"
          x2="498"
          y2="212"
          stroke="var(--rule, oklch(83% 0.014 80))"
          strokeWidth="1"
        />

        {/* Contract upper guide strip (fixed reference) */}
        <g>
          {/* Contract rail shadow */}
          <rect
            x="92"
            y="72"
            width="340"
            height="58"
            rx="4"
            fill="var(--ink, oklch(18% 0.014 60))"
            fillOpacity="0.09"
          />
          {/* Contract rail housing */}
          <rect
            x="88"
            y="64"
            width="340"
            height="58"
            rx="4"
            fill={`url(#${uid}-rail)`}
            stroke="var(--ink, oklch(18% 0.014 60))"
            strokeWidth="1.8"
          />
          {/* Contract paper strip pinned inside */}
          <rect
            x="102"
            y="74"
            width="312"
            height="38"
            rx="2"
            fill="var(--bg-card, oklch(98.6% 0.008 85))"
            stroke="var(--ink, oklch(18% 0.014 60))"
            strokeWidth="1.3"
          />
          <text
            x="118"
            y="91"
            fill="var(--ink-muted, oklch(54% 0.012 60))"
            fontSize="9"
            fontFamily="var(--font-mono, monospace)"
            letterSpacing="0.1em"
          >
            CONTRACT EXPECTS
          </text>
          <text
            x="118"
            y="105"
            fill="var(--ink, oklch(18% 0.014 60))"
            fontSize="12"
            fontFamily="var(--font-mono, monospace)"
            fontWeight="600"
          >
            {expectedField}
          </text>
          {/* Fixed contract registration crosshair */}
          <Crosshair
            x={contractX}
            y={93}
            r={7}
            color="var(--ink, oklch(18% 0.014 60))"
            strokeWidth={1.6}
          />
          {/* Vertical reference plumb line */}
          <line
            x1={contractX}
            y1="106"
            x2={contractX}
            y2="206"
            stroke="var(--ink, oklch(18% 0.014 60))"
            strokeOpacity="0.28"
            strokeWidth="1.1"
            strokeDasharray="3 3"
          />
        </g>

        {/* Mechanical diverter gate arm */}
        <g transform={`translate(454, 152) rotate(${gateAngle})`}>
          <rect
            x="-6"
            y="-6"
            width="86"
            height="14"
            rx="7"
            fill={`url(#${uid}-rail)`}
            stroke="var(--ink, oklch(18% 0.014 60))"
            strokeWidth="1.6"
          />
          <circle
            cx="2"
            cy="1"
            r="4.2"
            fill="var(--bg-card, oklch(98.6% 0.008 85))"
            stroke="var(--ink, oklch(18% 0.014 60))"
            strokeWidth="1.4"
          />
        </g>
        <text
          x="442"
          y="132"
          fill="var(--ink-muted, oklch(54% 0.012 60))"
          fontSize="9"
          fontFamily="var(--font-mono, monospace)"
          letterSpacing="0.08em"
        >
          DIVERTER
        </text>

        {/* ===== Blue Translucent Acrylic Quarantine Tray — BACK WALL & FLOOR ===== */}
        <g>
          {/* Soft shadow under acrylic tray */}
          <path
            d="M498 336L824 336L846 352L518 352Z"
            fill="var(--ink, oklch(18% 0.014 60))"
            fillOpacity="0.14"
          />
          {/* Tray back wall */}
          <path
            d="M506 200L816 200L828 228L494 228Z"
            fill="var(--acrylic, oklch(72% 0.105 235 / 0.28))"
            stroke="var(--acrylic-edge, oklch(52% 0.125 235))"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          {/* Tray interior frosted floor with subtle stop ribs */}
          <path
            d="M494 228L828 228L828 332L494 332Z"
            fill={`url(#${uid}-acrylic-floor)`}
            stroke="var(--acrylic-edge, oklch(52% 0.125 235))"
            strokeWidth="1.5"
          />
          {[560, 626, 692, 758].map((rx) => (
            <line
              key={rx}
              x1={rx}
              y1="234"
              x2={rx}
              y2="326"
              stroke="var(--acrylic-edge, oklch(52% 0.125 235))"
              strokeOpacity="0.22"
              strokeWidth="1"
            />
          ))}
          {/* Definite mechanical bumper stop inside right end of tray */}
          <rect
            x="798"
            y="246"
            width="12"
            height="68"
            rx="3"
            fill="var(--acrylic-edge, oklch(52% 0.125 235))"
            fillOpacity="0.48"
            stroke="var(--acrylic-edge, oklch(52% 0.125 235))"
            strokeWidth="1.2"
          />
        </g>

        {/* GhostMascot peering OVER the top rim of the blue translucent acrylic tray */}
        {/* Placed behind the front acrylic rim so ONLY eyes & crooked folded corner show */}
        <foreignObject x="612" y="138" width="128" height="72" style={{ overflow: "visible" }}>
          <GhostMascot
            pose="quarantine"
            size={128}
            label="DriftGuard ghost peering over the quarantine tray rim"
          />
        </foreignObject>

        {/* ===== Incoming Event Strip (slides laterally into quarantine tray) ===== */}
        <g
          transform={`translate(${stripSlideX}, ${stripSlideY}) rotate(${stripTilt} 280 180)`}
        >
          {/* Contact shadow beneath strip */}
          <rect
            x="166"
            y="165"
            width="230"
            height="48"
            rx="3"
            fill="var(--ink, oklch(18% 0.014 60))"
            fillOpacity="0.11"
          />
          {/* Paper edge thickness */}
          <rect
            x="162"
            y="160"
            width="230"
            height="48"
            rx="3"
            fill="oklch(86% 0.016 78)"
            stroke="var(--ink, oklch(18% 0.014 60))"
            strokeWidth="1.4"
          />
          {/* Bright strip top face */}
          <rect
            x="160"
            y="156"
            width="230"
            height="48"
            rx="3"
            fill={`url(#${uid}-paper-strip)`}
            stroke="var(--ink, oklch(18% 0.014 60))"
            strokeWidth="1.7"
          />
          <text
            x="174"
            y="174"
            fill="var(--ink-muted, oklch(54% 0.012 60))"
            fontSize="8.8"
            fontFamily="var(--font-mono, monospace)"
            letterSpacing="0.09em"
          >
            INCOMING EVENT
          </text>
          <text
            x="174"
            y="192"
            fill="var(--ink, oklch(18% 0.014 60))"
            fontSize="11.5"
            fontFamily="var(--font-mono, monospace)"
            fontWeight="600"
          >
            {incomingField}
          </text>
          {/* Incoming vermilion registration mark */}
          <Crosshair
            x={348}
            y={180}
            r={6.5}
            color="var(--vermilion, oklch(58% 0.195 28))"
            strokeWidth={1.6}
          />
        </g>

        {/* Mismatch gap caliper measuring offset between registration marks */}
        {showMismatchCaliper ? (
          <g opacity={caliperOpacity}>
            <line
              x1={contractX}
              y1="142"
              x2={Math.max(contractX + 24, Math.min(incomingMarkX, 468))}
              y2="142"
              stroke="var(--vermilion, oklch(58% 0.195 28))"
              strokeWidth="1.8"
            />
            <line
              x1={contractX}
              y1="136"
              x2={contractX}
              y2="148"
              stroke="var(--vermilion, oklch(58% 0.195 28))"
              strokeWidth="1.8"
            />
            <line
              x1={Math.max(contractX + 24, Math.min(incomingMarkX, 468))}
              y1="136"
              x2={Math.max(contractX + 24, Math.min(incomingMarkX, 468))}
              y2="148"
              stroke="var(--vermilion, oklch(58% 0.195 28))"
              strokeWidth="1.8"
            />
            <rect
              x={contractX + 18}
              y="120"
              width="98"
              height="18"
              rx="3"
              fill="var(--vermilion-soft, oklch(92% 0.045 28))"
              stroke="var(--vermilion, oklch(58% 0.195 28))"
              strokeWidth="1"
            />
            <text
              x={contractX + 67}
              y="132.5"
              textAnchor="middle"
              fill="var(--vermilion, oklch(58% 0.195 28))"
              fontSize="9"
              fontFamily="var(--font-mono, monospace)"
              fontWeight="600"
              letterSpacing="0.06em"
            >
              MARKS MISS
            </text>
          </g>
        ) : null}

        {/* ===== Blue Translucent Acrylic Quarantine Tray — FRONT WALL (readable interior) ===== */}
        <g pointerEvents="none">
          {/* Translucent front wall overlay */}
          <path
            d="M494 228L828 228L828 332L494 332Z"
            fill={`url(#${uid}-acrylic-front)`}
            stroke="var(--acrylic-edge, oklch(52% 0.125 235))"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Crisp top acrylic rim bevel catching upper-left light */}
          <line
            x1="496"
            y1="229.5"
            x2="826"
            y2="229.5"
            stroke="oklch(100% 0 0)"
            strokeOpacity="0.65"
            strokeWidth="2.4"
          />
          {/* Subtle diagonal acrylic reflection streak */}
          <path
            d="M524 230L562 230L518 330L496 330Z"
            fill="oklch(100% 0 0)"
            fillOpacity="0.16"
          />
          <path
            d="M726 230L744 230L700 330L682 330Z"
            fill="oklch(100% 0 0)"
            fillOpacity="0.12"
          />
          {/* Engraved tray label on front acrylic face */}
          <text
            x="514"
            y="318"
            fill="var(--acrylic-edge, oklch(52% 0.125 235))"
            fontSize="10"
            fontFamily="var(--font-mono, monospace)"
            fontWeight="600"
            letterSpacing="0.14em"
          >
            QUARANTINE TRAY · HELD FOR REPAIR
          </text>
          {/* Definite side wall thickness strip */}
          <path
            d="M828 228L838 214L838 318L828 332Z"
            fill="var(--acrylic-edge, oklch(52% 0.125 235))"
            fillOpacity="0.28"
            stroke="var(--acrylic-edge, oklch(52% 0.125 235))"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
        </g>

        {/* Bottom caption progress rule */}
        <line
          x1="88"
          y1="358"
          x2="454"
          y2="358"
          stroke="var(--rule, oklch(83% 0.014 80))"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <line
          x1="88"
          y1="358"
          x2={88 + 366 * p}
          y2="358"
          stroke="var(--vermilion, oklch(58% 0.195 28))"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <text
          x="88"
          y="376"
          fill="var(--ink-muted, oklch(54% 0.012 60))"
          fontSize="9.5"
          fontFamily="var(--font-mono, monospace)"
          letterSpacing="0.06em"
        >
          {p < 0.45
            ? "01 · DETECTING MARK OFFSET"
            : p < 0.85
              ? "02 · SLIDING TO QUARANTINE TRAY"
              : "03 · HELD SAFELY AT BUMPER STOP"}
        </text>
      </svg>
    </div>
  );
}

/* ==========================================================================
   4. RepairBenchObject
   Tactile paper strip & alignment gauge responding to stage:
   "original" | "patch" | "result", with GhostMascot (`pose="verify"`).
   ========================================================================== */

export interface RepairBenchObjectProps {
  stage?: "original" | "patch" | "result";
  className?: string;
  expectedField?: string;
  incomingField?: string;
  verified?: boolean;
}

export function RepairBenchObject({
  stage = "original",
  className,
  expectedField = "customer_email",
  incomingField = "buyer.contact.email",
  verified,
}: RepairBenchObjectProps) {
  const uid = useId().replace(/:/g, "");
  const reducedMotion = useReducedMotion() ?? false;
  const isVerified = verified ?? stage === "result";

  // Alignment shifts cleanly across stages.
  const incomingOffsetX = stage === "original" ? 68 : stage === "patch" ? 28 : 0;
  const incomingOffsetY = stage === "original" ? 18 : stage === "patch" ? 6 : 0;
  const reticleColor =
    stage === "result"
      ? "var(--verified, oklch(43% 0.12 152))"
      : stage === "patch"
        ? "var(--acrylic-edge, oklch(52% 0.125 235))"
        : "var(--vermilion, oklch(58% 0.195 28))";

  return (
    <div
      className={className}
      style={{
        position: "relative",
        width: "100%",
        maxWidth: 680,
        margin: "0 auto",
      }}
    >
      <svg
        viewBox="0 0 640 310"
        width="100%"
        height="100%"
        fill="none"
        role="img"
        aria-label={`Repair bench showing ${stage} stage mapping ${incomingField} to ${expectedField}`}
        style={{ display: "block" }}
      >
        <defs>
          <linearGradient id={`${uid}-gauge`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="oklch(89% 0.009 80)" />
            <stop offset="100%" stopColor="oklch(74% 0.012 74)" />
          </linearGradient>
          <linearGradient id={`${uid}-strip`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="oklch(99.2% 0.004 85)" />
            <stop offset="100%" stopColor="oklch(94.6% 0.014 82)" />
          </linearGradient>
        </defs>

        {/* Bench mat */}
        <rect
          x="16"
          y="22"
          width="468"
          height="264"
          rx="10"
          fill="var(--bg-paper-alt, oklch(94.6% 0.014 82))"
          fillOpacity="0.65"
          stroke="var(--rule, oklch(83% 0.014 80))"
          strokeWidth="1.2"
        />
        {/* Millimeter ticks along upper edge */}
        <g stroke="var(--rule-strong, oklch(68% 0.016 75))" strokeOpacity="0.55" strokeWidth="1">
          {Array.from({ length: 19 }).map((_, idx) => (
            <line
              key={idx}
              x1={44 + idx * 22}
              y1="22"
              x2={44 + idx * 22}
              y2={idx % 4 === 0 ? "36" : "29"}
            />
          ))}
        </g>

        {/* Upper fixed contract strip */}
        <g>
          <rect
            x="48"
            y="72"
            width="368"
            height="50"
            rx="3"
            fill="var(--ink, oklch(18% 0.014 60))"
            fillOpacity="0.09"
          />
          <rect
            x="44"
            y="66"
            width="368"
            height="50"
            rx="3"
            fill={`url(#${uid}-strip)`}
            stroke="var(--ink, oklch(18% 0.014 60))"
            strokeWidth="1.6"
          />
          <text
            x="60"
            y="84"
            fill="var(--ink-muted, oklch(54% 0.012 60))"
            fontSize="8.8"
            fontFamily="var(--font-mono, monospace)"
            letterSpacing="0.1em"
          >
            TARGET CONTRACT
          </text>
          <text
            x="60"
            y="102"
            fill="var(--ink, oklch(18% 0.014 60))"
            fontSize="12"
            fontFamily="var(--font-mono, monospace)"
            fontWeight="600"
          >
            {expectedField}
          </text>
          <Crosshair x={298} y={91} r={6.5} color="var(--ink, oklch(18% 0.014 60))" />
        </g>

        {/* Shifting incoming strip */}
        <motion.g
          animate={{ x: incomingOffsetX, y: incomingOffsetY }}
          transition={
            reducedMotion
              ? { duration: 0 }
              : { type: "spring", stiffness: 180, damping: 22 }
          }
        >
          <rect
            x="48"
            y="164"
            width="334"
            height="52"
            rx="3"
            fill="var(--ink, oklch(18% 0.014 60))"
            fillOpacity="0.1"
          />
          <rect
            x="44"
            y="158"
            width="334"
            height="52"
            rx="3"
            fill={`url(#${uid}-strip)`}
            stroke="var(--ink, oklch(18% 0.014 60))"
            strokeWidth="1.7"
          />
          <text
            x="60"
            y="176"
            fill="var(--ink-muted, oklch(54% 0.012 60))"
            fontSize="8.8"
            fontFamily="var(--font-mono, monospace)"
            letterSpacing="0.1em"
          >
            {stage === "result" ? "REPAIRED STRIP" : "INCOMING PAYLOAD"}
          </text>
          <text
            x="60"
            y="195"
            fill="var(--ink, oklch(18% 0.014 60))"
            fontSize="11.5"
            fontFamily="var(--font-mono, monospace)"
            fontWeight="600"
          >
            {stage === "result" ? expectedField : incomingField}
          </text>
          <Crosshair
            x={298}
            y={184}
            r={6.5}
            color={
              stage === "result"
                ? "var(--verified, oklch(43% 0.12 152))"
                : "var(--vermilion, oklch(58% 0.195 28))"
            }
          />
        </motion.g>

        {/* Mapping shim overlay visible during `patch` stage */}
        <motion.g
          animate={{ opacity: stage === "patch" ? 1 : 0, y: stage === "patch" ? 0 : 8 }}
          transition={reducedMotion ? { duration: 0 } : { duration: 0.28 }}
          pointerEvents="none"
        >
          <rect
            x="76"
            y="124"
            width="284"
            height="30"
            rx="4"
            fill="var(--acrylic, oklch(72% 0.105 235 / 0.28))"
            stroke="var(--acrylic-edge, oklch(52% 0.125 235))"
            strokeWidth="1.4"
            strokeDasharray="4 2.5"
          />
          <text
            x="218"
            y="142.5"
            textAnchor="middle"
            fill="var(--acrylic-edge, oklch(52% 0.125 235))"
            fontSize="9.5"
            fontFamily="var(--font-mono, monospace)"
            fontWeight="600"
            letterSpacing="0.06em"
          >
            PATCH: {incomingField} → {expectedField}
          </text>
        </motion.g>

        {/* Brushed metal vertical alignment gauge rail */}
        <g>
          <rect
            x="286"
            y="48"
            width="24"
            height="204"
            rx="4"
            fill="var(--ink, oklch(18% 0.014 60))"
            fillOpacity="0.08"
            transform="translate(4, 5)"
          />
          <rect
            x="286"
            y="48"
            width="24"
            height="204"
            rx="4"
            fill={`url(#${uid}-gauge)`}
            fillOpacity="0.34"
            stroke={reticleColor}
            strokeWidth="1.8"
          />
          {/* Center hairline alignment beam */}
          <line
            x1="298"
            y1="52"
            x2="298"
            y2="248"
            stroke={reticleColor}
            strokeWidth="1.6"
            strokeDasharray={stage === "result" ? undefined : "4 3"}
          />
        </g>

        {/* Stage badge at bottom-left of bench */}
        <g transform="translate(44, 246)">
          <rect
            x="0"
            y="0"
            width="172"
            height="24"
            rx="4"
            fill={
              stage === "result"
                ? "var(--verified-soft, oklch(91% 0.04 152))"
                : stage === "patch"
                  ? "var(--acrylic-soft, oklch(92% 0.032 235))"
                  : "var(--vermilion-soft, oklch(92% 0.045 28))"
            }
            stroke={reticleColor}
            strokeWidth="1.2"
          />
          <text
            x="86"
            y="15.5"
            textAnchor="middle"
            fill={reticleColor}
            fontSize="9.5"
            fontFamily="var(--font-mono, monospace)"
            fontWeight="600"
            letterSpacing="0.09em"
          >
            {stage === "result"
              ? "ALIGNED · REPLAY VERIFIED"
              : stage === "patch"
                ? "SHIM · PROPOSED PATCH"
                : "OFFSET · ORIGINAL DRIFT"}
          </text>
        </g>
      </svg>

      {/* GhostMascot watching the strip pass through the gauge; nods when verified */}
      <div
        style={{
          position: "absolute",
          right: "2%",
          bottom: "8%",
          width: "21%",
          maxWidth: 132,
          minWidth: 78,
          pointerEvents: "none",
        }}
      >
        <GhostMascot
          pose="verify"
          verified={isVerified}
          size={132}
          label="DriftGuard ghost verifying aligned strip"
          className="w-full h-auto"
        />
      </div>
    </div>
  );
}

/* ==========================================================================
   5. ApprovalStampObject
   Mechanical metal-hinged stamp hovering above verified strip.
   Supports state: "idle" | "stamping" | "ready" | "delivered" with
   physics-crafted timing (short downward accel → contact hold →
   slight paper compression → slower return).
   ========================================================================== */

export interface ApprovalStampObjectProps {
  state?: "idle" | "stamping" | "ready" | "delivered";
  className?: string;
  onStampComplete?: () => void;
}

export function ApprovalStampObject({
  state = "idle",
  className,
  onStampComplete,
}: ApprovalStampObjectProps) {
  const uid = useId().replace(/:/g, "");
  const reducedMotion = useReducedMotion() ?? false;

  useEffect(() => {
    if (state !== "stamping" || !onStampComplete) return;
    const timer = setTimeout(onStampComplete, reducedMotion ? 120 : 980);
    return () => clearTimeout(timer);
  }, [state, onStampComplete, reducedMotion]);

  const stampText =
    state === "delivered"
      ? "DELIVERED"
      : state === "ready" || state === "stamping"
        ? "READY"
        : "";
  const inkColor =
    state === "delivered"
      ? "var(--verified, oklch(43% 0.12 152))"
      : "var(--vermilion, oklch(58% 0.195 28))";

  return (
    <svg
      viewBox="0 0 460 270"
      width="100%"
      className={className}
      fill="none"
      role="img"
      aria-label={`Mechanical approval stamp in ${state} state`}
      style={{ display: "block", maxWidth: 500 }}
    >
      <defs>
        <linearGradient id={`${uid}-arm`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="oklch(88% 0.008 78)" />
          <stop offset="55%" stopColor="oklch(74% 0.012 72)" />
          <stop offset="100%" stopColor="oklch(58% 0.014 68)" />
        </linearGradient>
        <linearGradient id={`${uid}-handle`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="oklch(34% 0.016 58)" />
          <stop offset="45%" stopColor="oklch(24% 0.014 58)" />
          <stop offset="100%" stopColor="oklch(16% 0.012 58)" />
        </linearGradient>
        <linearGradient id={`${uid}-base`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="oklch(84% 0.01 76)" />
          <stop offset="100%" stopColor="oklch(68% 0.013 70)" />
        </linearGradient>
      </defs>

      {/* Stamp anvil / workbench shadow */}
      <ellipse
        cx="236"
        cy="236"
        rx="184"
        ry="18"
        fill="var(--ink, oklch(18% 0.014 60))"
        fillOpacity="0.12"
      />

      {/* Cork / matte stamp bed under strip */}
      <rect
        x="48"
        y="206"
        width="310"
        height="22"
        rx="4"
        fill="oklch(82% 0.03 72)"
        stroke="var(--ink, oklch(18% 0.014 60))"
        strokeWidth="1.6"
      />

      {/* Verified paper strip — compresses slightly during contact hold & slides on delivered */}
      <motion.g
        style={{ transformOrigin: "194px 206px" }}
        animate={
          reducedMotion
            ? { x: state === "delivered" ? -28 : 0, scaleY: 1 }
            : state === "stamping"
              ? {
                  scaleY: [1, 1, 0.91, 0.91, 1],
                  x: 0,
                }
              : {
                  scaleY: 1,
                  x: state === "delivered" ? -28 : 0,
                }
        }
        transition={
          state === "stamping"
            ? { duration: 0.92, times: [0, 0.24, 0.34, 0.56, 0.78], ease: "easeOut" }
            : { duration: 0.45, ease: [0.22, 1, 0.36, 1] }
        }
      >
        <rect
          x="74"
          y="188"
          width="244"
          height="18"
          rx="2"
          fill="var(--bg-card, oklch(98.6% 0.008 85))"
          stroke="var(--ink, oklch(18% 0.014 60))"
          strokeWidth="1.6"
        />
        <text
          x="88"
          y="200.5"
          fill="var(--ink-secondary, oklch(40% 0.014 60))"
          fontSize="8.8"
          fontFamily="var(--font-mono, monospace)"
        >
          evt_019a · verified patch
        </text>

        {/* Inked registration stamp impression */}
        {stampText ? (
          <motion.g
            initial={state === "stamping" ? { opacity: 0, scale: 1.06 } : false}
            animate={
              state === "stamping"
                ? { opacity: [0, 0, 1, 1], scale: [1.06, 1.06, 1, 1] }
                : { opacity: 1, scale: 1 }
            }
            transition={{ duration: 0.92, times: [0, 0.34, 0.42, 1] }}
            style={{ transformOrigin: "260px 197px" }}
          >
            <rect
              x="216"
              y="191"
              width="90"
              height="12"
              rx="2"
              fill={
                state === "delivered"
                  ? "var(--verified-soft, oklch(91% 0.04 152))"
                  : "var(--vermilion-soft, oklch(92% 0.045 28))"
              }
              stroke={inkColor}
              strokeWidth="1.15"
            />
            <text
              x="261"
              y="200"
              textAnchor="middle"
              fill={inkColor}
              fontSize="7.6"
              fontFamily="var(--font-mono, monospace)"
              fontWeight="700"
              letterSpacing="0.14em"
            >
              {stampText}
            </text>
          </motion.g>
        ) : null}
      </motion.g>

      {/* Solid right-side hinge base tower */}
      <g>
        <path
          d="M342 228L342 128C342 118 350 112 362 112H396C404 112 410 118 410 128V228Z"
          fill={`url(#${uid}-base)`}
          stroke="var(--ink, oklch(18% 0.014 60))"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <line
          x1="346"
          y1="115"
          x2="392"
          y2="115"
          stroke="oklch(100% 0 0)"
          strokeOpacity="0.65"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <text
          x="376"
          y="214"
          textAnchor="middle"
          fill="var(--ink-secondary, oklch(40% 0.014 60))"
          fontSize="7.5"
          fontFamily="var(--font-mono, monospace)"
          letterSpacing="0.12em"
        >
          GATE
        </text>
      </g>

      {/* Mechanical hinged lever arm + rubber stamp die */}
      <motion.g
        style={{ transformOrigin: "366px 136px" }}
        animate={
          reducedMotion
            ? {
                rotate:
                  state === "delivered" ? 26 : state === "ready" ? 22 : 20,
              }
            : state === "stamping"
              ? {
                  // Short downward acceleration -> brief contact hold -> slower return
                  rotate: [24, 0, 0, 22],
                }
              : {
                  rotate:
                    state === "delivered" ? 29 : state === "ready" ? 22 : 25,
                }
        }
        transition={
          state === "stamping"
            ? {
                duration: 0.92,
                times: [0, 0.28, 0.56, 1],
                ease: [0.45, 0, 0.2, 1],
              }
            : { type: "spring", stiffness: 120, damping: 18 }
        }
      >
        {/* Curved steel arm */}
        <path
          d="M366 126H246C236 126 230 132 230 142V156H252V146H366Z"
          fill={`url(#${uid}-arm)`}
          stroke="var(--ink, oklch(18% 0.014 60))"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {/* Stamp head block */}
        <rect
          x="196"
          y="156"
          width="90"
          height="24"
          rx="4"
          fill={`url(#${uid}-arm)`}
          stroke="var(--ink, oklch(18% 0.014 60))"
          strokeWidth="2"
        />
        {/* Rubber die pad */}
        <rect
          x="204"
          y="180"
          width="74"
          height="8"
          rx="2"
          fill={inkColor}
          stroke="var(--ink, oklch(18% 0.014 60))"
          strokeWidth="1.4"
        />
        {/* Turned ergonomic handle */}
        <path
          d="M233 126L230 92C228 76 234 66 241 66C248 66 254 76 252 92L249 126Z"
          fill={`url(#${uid}-handle)`}
          stroke="var(--ink, oklch(18% 0.014 60))"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <ellipse
          cx="241"
          cy="68"
          rx="10"
          ry="4.5"
          fill="oklch(38% 0.016 58)"
          stroke="var(--ink, oklch(18% 0.014 60))"
          strokeWidth="1.4"
        />
      </motion.g>

      {/* Brass hinge axle pin (always layered above arm pivot) */}
      <circle
        cx="366"
        cy="136"
        r="9"
        fill="oklch(82% 0.045 78)"
        stroke="var(--ink, oklch(18% 0.014 60))"
        strokeWidth="2"
      />
      <circle cx="366" cy="136" r="3" fill="var(--ink, oklch(18% 0.014 60))" />

      {/* Subtle status readout */}
      <text
        x="74"
        y="46"
        fill={inkColor}
        fontSize="9.5"
        fontFamily="var(--font-mono, monospace)"
        fontWeight="600"
        letterSpacing="0.12em"
      >
        {state === "delivered"
          ? "STAMP · DELIVERED"
          : state === "ready"
            ? "STAMP · READY TO SEND"
            : state === "stamping"
              ? "STAMP · APPLYING MARK"
              : "STAMP · AWAITING APPROVAL"}
      </text>
    </svg>
  );
}

/* ==========================================================================
   6. RelayCutawayObject
   Compact architectural cutaway of the relay mechanism forwarding
   acknowledged strips to the destination.
   ========================================================================== */

export interface RelayCutawayObjectProps {
  className?: string;
  active?: boolean;
  deliveredCount?: number;
}

export function RelayCutawayObject({
  className,
  active = true,
  deliveredCount,
}: RelayCutawayObjectProps) {
  const uid = useId().replace(/:/g, "");
  const reducedMotion = useReducedMotion() ?? false;

  const sceneRef=useRef<HTMLDivElement>(null);
  const onScreen=useInView(sceneRef);
  active=active && onScreen;
  return (
    <svg
      viewBox="0 0 520 220"
      width="100%"
      className={className}
      fill="none"
      role="img"
      aria-label="Architectural cutaway of the DriftGuard relay mechanism forwarding acknowledged paper strips to the destination"
      style={{ display: "block", maxWidth: 540 }}
    >
      <defs>
        <linearGradient id={`${uid}-shell`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="oklch(86% 0.01 78)" />
          <stop offset="100%" stopColor="oklch(72% 0.013 72)" />
        </linearGradient>
        <linearGradient id={`${uid}-cavity`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="oklch(24% 0.014 60)" />
          <stop offset="100%" stopColor="oklch(32% 0.014 62)" />
        </linearGradient>
        <clipPath id={`${uid}-chute-clip`}>
          <rect x="92" y="64" width="320" height="104" rx="6" />
        </clipPath>
      </defs>

      {/* Floor shadow */}
      <ellipse
        cx="260"
        cy="196"
        rx="208"
        ry="12"
        fill="var(--ink, oklch(18% 0.014 60))"
        fillOpacity="0.11"
      />

      {/* Outer architectural cutaway housing */}
      <rect
        x="76"
        y="46"
        width="352"
        height="140"
        rx="10"
        fill={`url(#${uid}-shell)`}
        stroke="var(--ink, oklch(18% 0.014 60))"
        strokeWidth="2"
      />
      {/* Upper-left bevel */}
      <line
        x1="88"
        y1="49"
        x2="416"
        y2="49"
        stroke="oklch(100% 0 0)"
        strokeOpacity="0.65"
        strokeWidth="1.8"
        strokeLinecap="round"
      />

      {/* Dark recessed interior cutaway cavity */}
      <rect
        x="92"
        y="64"
        width="320"
        height="104"
        rx="6"
        fill={`url(#${uid}-cavity)`}
        stroke="var(--ink, oklch(18% 0.014 60))"
        strokeWidth="1.6"
      />

      {/* Internal sloped chute floor */}
      <path
        d="M92 126L412 152V168H92Z"
        fill="oklch(42% 0.014 62)"
        stroke="oklch(18% 0.014 60)"
        strokeWidth="1.2"
      />

      {/* Moving acknowledged paper strips inside the cutaway */}
      <g clipPath={`url(#${uid}-chute-clip)`}>
        <motion.g
          animate={
            active && !reducedMotion ? { x: [-90, 290] } : { x: 46 }
          }
          transition={{
            duration: 3.6,
            repeat: Infinity,
            ease: "linear",
          }}
        >
          <g transform="rotate(4.6 150 118)">
            <rect
              x="110"
              y="108"
              width="74"
              height="16"
              rx="2"
              fill="var(--bg-card, oklch(98.6% 0.008 85))"
              stroke="var(--ink, oklch(18% 0.014 60))"
              strokeWidth="1.2"
            />
            <circle cx="170" cy="116" r="3" fill="var(--verified, oklch(43% 0.12 152))" />
          </g>
        </motion.g>
        <motion.g
          animate={
            active && !reducedMotion ? { x: [-90, 290] } : { x: 186 }
          }
          transition={{
            duration: 3.6,
            delay: 1.8,
            repeat: Infinity,
            ease: "linear",
          }}
        >
          <g transform="rotate(4.6 150 118)">
            <rect
              x="110"
              y="108"
              width="74"
              height="16"
              rx="2"
              fill="var(--bg-card, oklch(98.6% 0.008 85))"
              stroke="var(--ink, oklch(18% 0.014 60))"
              strokeWidth="1.2"
            />
            <circle cx="170" cy="116" r="3" fill="var(--verified, oklch(43% 0.12 152))" />
          </g>
        </motion.g>
      </g>

      {/* Internal guide rollers */}
      {[148, 252, 356].map((cx, i) => (
        <g key={cx}>
          <circle
            cx={cx}
            cy={138 + i * 8}
            r="10"
            fill="oklch(76% 0.02 74)"
            stroke="var(--ink, oklch(18% 0.014 60))"
            strokeWidth="1.5"
          />
          <circle cx={cx} cy={138 + i * 8} r="3" fill="var(--ink, oklch(18% 0.014 60))" />
        </g>
      ))}

      {/* One-way optical ack sensor mounted on cavity roof */}
      <g>
        <rect
          x="292"
          y="64"
          width="38"
          height="16"
          rx="2"
          fill="oklch(62% 0.014 68)"
          stroke="var(--ink, oklch(18% 0.014 60))"
          strokeWidth="1.2"
        />
        <circle
          cx="311"
          cy="80"
          r="3.5"
          fill="var(--verified, oklch(43% 0.12 152))"
        />
        <line
          x1="311"
          y1="84"
          x2="311"
          y2="138"
          stroke="var(--verified, oklch(43% 0.12 152))"
          strokeOpacity="0.45"
          strokeWidth="1.2"
          strokeDasharray="3 3"
        />
      </g>

      {/* Ack return path curving back inside roof */}
      <path
        d="M398 92C330 74 180 74 108 92"
        stroke="var(--verified, oklch(43% 0.12 152))"
        strokeOpacity="0.7"
        strokeWidth="1.3"
        strokeDasharray="4 3"
        fill="none"
      />
      <text
        x="212"
        y="80"
        textAnchor="middle"
        fill="oklch(92% 0.02 152)"
        fontSize="8"
        fontFamily="var(--font-mono, monospace)"
        letterSpacing="0.12em"
      >
        ACK RETURN
      </text>

      {/* Entry & Exit port tags */}
      <text
        x="24"
        y="122"
        fill="var(--ink-secondary, oklch(40% 0.014 60))"
        fontSize="9"
        fontFamily="var(--font-mono, monospace)"
        letterSpacing="0.08em"
      >
        VERIFIED
      </text>
      <path
        d="M28 130H68M62 125L68 130L62 135"
        stroke="var(--ink-secondary, oklch(40% 0.014 60))"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      <text
        x="438"
        y="148"
        fill="var(--verified, oklch(43% 0.12 152))"
        fontSize="9"
        fontFamily="var(--font-mono, monospace)"
        fontWeight="600"
        letterSpacing="0.08em"
      >
        DEST ACK
      </text>
      <path
        d="M432 156H482M476 151L482 156L476 161"
        stroke="var(--verified, oklch(43% 0.12 152))"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Footer plate label */}
      <text
        x="92"
        y="181"
        fill="var(--ink-secondary, oklch(40% 0.014 60))"
        fontSize="8.5"
        fontFamily="var(--font-mono, monospace)"
        letterSpacing="0.12em"
      >
        {typeof deliveredCount === "number"
          ? `RELAY CUTAWAY · ${deliveredCount} FORWARDED`
          : "RELAY CUTAWAY · FORWARDING CHANNEL"}
      </text>
    </svg>
  );
}
