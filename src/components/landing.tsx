"use client";

import {
  useEffect,
  useRef,
  useState,
  useCallback,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import Link from "next/link";
import Lenis from "lenis";
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import { ArrowDown, ArrowRight, RotateCcw, Check } from "lucide-react";
import { Brand } from "./brand";
import { GhostMascot } from "./mascot";
import {
  HeroReaderScene,
  IncomingTokenScene,
  MismatchTrayScene,
  RepairBenchObject,
  ApprovalStampObject,
  RelayCutawayObject,
} from "./objects";

type RepairStage = "original" | "patch" | "result";
type ApprovalState = "idle" | "stamping" | "ready" | "delivered";
type SpatialSide = "left" | "right" | "center";

const EXAMPLE_EMAIL = "maya@northwind.example";

const STAGE_SPRING = { stiffness: 120, damping: 24, mass: 0.45 };
const TACTILE_SPRING = {
  type: "spring" as const,
  stiffness: 420,
  damping: 28,
  mass: 0.6,
};

const MotionLink = motion.create(Link);

const SCENE_MARKERS = [
  { id: "hero", label: "00 / Gate" },
  { id: "incoming", label: "01 / Incoming" },
  { id: "mismatch", label: "02 / Mismatch" },
  { id: "repair", label: "03 / Repair" },
  { id: "approval", label: "04 / Approval" },
  { id: "setup", label: "05 / Setup" },
] as const;

const REPAIR_STAGES: {
  id: RepairStage;
  label: string;
  caption: string;
  file: string;
  code: string;
}[] = [
  {
    id: "original",
    label: "Original",
    caption:
      "Incoming payload arrives nested under buyer.contact.email. Validation stops because customer_email is missing.",
    file: "incoming.json",
    code: `{
  "event": "order.paid",
  "amount": 14900,
  "buyer": {
    "contact": {
      "email": "${EXAMPLE_EMAIL}"
    }
  }
}`,
  },
  {
    id: "patch",
    label: "Patch",
    caption:
      "A declarative rename rule maps the incoming path to the contract field. Nothing is sent to your receiver yet.",
    file: "repair.transform.json",
    code: `{
  "op": "map",
  "from": "buyer.contact.email",
  "to": "customer_email",
  "preserve": "${EXAMPLE_EMAIL}"
}`,
  },
  {
    id: "result",
    label: "Result",
    caption:
      "Dry-run proof checks the repaired event against the contract. The exact same email passes intact.",
    file: "verified.json",
    code: `{
  "event": "order.paid",
  "amount": 14900,
  "customer_email": "${EXAMPLE_EMAIL}"
}`,
  },
];

function SpatialStage({
  side,
  reduced,
  className,
  children,
}: {
  side: SpatialSide;
  reduced: boolean;
  className?: string;
  children: ReactNode;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: stageRef,
    offset: ["start end", "end start"],
  });
  const smoothProgress = useSpring(scrollYProgress, STAGE_SPRING);

  const xInput = [0, 0.28, 0.72, 1];
  const xOutput =
    side === "left"
      ? [-72, 0, 0, 40]
      : side === "right"
        ? [72, 0, 0, -40]
        : [0, 0, 0, 0];
  const yOutput = side === "center" ? [28, 0, 0, -16] : [14, 0, 0, -10];
  const rotateYOutput =
    side === "left"
      ? [14, 0, 0, -8]
      : side === "right"
        ? [-14, 0, 0, 8]
        : [0, 0, 0, 0];
  const rotateXOutput = side === "center" ? [5, 0, 0, -2] : [4, 0, 0, -2];

  const x = useTransform(smoothProgress, xInput, xOutput);
  const y = useTransform(smoothProgress, xInput, yOutput);
  const rotateY = useTransform(smoothProgress, xInput, rotateYOutput);
  const rotateX = useTransform(smoothProgress, xInput, rotateXOutput);
  const scale = useTransform(smoothProgress, xInput, [0.96, 1, 1, 0.985]);
  const opacity = useTransform(smoothProgress, xInput, [0.22, 1, 1, 0.65]);

  if (reduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <div
      ref={stageRef}
      className={className}
      style={{ perspective: 1400, transformStyle: "preserve-3d" }}
    >
      <motion.div
        style={{
          x,
          y,
          rotateY,
          rotateX,
          scale,
          opacity,
          transformStyle: "preserve-3d",
          willChange: "transform, opacity",
        }}
      >
        {children}
      </motion.div>
    </div>
  );
}

