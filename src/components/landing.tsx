"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Lenis from "lenis";
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  Play,
  GitPullRequest,
  Archive,
  ShieldCheck,
  History,
} from "lucide-react";
import { Brand } from "./brand";
import { Instrument } from "./instrument";
import { request } from "./workbench";
import type { PipelineSnapshot } from "@/lib/store";
export function Landing() {
  const section = useRef<HTMLElement>(null),
    reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: section,
    offset: ["start end", "end center"],
  });
  const tilt = useTransform(scrollYProgress, [0, 1], [5, 0]);
  const [preview, setPreview] = useState<PipelineSnapshot | null>(null),
    [phase, setPhase] = useState(0),
    [msg, setMsg] = useState("");
  useEffect(() => {
    if (reduced) return;
    const lenis = new Lenis({ autoRaf: true, anchors: true });
    return () => lenis.destroy();
  }, [reduced]);
  useEffect(() => {
    if (!preview || phase >= 3) return;
    const t = setTimeout(() => setPhase((n) => n + 1), reduced ? 0 : 3300);
    return () => clearTimeout(t);
  }, [preview, phase, reduced]);
  async function demo() {
    setMsg("Running replay…");
    try {
      setPreview(await request("preview", {}));
      setPhase(1);
      setMsg("");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Preview failed");
    }
  }
  const stages = [
    "Ready to inspect",
    "Drift quarantined",
    "Transform synthesized",
    "Sandbox verified",
  ];
  return (
    <main className="landing">
      <header>
        <Brand />
        <nav>
          <a href="#process">How it works</a>
          <a href="#sandbox">Live sandbox</a>
        </nav>
        <Link className="button" href="/app">
          Launch console <ArrowUpRight size={15} />
        </Link>
      </header>
      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow">
            <i /> WEBHOOK RELIABILITY AGENT
          </div>
          <h1>
            Webhooks <br />
            break silently.
            <br />
            <em>
              DriftGuard <br />
              heals them.
            </em>
          </h1>
          <p>
            Catch payload drift, verify a repair against every quarantined
            event, and replay the queue with one approval.
          </p>
          <div className="actions">
            <Link className="button primary" href="/app">
              Launch live sandbox <ArrowRight size={16} />
            </Link>
            <a href="#sandbox" onClick={() => void demo()}>
              <Play size={14} /> Watch 15s drift demo
            </a>
          </div>
        </div>
        <Instrument />
      </section>
      <section id="process" ref={section} className="story">
        <div className="eyebrow">REPAIR SEQUENCE</div>
        <h2>The silent failure loop.</h2>
        <svg
          className="progress"
          viewBox="0 0 100 1"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <motion.path
            d="M0 .5H100"
            stroke="var(--accent-signal)"
            style={{ pathLength: reduced ? 1 : scrollYProgress }}
          />
        </svg>
        <div className="sequence">
          {[
            [
              "Detect",
              "Check each incoming event against its canonical contract.",
            ],
            [
              "Quarantine",
              "Keep the original payload and the exact validation error.",
            ],
            [
              "Synthesize & verify",
              "Test a declarative repair against the entire queue.",
            ],
            ["Drain", "Approve the transform and replay every verified event."],
          ].map(([h, b]) => (
            <div key={h}>
              <h3>{h}</h3>
              <p>{b}</p>
            </div>
          ))}
        </div>
      </section>
      <section id="sandbox" className="sandbox">
        <div>
          <div className="eyebrow">LIVE SANDBOX</div>
          <h2>Inspect a repair.</h2>
          <p>
            Move a billing email out of contract and follow its replay proof.
          </p>
          <button onClick={() => void demo()} className="button">
            Inject rename drift <ArrowRight size={16} />
          </button>
        </div>
        <motion.div
          className="terminal"
          style={{ rotateX: reduced ? 0 : tilt }}
        >
          <div className="instrument-head">
            <span>
              <i />
              {stages[phase]}
            </span>
            <span>STRIPE / BILLING</span>
          </div>
          <pre aria-live="polite">
            {msg ||
              (phase === 0
                ? 'customer_email: "mira@example.test"'
                : phase === 1
                  ? JSON.stringify(preview?.events[0].input, null, 2)
                  : phase === 2
                    ? JSON.stringify(preview?.incident?.patch, null, 2)
                    : JSON.stringify(
                        preview?.incident?.proof[0].output,
                        null,
                        2,
                      ))}
          </pre>
          {phase === 3 && (
            <div className="green">
              ✓{" "}
              {preview?.incident?.proof.filter((r) => !r.errors.length).length}{" "}
              / {preview?.incident?.proof.length} replay checks passed
            </div>
          )}
        </motion.div>
      </section>
      <section className="capabilities">
        {[
          [GitPullRequest, "Deterministic replay"],
          [Archive, "Zero-loss queue"],
          [ShieldCheck, "Human approval"],
          [History, "Incident audit trail"],
        ].map(([Icon, title]) => {
          const Glyph = Icon as typeof History;
          return (
            <div key={String(title)}>
              <Glyph size={20} />
              {String(title)}
            </div>
          );
        })}
      </section>
      <footer>
        <Brand />
        <span>Built for AI Agent Hackathon 2026 · Cosmicraft Labs</span>
        <a href="https://github.com/aviraL27/cosmicraft-kage">Repository ↗</a>
      </footer>
    </main>
  );
}
