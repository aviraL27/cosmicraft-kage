"use client";
import { useEffect, useRef } from "react";
import Link from "next/link";
import Lenis from "lenis";
import { motion, useReducedMotion, useScroll } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  GitPullRequest,
  Archive,
  ShieldCheck,
  History,
} from "lucide-react";
import { Brand } from "./brand";
import { Instrument } from "./instrument";
export function Landing() {
  const section = useRef<HTMLElement>(null),
    reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: section,
    offset: ["start end", "end center"],
  });
  useEffect(() => {
    if (reduced) return;
    const lenis = new Lenis({ autoRaf: true, anchors: true });
    return () => lenis.destroy();
  }, [reduced]);
  return (
    <main className="landing">
      <header>
        <Brand />
        <nav>
          <a href="#process">How it works</a>
          <Link href="/app">Workspace</Link>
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
              Connect your pipeline <ArrowRight size={16} />
            </Link>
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
      <section className="capabilities">
        {[
          [GitPullRequest, "Deterministic replay"],
          [Archive, "Durable quarantine"],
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