export function Landing() {
  const reduced = Boolean(useReducedMotion());
  const heroRef = useRef<HTMLElement>(null);
  const mismatchRef = useRef<HTMLElement>(null);
  const [mismatchProgress, setMismatchProgress] = useState(0);
  const [repairStage, setRepairStage] = useState<RepairStage>("original");
  const [approvalState, setApprovalState] = useState<ApprovalState>("idle");
  const [copiedCurl, setCopiedCurl] = useState(false);
  const [activeSceneLabel, setActiveSceneLabel] = useState<string>(
    SCENE_MARKERS[0].label,
  );

  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // Natural Lenis smooth scrolling — never pins or traps mobile swipes.
  useEffect(() => {
    if (reduced) return;
    const lenis = new Lenis({ autoRaf: true, anchors: true });
    return () => lenis.destroy();
  }, [reduced]);

  // Track active scene for the header registration mark.
  useEffect(() => {
    const sections = SCENE_MARKERS.map(({ id }) =>
      document.getElementById(id),
    ).filter((el): el is HTMLElement => el !== null);

    if (sections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]) {
          const match = SCENE_MARKERS.find(
            (scene) => scene.id === visible[0].target.id,
          );
          if (match) {
            setActiveSceneLabel(match.label);
          }
        }
      },
      {
        rootMargin: "-25% 0px -45% 0px",
        threshold: [0.1, 0.35, 0.6],
      },
    );

    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  // Global scroll progress for the vermilion paper-strip registration rail.
  const { scrollYProgress: pageProgress } = useScroll();
  const railScale = useSpring(pageProgress, {
    stiffness: 140,
    damping: 26,
    restDelta: 0.001,
  });
  const spineDotTop = useTransform(railScale, (value) => `${value * 100}%`);

  // Subtle 3D parallax drift on the HeroReaderScene artwork as user scrolls away.
  const { scrollYProgress: heroScroll } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });
  const smoothHeroScroll = useSpring(heroScroll, STAGE_SPRING);
  const heroArtY = useTransform(smoothHeroScroll, [0, 1], [0, 48]);
  const heroArtRotateY = useTransform(smoothHeroScroll, [0, 1], [0, -9]);
  const heroArtRotateX = useTransform(smoothHeroScroll, [0, 1], [0, 5]);
  const heroArtScale = useTransform(smoothHeroScroll, [0, 1], [1, 0.965]);

  // Continuous scroll-linked registration mismatch inside Scene 3.
  const { scrollYProgress: mismatchScroll } = useScroll({
    target: mismatchRef,
    offset: ["start end", "end start"],
  });
  const mappedProgress = useTransform(mismatchScroll, [0.18, 0.72], [0, 1]);

  useMotionValueEvent(mappedProgress, "change", (latest) => {
    if (!reduced) {
      setMismatchProgress(Math.max(0, Math.min(1, latest)));
    }
  });

  const effectiveMismatchProgress = reduced ? 1 : mismatchProgress;

  const activeRepair =
    REPAIR_STAGES.find((stage) => stage.id === repairStage) ?? REPAIR_STAGES[0];

  const handleTabKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    let nextIndex = index;
    if (event.key === "ArrowRight") {
      nextIndex = (index + 1) % REPAIR_STAGES.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (index - 1 + REPAIR_STAGES.length) % REPAIR_STAGES.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = REPAIR_STAGES.length - 1;
    } else {
      return;
    }
    event.preventDefault();
    const nextStage = REPAIR_STAGES[nextIndex];
    setRepairStage(nextStage.id);
    tabRefs.current[nextIndex]?.focus();
  };

  const handleApproveExample = useCallback(() => {
    if (approvalState !== "idle") return;
    if (reduced) {
      setApprovalState("ready");
      return;
    }
    setApprovalState("stamping");
  }, [approvalState, reduced]);

  const handleStampComplete = useCallback(() => {
    setApprovalState((current) => (current === "stamping" ? "ready" : current));
  }, []);

  const handleAcknowledgeReceiver = useCallback(() => {
    if (approvalState !== "ready") return;
    setApprovalState("delivered");
  }, [approvalState]);

  const handleReplayExample = useCallback(() => {
    setApprovalState("idle");
  }, []);

  const webhookExample = `POST /api/webhooks/<pipeline-id>
Authorization: Bearer <token>
Content-Type: application/json

{
  "event": "order.paid",
  "buyer": {
    "contact": {
      "email": "${EXAMPLE_EMAIL}"
    }
  }
}`;

  const handleCopySnippet = async () => {
    try {
      await navigator.clipboard.writeText(webhookExample);
      setCopiedCurl(true);
      setTimeout(() => setCopiedCurl(false), 1800);
    } catch {
      // Clipboard may be unavailable in restricted contexts; ignore silently.
    }
  };

  const approvalCaption =
    approvalState === "idle"
      ? "Awaiting operator approval"
      : approvalState === "stamping"
        ? "Applying approval mark..."
        : approvalState === "ready"
          ? "Ready for delivery"
          : "Delivered";

  const approvalSubcaption =
    approvalState === "idle"
      ? "The dry-run proof is clean, but nothing leaves the sorting room until an operator signs off."
      : approvalState === "stamping"
        ? "Recording the verified transform in the illustrated audit log."
        : approvalState === "ready"
          ? "Operator approved. The repaired strip is queued for receiver acknowledgment."
          : "Receiver acknowledged receipt of the repaired payload. Cycle complete.";

  const repairCodeAccentClass =
    activeRepair.id === "result"
      ? "border-verified"
      : activeRepair.id === "patch"
        ? "border-vermilion"
        : "border-rule-strong";

  return (
    <div className="min-h-svh overflow-x-clip bg-paper text-ink">
      {/* Restrained light-mode header with live vermilion registration line */}
      <header
        className="sticky top-0 z-30 border-b border-rule bg-paper"
        style={{ display: "block" }}
      >
        <div className="mx-auto flex h-[70px] w-full max-w-[1440px] items-center justify-between gap-4 px-5 sm:px-8 lg:px-14">
          <div className="flex items-center gap-6">
            <Brand size={28} />
            <div
              aria-hidden="true"
              className="hidden h-5 w-[132px] items-center overflow-hidden border-l border-rule pl-4 font-mono text-[11px] uppercase tracking-[0.06em] text-ink-muted lg:flex"
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={activeSceneLabel}
                  initial={reduced ? false : { y: 8, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={reduced ? undefined : { y: -8, opacity: 0 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <span className="inline-block h-1.5 w-1.5 rounded-full bg-vermilion" />
                  {activeSceneLabel}
                </motion.span>
              </AnimatePresence>
            </div>
          </div>

          <div className="hidden sm:block">
            <nav
              aria-label="Primary"
              className="flex items-center gap-8 text-sm font-medium text-ink-secondary"
            >
              <a
                href="#incoming"
                className="transition-colors hover:text-vermilion"
              >
                How it works
              </a>
              <a
                href="#setup"
                className="transition-colors hover:text-vermilion"
              >
                Setup
              </a>
            </nav>
          </div>

          <MotionLink
            href="/app"
            whileHover={reduced ? undefined : { y: -1.5, scale: 1.015 }}
            whileTap={reduced ? undefined : { scale: 0.97, y: 1 }}
            transition={TACTILE_SPRING}
            className="button primary whitespace-nowrap px-4 py-2 text-sm"
          >
            Open workspace <ArrowRight size={15} aria-hidden="true" />
          </MotionLink>
        </div>

        {/* Continuous scroll-linked paper-strip progress rail */}
        {!reduced && (
          <motion.div
            aria-hidden="true"
            className="h-[2px] w-full origin-left bg-vermilion"
            style={{ scaleX: railScale }}
          />
        )}
      </header>

      <main className="relative mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-14">
        {/* Continuous paper-strip spine on desktop linking the 7 scenes */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 bottom-24 left-6 hidden w-px border-l border-dashed border-rule-strong lg:left-10 xl:block"
        >
          {!reduced && (
            <>
              <motion.div
                className="absolute top-0 bottom-0 -left-px w-[2px] origin-top bg-vermilion"
                style={{ scaleY: railScale }}
              />
              <motion.div
                className="absolute -left-[4px] h-2 w-2 rounded-full bg-vermilion"
                style={{ top: spineDotTop }}
              />
            </>
          )}
        </div>

        {/* Scene 1 — Hero (headline strictly still on mount; artwork has 3D scroll parallax) */}
        <section
          id="hero"
          ref={heroRef}
          aria-labelledby="hero-heading"
          className="grid grid-cols-1 items-center gap-10 border-b border-rule py-12 sm:py-16 lg:grid-cols-12 lg:gap-12 lg:py-20"
        >
          <div className="lg:col-span-6 xl:pl-8">
            <h1
              id="hero-heading"
              className="font-display font-semibold tracking-[-0.035em] text-ink"
              style={{
                margin: 0,
                fontSize: "clamp(2.45rem, 5.1vw, 4.75rem)",
                lineHeight: 0.98,
              }}
            >
              Catch the change before it reaches your customer.
            </h1>

            <p className="mt-6 max-w-[50ch] text-[clamp(1rem,1.2vw,1.18rem)] leading-[1.6] text-ink-secondary">
              DriftGuard catches broken webhooks, tests a repair against the
              queue, and lets you approve the replay.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-5">
              <MotionLink
                href="/app"
                whileHover={reduced ? undefined : { y: -2, scale: 1.02 }}
                whileTap={reduced ? undefined : { scale: 0.97, y: 1 }}
                transition={TACTILE_SPRING}
                className="button primary px-5 py-3 text-[0.95rem]"
              >
                Connect a pipeline <ArrowRight size={16} aria-hidden="true" />
              </MotionLink>
              <motion.a
                href="#incoming"
                whileHover={reduced ? undefined : { x: 2 }}
                whileTap={reduced ? undefined : { scale: 0.98 }}
                transition={TACTILE_SPRING}
                className="inline-flex items-center gap-1.5 text-[0.95rem] font-medium text-ink-secondary underline decoration-rule-strong underline-offset-4 transition-colors hover:text-vermilion hover:decoration-vermilion"
              >
                Follow an event <ArrowDown size={15} aria-hidden="true" />
              </motion.a>
            </div>
          </div>

          <div
            className="lg:col-span-6"
            style={
              reduced
                ? undefined
                : { perspective: 1400, transformStyle: "preserve-3d" }
            }
          >
            <motion.div
              style={
                reduced
                  ? undefined
                  : {
                      y: heroArtY,
                      rotateY: heroArtRotateY,
                      rotateX: heroArtRotateX,
                      scale: heroArtScale,
                      transformStyle: "preserve-3d",
                      willChange: "transform",
                    }
              }
              whileHover={
                reduced
                  ? undefined
                  : { y: -4, rotateX: 1.5, rotateY: -2, scale: 1.008 }
              }
              transition={TACTILE_SPRING}
              className="relative rounded-[12px] border border-rule bg-card p-3 shadow-[var(--shadow-soft)] sm:p-5"
            >
              <HeroReaderScene active />
            </motion.div>
          </div>
        </section>

        {/* Scene 2 — The incoming event */}
        <section
          id="incoming"
          aria-labelledby="incoming-heading"
          className="scroll-mt-20 border-b border-rule py-16 sm:py-24"
        >
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12 xl:pl-8">
            <SpatialStage side="left" reduced={reduced} className="lg:col-span-5">
              <p className="eyebrow">
                <span
                  aria-hidden="true"
                  className="inline-block h-1.5 w-1.5 rounded-full bg-vermilion"
                />
                01 / Incoming event
              </p>
              <h2
                id="incoming-heading"
                className="mt-3 font-display text-[clamp(1.85rem,3.4vw,2.75rem)] font-semibold leading-[1.06] tracking-[-0.03em] text-ink"
              >
                Every webhook starts as a paper slip.
              </h2>
              <p className="mt-4 max-w-[46ch] text-base leading-[1.65] text-ink-secondary">
                A payment event arrives carrying a nested field your receiver
                never agreed to read. DriftGuard inspects the strip at the gate
                before downstream jobs fail silently.
              </p>
              <p className="mt-5 border-l-2 border-rule-strong pl-3 font-mono text-xs leading-relaxed text-ink-muted">
                Payment card artwork is original and illustrative only; no
                third-party endorsement is implied.
              </p>
            </SpatialStage>

            <SpatialStage
              side="right"
              reduced={reduced}
              className="lg:col-span-7"
            >
              <figure className="m-0 rounded-[12px] border border-rule bg-card p-3 shadow-[var(--shadow-soft)] sm:p-5">
                <IncomingTokenScene fieldName="buyer.contact.email" active />
                <figcaption className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-rule pt-3 font-mono text-xs text-ink-muted">
                  <span>Receipt strip emerging from reader slot</span>
                  <span className="text-ink">buyer.contact.email</span>
                </figcaption>
              </figure>
            </SpatialStage>
          </div>
        </section>

        {/* Scene 3 — The mismatch */}
        <section
          id="mismatch"
          ref={mismatchRef}
          aria-labelledby="mismatch-heading"
          className="scroll-mt-20 border-b border-rule py-16 sm:py-24"
        >
          <div className="xl:pl-8">
            <SpatialStage side="left" reduced={reduced}>
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div>
                  <p className="eyebrow">
                    <span
                      aria-hidden="true"
                      className="inline-block h-1.5 w-1.5 rounded-full bg-vermilion"
                    />
                    02 / The mismatch
                  </p>
                  <h2
                    id="mismatch-heading"
                    className="mt-3 font-display text-[clamp(1.85rem,3.4vw,2.75rem)] font-semibold leading-[1.06] tracking-[-0.03em] text-ink"
                  >
                    When the marks miss, nothing gets lost.
                  </h2>
                </div>
                <p className="max-w-[44ch] text-sm leading-relaxed text-ink-secondary sm:text-base">
                  The contract expects{" "}
                  <code className="rounded bg-code px-1.5 py-0.5 font-mono text-[0.88em] text-ink">
                    customer_email
                  </code>
                  . The payload sends{" "}
                  <code className="rounded bg-code px-1.5 py-0.5 font-mono text-[0.88em] text-vermilion">
                    buyer.contact.email
                  </code>
                  . The diverter routes it intact into quarantine.
                </p>
              </div>
            </SpatialStage>

            <SpatialStage side="right" reduced={reduced} className="mt-8">
              <figure className="m-0 rounded-[12px] border border-rule bg-card p-3 shadow-[var(--shadow-soft)] sm:p-5">
                <MismatchTrayScene
                  progress={effectiveMismatchProgress}
                  expectedField="customer_email"
                  incomingField="buyer.contact.email"
                />
                <figcaption className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-3 font-mono text-xs text-ink-muted">
                  <span>
                    Contract:{" "}
                    <strong className="font-semibold text-ink">
                      customer_email
                    </strong>{" "}
                    vs Incoming:{" "}
                    <strong className="font-semibold text-vermilion">
                      buyer.contact.email
                    </strong>
                  </span>
                  <span>Illustrated example</span>
                </figcaption>
              </figure>
            </SpatialStage>
          </div>
        </section>

        {/* Scene 4 — The repair bench */}
        <section
          id="repair"
          aria-labelledby="repair-heading"
          className="scroll-mt-20 border-b border-rule py-16 sm:py-24"
        >
          <div className="xl:pl-8">
            <SpatialStage side="left" reduced={reduced} className="max-w-[54ch]">
              <p className="eyebrow">
                <span
                  aria-hidden="true"
                  className="inline-block h-1.5 w-1.5 rounded-full bg-vermilion"
                />
                03 / The repair bench
              </p>
              <h2
                id="repair-heading"
                className="mt-3 font-display text-[clamp(1.85rem,3.4vw,2.75rem)] font-semibold leading-[1.06] tracking-[-0.03em] text-ink"
              >
                Inspect the patch without losing the value.
              </h2>
            </SpatialStage>

            <div className="mt-8 grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
              {/* Artwork left */}
              <SpatialStage
                side="left"
                reduced={reduced}
                className="lg:col-span-6"
              >
                <motion.div
                  key={repairStage}
                  initial={reduced ? false : { scale: 0.985 }}
                  animate={{ scale: 1 }}
                  transition={TACTILE_SPRING}
                  className="rounded-[12px] border border-rule bg-card p-3 shadow-[var(--shadow-soft)] sm:p-5"
                >
                  <RepairBenchObject
                    stage={repairStage}
                    expectedField="customer_email"
                    incomingField="buyer.contact.email"
                    verified={repairStage === "result"}
                  />
                </motion.div>
              </SpatialStage>

              {/* Crisp typeset transform right — single sheet, no nested inner border box */}
              <SpatialStage
                side="right"
                reduced={reduced}
                className="lg:col-span-6"
              >
                <div
                  role="tablist"
                  aria-label="Repair bench stages"
                  className="inline-flex rounded-[6px] border border-rule-strong bg-paper-alt p-1"
                >
                  {REPAIR_STAGES.map((stage, index) => {
                    const selected = stage.id === repairStage;
                    return (
                      <motion.button
                        key={stage.id}
                        ref={(el) => {
                          tabRefs.current[index] = el;
                        }}
                        id={`repair-tab-${stage.id}`}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        aria-controls={`repair-panel-${stage.id}`}
                        tabIndex={selected ? 0 : -1}
                        onClick={() => setRepairStage(stage.id)}
                        onKeyDown={(event) => handleTabKeyDown(event, index)}
                        whileTap={reduced ? undefined : { scale: 0.96 }}
                        transition={TACTILE_SPRING}
                        className="relative cursor-pointer px-4 py-[0.48rem] font-mono text-xs font-semibold transition-colors"
                        style={{
                          borderRadius: "4px",
                          border: "none",
                          background: "transparent",
                          color: selected
                            ? "var(--ink)"
                            : "var(--ink-secondary)",
                          boxShadow: "none",
                        }}
                      >
                        {selected && (
                          <motion.span
                            layoutId="repair-tab-indicator"
                            aria-hidden="true"
                            transition={TACTILE_SPRING}
                            className="absolute inset-0 rounded-[4px] border border-ink bg-card shadow-[var(--shadow-soft)]"
                          />
                        )}
                        <span className="relative z-10">{stage.label}</span>
                      </motion.button>
                    );
                  })}
                </div>

                <div
                  id={`repair-panel-${activeRepair.id}`}
                  role="tabpanel"
                  aria-labelledby={`repair-tab-${activeRepair.id}`}
                  className="mt-5 overflow-hidden rounded-[10px] border border-rule bg-card p-5 shadow-[var(--shadow-soft)]"
                >
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={activeRepair.id}
                      initial={reduced ? false : { opacity: 0, x: 14 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={reduced ? undefined : { opacity: 0, x: -14 }}
                      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-3 font-mono text-xs">
                        <span className="text-ink-secondary">
                          {activeRepair.file}
                        </span>
                        <span
                          className={`status-pill ${
                            activeRepair.id === "result"
                              ? "verified"
                              : activeRepair.id === "patch"
                                ? "drift"
                                : "quarantined"
                          }`}
                        >
                          {activeRepair.id === "result"
                            ? "Verified"
                            : activeRepair.id === "patch"
                              ? "Patch staged"
                              : "Quarantined"}
                        </span>
                      </div>

                      <pre
                        className={`m-0 mt-4 border-l-2 bg-code px-4 py-3.5 font-mono text-[0.8rem] leading-[1.7] text-ink ${repairCodeAccentClass}`}
                      >
                        {activeRepair.code}
                      </pre>

                      <p className="mt-4 text-sm leading-relaxed text-ink-secondary">
                        {activeRepair.caption}
                      </p>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-rule pt-3 font-mono text-xs">
                        <span className="text-ink-muted">Preserved value</span>
                        <span className="font-semibold text-ink">
                          {EXAMPLE_EMAIL}
                        </span>
                      </div>
                    </motion.div>
                  </AnimatePresence>
                </div>
              </SpatialStage>
            </div>
          </div>
        </section>

        {/* Scene 5 — The approval gate */}
        <section
          id="approval"
          aria-labelledby="approval-heading"
          className="scroll-mt-20 border-b border-rule py-16 sm:py-24"
        >
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12 xl:pl-8">
            <SpatialStage side="left" reduced={reduced} className="lg:col-span-5">
              <p className="eyebrow">
                <span
                  aria-hidden="true"
                  className="inline-block h-1.5 w-1.5 rounded-full bg-vermilion"
                />
                04 / The approval gate
              </p>
              <h2
                id="approval-heading"
                className="mt-3 font-display text-[clamp(1.85rem,3.4vw,2.75rem)] font-semibold leading-[1.06] tracking-[-0.03em] text-ink"
              >
                Verified is not delivered until you press the stamp.
              </h2>
              <p className="mt-4 max-w-[46ch] text-base leading-[1.65] text-ink-secondary">
                Try the illustrated gate below. It runs strictly in your browser
                and never touches your real workspace.
              </p>

              {/* Open hairline status readout — zero nested card box */}
              <motion.div
                animate={
                  !reduced && approvalState === "delivered"
                    ? { scale: [1, 1.02, 1] }
                    : { scale: 1 }
                }
                transition={TACTILE_SPRING}
                className="mt-6 border-t border-b border-rule py-4"
              >
                <div
                  aria-live="polite"
                  className="flex flex-wrap items-center justify-between gap-2"
                >
                  <span className="font-mono text-xs uppercase tracking-[0.06em] text-ink-muted">
                    Example state
                  </span>
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.span
                      key={approvalCaption}
                      initial={reduced ? false : { opacity: 0, y: 6, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={reduced ? undefined : { opacity: 0, y: -6, scale: 0.96 }}
                      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                      className={`status-pill ${
                        approvalState === "delivered"
                          ? "delivered"
                          : approvalState === "ready"
                            ? "ready"
                            : "verified"
                      }`}
                    >
                      {approvalState === "delivered" && (
                        <Check size={12} aria-hidden="true" />
                      )}
                      {approvalCaption}
                    </motion.span>
                  </AnimatePresence>
                </div>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.p
                    key={approvalSubcaption}
                    initial={reduced ? false : { opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduced ? undefined : { opacity: 0, y: -4 }}
                    transition={{ duration: 0.18 }}
                    className="mt-2.5 text-sm leading-relaxed text-ink-secondary"
                  >
                    {approvalSubcaption}
                  </motion.p>
                </AnimatePresence>
              </motion.div>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <motion.button
                  type="button"
                  onClick={handleApproveExample}
                  disabled={approvalState !== "idle"}
                  whileHover={
                    reduced || approvalState !== "idle"
                      ? undefined
                      : { y: -2, scale: 1.02 }
                  }
                  whileTap={
                    reduced || approvalState !== "idle"
                      ? undefined
                      : { scale: 0.96, y: 1 }
                  }
                  transition={TACTILE_SPRING}
                  className="btn-vermilion px-4 py-2.5 text-sm"
                >
                  Approve example
                </motion.button>
                <motion.button
                  type="button"
                  onClick={handleAcknowledgeReceiver}
                  disabled={approvalState !== "ready"}
                  whileHover={
                    reduced || approvalState !== "ready"
                      ? undefined
                      : { y: -2, scale: 1.02 }
                  }
                  whileTap={
                    reduced || approvalState !== "ready"
                      ? undefined
                      : { scale: 0.96, y: 1 }
                  }
                  transition={TACTILE_SPRING}
                  className="btn-verified px-4 py-2.5 text-sm"
                >
                  Acknowledge receiver
                </motion.button>
                <AnimatePresence>
                  {(approvalState === "ready" ||
                    approvalState === "delivered") && (
                    <motion.button
                      key="replay-btn"
                      type="button"
                      onClick={handleReplayExample}
                      initial={reduced ? false : { opacity: 0, scale: 0.92, x: -6 }}
                      animate={{ opacity: 1, scale: 1, x: 0 }}
                      exit={reduced ? undefined : { opacity: 0, scale: 0.92 }}
                      whileHover={reduced ? undefined : { y: -1.5 }}
                      whileTap={reduced ? undefined : { scale: 0.96 }}
                      transition={TACTILE_SPRING}
                      className="px-3.5 py-2.5 text-sm"
                    >
                      <RotateCcw size={14} aria-hidden="true" />
                      Replay example
                    </motion.button>
                  )}
                </AnimatePresence>
              </div>
            </SpatialStage>

            <SpatialStage
              side="right"
              reduced={reduced}
              className="lg:col-span-7"
            >
              <motion.figure
                animate={
                  !reduced && approvalState === "delivered"
                    ? { scale: [1, 1.012, 1] }
                    : { scale: 1 }
                }
                transition={TACTILE_SPRING}
                className="m-0 rounded-[12px] border border-rule bg-card p-3 shadow-[var(--shadow-soft)] sm:p-5"
              >
                <ApprovalStampObject
                  state={approvalState}
                  onStampComplete={handleStampComplete}
                />
                <figcaption className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-rule pt-3 font-mono text-xs">
                  <span
                    className={
                      approvalState === "delivered"
                        ? "font-semibold text-ink"
                        : approvalState === "ready"
                          ? "font-semibold text-vermilion"
                          : "text-ink-muted"
                    }
                  >
                    {approvalCaption}
                  </span>
                  <span className="text-ink-muted">
                    Isolated client-side simulation
                  </span>
                </figcaption>
              </motion.figure>
            </SpatialStage>
          </div>
        </section>

        {/* Scene 6 — Connect your own pipeline */}
        <section
          id="setup"
          aria-labelledby="setup-heading"
          className="scroll-mt-20 border-b border-rule py-16 sm:py-24"
        >
          <div className="xl:pl-8">
            <SpatialStage side="left" reduced={reduced} className="max-w-[56ch]">
              <p className="eyebrow">
                <span
                  aria-hidden="true"
                  className="inline-block h-1.5 w-1.5 rounded-full bg-vermilion"
                />
                05 / Connect your own pipeline
              </p>
              <h2
                id="setup-heading"
                className="mt-3 font-display text-[clamp(1.85rem,3.4vw,2.75rem)] font-semibold leading-[1.06] tracking-[-0.03em] text-ink"
              >
                Three steps from empty workspace to real replay.
              </h2>
            </SpatialStage>

            <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
              <SpatialStage
                side="left"
                reduced={reduced}
                className="space-y-8 lg:col-span-6"
              >
                <ol className="m-0 list-none space-y-6 p-0">
                  <li className="border-t border-rule pt-4">
                    <div className="flex items-baseline gap-4">
                      <span className="font-mono text-xs font-semibold text-vermilion">
                        01
                      </span>
                      <div>
                        <h3 className="m-0 font-display text-lg font-semibold text-ink">
                          Create a workspace
                        </h3>
                        <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                          Open DriftGuard and register a pipeline using one
                          known-good JSON payload. Your contract starts from
                          real structure, not guesswork.
                        </p>
                      </div>
                    </div>
                  </li>
                  <li className="border-t border-rule pt-4">
                    <div className="flex items-baseline gap-4">
                      <span className="font-mono text-xs font-semibold text-vermilion">
                        02
                      </span>
                      <div>
                        <h3 className="m-0 font-display text-lg font-semibold text-ink">
                          Send your first webhook
                        </h3>
                        <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                          Point your webhook source at your generated pipeline
                          endpoint using the bearer token shown inside the
                          workspace.
                        </p>
                      </div>
                    </div>
                  </li>
                  <li className="border-t border-rule pt-4">
                    <div className="flex items-baseline gap-4">
                      <span className="font-mono text-xs font-semibold text-vermilion">
                        03
                      </span>
                      <div>
                        <h3 className="m-0 font-display text-lg font-semibold text-ink">
                          Connect your receiver
                        </h3>
                        <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                          Configure the destination URL so approved replays
                          forward through the relay and record acknowledgment.
                        </p>
                      </div>
                    </div>
                  </li>
                </ol>

                <div className="flex flex-wrap items-center gap-5 pt-2">
                  <MotionLink
                    href="/app"
                    whileHover={reduced ? undefined : { y: -2, scale: 1.02 }}
                    whileTap={reduced ? undefined : { scale: 0.97, y: 1 }}
                    transition={TACTILE_SPRING}
                    className="button primary px-5 py-2.5"
                  >
                    Create a workspace <ArrowRight size={15} aria-hidden="true" />
                  </MotionLink>
                  <a
                    href="https://github.com/aviraL27/cosmicraft-kage"
                    className="text-sm font-medium text-ink-secondary underline decoration-rule-strong underline-offset-4 transition-colors hover:text-vermilion hover:decoration-vermilion"
                  >
                    Read setup guide &amp; repository ↗
                  </a>
                </div>
              </SpatialStage>

              <SpatialStage
                side="right"
                reduced={reduced}
                className="space-y-6 lg:col-span-6"
              >
                <div className="rounded-[10px] border border-rule bg-card p-4 shadow-[var(--shadow-soft)]">
                  <div className="mb-3 flex items-center justify-between gap-2 border-b border-rule pb-2.5 font-mono text-xs">
                    <span className="text-ink-secondary">
                      Webhook request shape
                    </span>
                    <motion.button
                      type="button"
                      onClick={handleCopySnippet}
                      whileHover={reduced ? undefined : { y: -1 }}
                      whileTap={reduced ? undefined : { scale: 0.95 }}
                      transition={TACTILE_SPRING}
                      style={{
                        padding: "0.28rem 0.65rem",
                        fontSize: "0.75rem",
                        boxShadow: "none",
                      }}
                    >
                      <AnimatePresence mode="wait" initial={false}>
                        {copiedCurl ? (
                          <motion.span
                            key="copied"
                            initial={reduced ? false : { opacity: 0, y: 3 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={reduced ? undefined : { opacity: 0, y: -3 }}
                            transition={{ duration: 0.14 }}
                            className="inline-flex items-center gap-1"
                          >
                            <Check size={13} aria-hidden="true" /> Copied
                          </motion.span>
                        ) : (
                          <motion.span
                            key="copy"
                            initial={reduced ? false : { opacity: 0, y: 3 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={reduced ? undefined : { opacity: 0, y: -3 }}
                            transition={{ duration: 0.14 }}
                          >
                            Copy
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </motion.button>
                  </div>
                  <pre className="m-0 border-l-2 border-rule-strong bg-code px-4 py-3.5 font-mono text-[0.78rem] leading-[1.7] text-ink">
                    {webhookExample}
                  </pre>
                </div>

                {/* RelayCutawayObject is the ONLY illustration in Scene 6 */}
                <div className="rounded-[12px] border border-rule bg-card p-3 shadow-[var(--shadow-soft)] sm:p-4">
                  <RelayCutawayObject active deliveredCount={3} />
                </div>
              </SpatialStage>
            </div>
          </div>
        </section>

        {/* Scene 7 — Footer */}
        <footer
          className="border-t-0 py-20 sm:py-28 xl:pl-8"
          style={{ display: "block", borderTop: 0 }}
        >
          <SpatialStage side="center" reduced={reduced}>
            <div className="flex flex-col items-start justify-between gap-10 lg:flex-row lg:items-end">
              <div className="relative pt-14">
                <div className="pointer-events-none absolute -top-2 left-6 sm:left-10">
                  <GhostMascot
                    pose="footer"
                    size={74}
                    label="DriftGuard ghost mascot seated on the wordmark"
                  />
                </div>
                <p className="m-0 font-display text-[clamp(3rem,8.5vw,6.8rem)] font-bold leading-[0.88] tracking-[-0.045em] text-ink">
                  DriftGuard
                </p>
              </div>

              <div className="flex flex-col items-start gap-4 lg:items-end">
                <MotionLink
                  href="/app"
                  whileHover={reduced ? undefined : { y: -2, scale: 1.02 }}
                  whileTap={reduced ? undefined : { scale: 0.97, y: 1 }}
                  transition={TACTILE_SPRING}
                  className="button primary px-6 py-3 text-[0.95rem]"
                >
                  Open workspace <ArrowRight size={16} aria-hidden="true" />
                </MotionLink>
                <div className="flex flex-wrap items-center gap-6 text-sm text-ink-secondary">
                  <a
                    href="#setup"
                    className="transition-colors hover:text-vermilion"
                  >
                    Setup guide
                  </a>
                  <a
                    href="https://github.com/aviraL27/cosmicraft-kage"
                    className="transition-colors hover:text-vermilion"
                  >
                    Repository ↗
                  </a>
                </div>
              </div>
            </div>

            <div className="mt-14 flex flex-wrap items-center justify-between gap-4 border-t border-rule pt-6 font-mono text-xs text-ink-muted">
              <span>AI Agent Hackathon 2026 · Cosmicraft Labs</span>
              <span>Warm paper sorting room for webhook reliability</span>
            </div>
          </SpatialStage>
        </footer>
      </main>
    </div>
  );
}
