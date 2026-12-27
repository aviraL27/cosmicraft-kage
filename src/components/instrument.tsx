"use client";
import { Packets } from "./packets";
import { useId } from "react";
const rails = [
  "M-30 126 65 181 114 153 211 209",
  "M-16 152 64 198 113 170 192 216",
  "M20 202 65 228 113 200 168 232",
  "M500 87 414 137 385 120 307 165",
  "M510 104 412 161 384 145 316 184",
  "M504 133 416 184 385 166 325 202",
  "M-10 351 95 291 123 307 201 262",
  "M-10 374 95 314 124 331 212 280",
  "M500 326 411 275 378 294 307 253",
  "M505 354 411 300 376 320 296 274",
];
export function Instrument() {
  const id = useId().replace(/:/g, "");
  return (
    <figure
      className="instrument"
      onPointerMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty(
          "--tilt",
          ((e.clientX - rect.left) / rect.width) * 8 - 4 + "deg",
        );
      }}
      onPointerLeave={(e) =>
        e.currentTarget.style.setProperty("--tilt", "0deg")
      }
    >
      <div className="instrument-head">
        <span>
          <i /> Pipeline schematic
        </span>
        <span>FIG. 01 / SIGNAL ROUTER</span>
      </div>
      <div className="scene">
        <svg
          viewBox="0 0 480 435"
          role="img"
          aria-label="Isometric signal router above stacked circuit layers with packets traveling through the gate"
        >
          <defs>
            <pattern
              id={id + "grid"}
              width="56"
              height="32"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="m0 0 56 32m0-32L0 32"
                fill="none"
                stroke="var(--border-hairline)"
                strokeWidth=".65"
              />
            </pattern>
            <linearGradient id={id + "metal"} x2=".8" y2="1">
              <stop stopColor="var(--bg-elevated)" />
              <stop offset="1" stopColor="var(--bg-canvas)" />
            </linearGradient>
          </defs>
          <rect width="480" height="435" fill={"url(#" + id + "grid)"} />
          <g className="hardware">
            {rails.map((d, i) => (
              <g key={d}>
                <path
                  d={d}
                  fill="none"
                  stroke="var(--text-muted)"
                  strokeWidth="1"
                />
                <circle
                  className="moving"
                  r="2"
                  fill={i % 3 ? "var(--accent-signal)" : "var(--accent-drift)"}
                >
                  <animateMotion
                    path={d}
                    dur={3 + (i % 3) + "s"}
                    begin={-i + "s"}
                    repeatCount="indefinite"
                  />
                </circle>
              </g>
            ))}
            {[51, 36, 21, 0].map((y, i) => (
              <g key={y} transform={"translate(0 " + y + ")"}>
                <path
                  d="m105 205 136-79 136 79v12l-136 80-136-80z"
                  fill="var(--bg-canvas)"
                  stroke="var(--text-muted)"
                />
                <path
                  d="m105 205 136-79 136 79-136 80z"
                  fill={"url(#" + id + "metal)"}
                  stroke={
                    i === 3 ? "var(--accent-signal)" : "var(--text-muted)"
                  }
                />
                {Array.from({ length: 17 }, (_, j) => (
                  <path
                    key={j}
                    d={`M${116 + j * 7} ${216 + j * 4.1}v4m${145 - j * 1.1} ${67 - j * 7.5}v3`}
                    stroke="var(--text-muted)"
                  />
                ))}
              </g>
            ))}
            <g transform="matrix(.96 .55 -.96 .55 240 136)">
              <rect
                x="0"
                y="0"
                width="122"
                height="122"
                rx="8"
                fill="var(--bg-elevated)"
                stroke="var(--accent-signal)"
              />
              <rect
                x="6"
                y="6"
                width="110"
                height="110"
                rx="5"
                fill="none"
                stroke="var(--border-hairline)"
              />
              <path
                d="M29 29h41l25 24-15 36H39l13-22H31l11-20H23z M54 44l-4 9h27L65 76h8l9-22-14-10z"
                fill="var(--accent-signal)"
                fillRule="evenodd"
              />
            </g>
          </g>
          <g className="diagram-label">
            <path
              d="M267 151l45-55h62M150 286l-28 53H57"
              fill="none"
              stroke="var(--text-muted)"
            />
            <text x="312" y="88">
              VALIDATION GATE
            </text>
            <text x="55" y="356">
              REPLAY BUFFER
            </text>
          </g>
        </svg>
        <Packets />
      </div>
      <figcaption>
        <span>
          <i /> Validated
        </span>
        <span className="amber">● Quarantined</span>
        <span className="cyan">● Replayed</span>
      </figcaption>
    </figure>
  );
}
