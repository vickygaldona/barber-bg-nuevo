"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { buildFrameUrl, buildLoadOrder } from "@/lib/frames";
import type { ScrubSequence } from "@/lib/sequences";

gsap.registerPlugin(ScrollTrigger);
// En celular, la barra del navegador aparece y desaparece al hacer scroll y cambia la altura de la pantalla.
// Sin esto, el recorrido se recalcula en pleno scroll y la animación pega saltos.
ScrollTrigger.config({ ignoreMobileResize: true });

const PIN_VH_MULTIPLE = 3.2; // largo del recorrido de scroll (en pantallas)
const IMMERSE_OVERFILL = 1.04;
const ENTRY_DELAY = 0.2;
// Alto del cuadro de la máquina al inicio, como fracción de la pantalla (deja lugar a los títulos y a la barra).
const CARD_HEIGHT_LANDSCAPE = 0.54;
const CARD_HEIGHT_PORTRAIT_MOBILE = 0.68;
const CARD_HEIGHT_PORTRAIT_DESKTOP = 0.58;
// Escala inicial del cuadro (1 = tamaño completo).
const START_SCALE_LANDSCAPE_DESKTOP = 0.6;
const START_SCALE_LANDSCAPE_MOBILE = 0.82;
const START_SCALE_PORTRAIT_DESKTOP = 0.9;
const START_SCALE_PORTRAIT_MOBILE = 1;
const MOBILE_QUERY = "(max-width: 767px)";
const EAGER = 8; // fotogramas pedidos de inmediato
const BATCH = 6; // fotogramas por tanda posterior
const BATCH_DELAY = 120; // ms entre tandas

type Frame = HTMLImageElement | ImageBitmap;

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return reduced;
}

const titleStyle = {
  fontSize: "clamp(2.4rem, min(11vw, 12svh), 8rem)",
  lineHeight: 0.9,
  letterSpacing: "-0.02em",
} as const;

export type HeroScrubProps = {
  seq: ScrubSequence;
  titleTop: string;
  titleBottom: string;
  /** Proporción de respaldo hasta que carga el primer fotograma. */
  defaultAspect?: number;
};

export function HeroScrub({ seq, titleTop, titleBottom, defaultAspect = 9 / 16 }: HeroScrubProps) {
  // null hasta saber si es celular (evita pedir los fotogramas equivocados)
  const [mobile, setMobile] = useState<boolean | null>(null);
  useEffect(() => {
    const mq = window.matchMedia(MOBILE_QUERY);
    const update = () => setMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const activeSource = mobile && seq.mobileSource ? seq.mobileSource : seq.source;
  const { folder, count, ext, prefix, pad } = activeSource;

  const sectionRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const titleTopRef = useRef<HTMLHeadingElement>(null);
  const titleBottomRef = useRef<HTMLHeadingElement>(null);

  const framesRef = useRef<(Frame | undefined)[]>([]);
  const targetRef = useRef(0);
  const lastDrawnRef = useRef(-1);
  const sizedRef = useRef(false);

  const [ready, setReady] = useState(false);
  const [framesOk, setFramesOk] = useState(true);
  const [posterOk, setPosterOk] = useState(true);
  const [aspect, setAspect] = useState(defaultAspect);
  const portrait = aspect < 1;
  const cardHeight = portrait
    ? mobile
      ? CARD_HEIGHT_PORTRAIT_MOBILE
      : CARD_HEIGHT_PORTRAIT_DESKTOP
    : CARD_HEIGHT_LANDSCAPE;
  const reduced = usePrefersReducedMotion();

  /** Dibuja el fotograma más cercano al objetivo que ya esté cargado. */
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const frames = framesRef.current;
    if (!canvas || !sizedRef.current || frames.length === 0) return;
    const target = Math.max(0, Math.min(count - 1, Math.round(targetRef.current)));
    let use = -1;
    if (frames[target]) {
      use = target;
    } else {
      for (let d = 1; d < count; d++) {
        if (target - d >= 0 && frames[target - d]) {
          use = target - d;
          break;
        }
        if (target + d < count && frames[target + d]) {
          use = target + d;
          break;
        }
      }
    }
    if (use < 0 || use === lastDrawnRef.current) return;
    const ctx = canvas.getContext("2d");
    const frame = frames[use];
    if (!ctx || !frame) return;
    ctx.drawImage(frame, 0, 0, canvas.width, canvas.height);
    lastDrawnRef.current = use;
  }, [count]);

  // 1) Carga progresiva. En celular: menos fotogramas y más chicos para cuidar memoria y datos.
  useEffect(() => {
    if (reduced || mobile === null) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let errored = 0;
    const src = { folder, count, ext, prefix, pad };
    const maxWidth = mobile ? 640 : 1600;
    const order = buildLoadOrder(count, 1);
    const frames: (Frame | undefined)[] = new Array(count);
    framesRef.current = frames;
    lastDrawnRef.current = -1;
    sizedRef.current = false;
    let cursor = 0;

    const loadOne = (i: number) => {
      const img = new window.Image();
      img.decoding = "async";
      img.onerror = () => {
        errored++;
        if (!cancelled && (i === 0 || errored >= 5)) setFramesOk(false);
      };
      img.onload = async () => {
        if (cancelled) return;
        let frame: Frame = img;
        try {
          if (typeof createImageBitmap === "function") {
            const k = Math.min(1, maxWidth / img.naturalWidth);
            frame = await createImageBitmap(img, {
              resizeWidth: Math.round(img.naturalWidth * k),
              resizeHeight: Math.round(img.naturalHeight * k),
              resizeQuality: "medium",
            });
          }
        } catch {
          frame = img;
        }
        if (cancelled) {
          if ("close" in frame) frame.close();
          return;
        }
        frames[i] = frame;
        if (i === 0) {
          const canvas = canvasRef.current;
          if (canvas) {
            const w = "naturalWidth" in frame ? frame.naturalWidth : frame.width;
            const h = "naturalHeight" in frame ? frame.naturalHeight : frame.height;
            canvas.width = w;
            canvas.height = h;
            sizedRef.current = true;
            setAspect(img.naturalWidth / img.naturalHeight);
          }
          setReady(true);
        }
        draw();
      };
      img.src = buildFrameUrl(src, i);
    };

    const pump = () => {
      if (cancelled) return;
      const size = cursor === 0 ? EAGER : BATCH;
      const end = Math.min(order.length, cursor + size);
      for (let k = cursor; k < end; k++) loadOne(order[k]);
      cursor = end;
      if (cursor < order.length) timer = setTimeout(pump, BATCH_DELAY);
    };
    pump();

    // Si ni el primer fotograma llega en un rato, se muestra la versión estática.
    const fallback = window.setTimeout(() => {
      if (!cancelled && !frames[0]) setFramesOk(false);
    }, 8000);

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      window.clearTimeout(fallback);
      for (const f of frames) {
        if (f && "close" in f) f.close();
      }
      framesRef.current = [];
      sizedRef.current = false;
    };
  }, [reduced, mobile, folder, count, ext, prefix, pad, draw]);

  // 2) Entrada suave
  useEffect(() => {
    if (reduced || !framesOk) return;
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ delay: ENTRY_DELAY });
      tl.from(glowRef.current, { opacity: 0, duration: 1.4, ease: "power2.out" });
      tl.from(cardRef.current, { opacity: 0, duration: 1.1, ease: "power3.out" }, 0.35);
      tl.from(titleTopRef.current, { opacity: 0, y: 30, duration: 1, ease: "expo.out" }, 0.5);
      tl.from(titleBottomRef.current, { opacity: 0, y: -30, duration: 1, ease: "expo.out" }, 0.62);
    }, sectionRef);
    return () => ctx.revert();
  }, [reduced, framesOk]);

  // 3) Coreografía con el scroll (sticky, sin pin)
  useEffect(() => {
    if (reduced || !ready || !framesOk || mobile === null) return;
    const section = sectionRef.current;
    if (!section) return;

    const ctx = gsap.context(() => {
      const startScale = () => {
        const isMobile = window.innerWidth < 768;
        if (portrait) return isMobile ? START_SCALE_PORTRAIT_MOBILE : START_SCALE_PORTRAIT_DESKTOP;
        return isMobile ? START_SCALE_LANDSCAPE_MOBILE : START_SCALE_LANDSCAPE_DESKTOP;
      };

      const immerseScale = () => {
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const baseW = Math.min(vw * 0.96, vh * cardHeight * aspect);
        const baseH = Math.min(vh * cardHeight, (vw * 0.96) / aspect);
        if (baseW <= 0 || baseH <= 0) return 1.5;
        // Video vertical: la máquina crece hasta ocupar todo el alto (o todo el ancho en celular),
        // sin recortarla. El resto es negro y se funde con el fondo.
        if (portrait) return Math.min(vh / baseH, vw / baseW);
        // Video horizontal: llena la pantalla.
        return Math.max(vw / baseW, vh / baseH) * IMMERSE_OVERFILL;
      };

      gsap.set(cardRef.current, { scale: startScale(), transformOrigin: "50% 50%" });

      const master = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: "top top",
          end: "bottom bottom",
          scrub: 0.4,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            const mapped = gsap.utils.clamp(0, 1, (self.progress - 0.15) / 0.63);
            targetRef.current = Math.min(count - 1, mapped * count);
            draw();
          },
        },
      });

      // Los títulos se abren a los costados mientras la máquina crece
      master.to(cardRef.current, { scale: 1, ease: "power2.out", duration: 0.15 }, 0);
      master.to(
        titleTopRef.current,
        {
          x: () => (window.innerWidth < 768 ? "-70vw" : "-60vw"),
          letterSpacing: "0.02em",
          ease: "power2.inOut",
          duration: 0.15,
        },
        0,
      );
      master.to(
        titleBottomRef.current,
        {
          x: () => (window.innerWidth < 768 ? "70vw" : "60vw"),
          letterSpacing: "0.02em",
          ease: "power2.inOut",
          duration: 0.15,
        },
        0,
      );

      // La máquina llena la pantalla mientras se abre
      // Vertical: crece rápido para que la máquina ya se vea grande mientras se desarma. Horizontal: crece al final.
      master.to(
        cardRef.current,
        { scale: () => immerseScale(), ease: portrait ? "power1.out" : "power2.in", duration: 0.63 },
        0.15,
      );
      master.to(titleTopRef.current, { opacity: 0, ease: "power1.in", duration: 0.22 }, 0.15);
      master.to(titleBottomRef.current, { opacity: 0, ease: "power1.in", duration: 0.22 }, 0.15);

      // Vuelve a su lugar
      master.to(cardRef.current, { scale: () => startScale(), ease: "power3.inOut", duration: 0.22 }, 0.78);
      master.to(
        titleTopRef.current,
        { x: 0, opacity: 1, letterSpacing: "-0.02em", ease: "power2.inOut", duration: 0.22 },
        0.78,
      );
      master.to(
        titleBottomRef.current,
        { x: 0, opacity: 1, letterSpacing: "-0.02em", ease: "power2.inOut", duration: 0.22 },
        0.78,
      );

      ScrollTrigger.refresh();
    }, sectionRef);

    return () => ctx.revert();
  }, [ready, framesOk, reduced, mobile, aspect, portrait, cardHeight, count, draw]);

  /* Versión estática: "reducir movimiento" o si no cargan los fotogramas */
  if (reduced || !framesOk) {
    return (
      <section
        aria-label="Máquina de corte"
        className="relative flex min-h-svh w-full flex-col items-center justify-center gap-4 overflow-hidden bg-ink px-5 pb-12 pt-24 text-center text-bone"
      >
        <p className="font-display font-semibold uppercase" style={titleStyle}>
          {titleTop}
        </p>
        {posterOk && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={buildFrameUrl(activeSource, 0)}
            alt=""
            onError={() => setPosterOk(false)}
            className="max-h-[58svh] w-auto max-w-full mix-blend-lighten"
          />
        )}
        <p className="font-display font-semibold uppercase text-gold" style={titleStyle}>
          {titleBottom}
        </p>
      </section>
    );
  }

  return (
    <section
      ref={sectionRef}
      aria-label="Máquina de corte"
      className="relative w-full bg-ink text-bone"
      style={{ height: `${(PIN_VH_MULTIPLE + 1) * 100}svh` }}
    >
      {/* El fondo va en este mismo contenedor: es contra lo que se funde la máquina (mix-blend-lighten) */}
      <div className="sticky top-0 flex h-svh w-full flex-col items-center justify-center overflow-hidden bg-ink">
        {/* Resplandor rojo suave detrás de la máquina */}
        <div
          ref={glowRef}
          aria-hidden
          className="absolute inset-0 z-0"
          style={{
            background:
              "radial-gradient(ellipse at 50% 48%, rgba(240,42,48,0.16) 0%, rgba(10,10,11,0) 58%)",
          }}
        />

        {/* Sin z-index a propósito: si crea su propia capa, la máquina ya no se funde con el fondo. pt-16 deja libre la barra de arriba. */}
        <div className="relative flex h-full w-full flex-col items-center justify-center gap-2 pt-16 md:gap-4">
          <h2 ref={titleTopRef} aria-hidden className="font-display font-semibold uppercase text-bone" style={titleStyle}>
            {titleTop}
          </h2>

          {/* mix-blend-lighten va en este contenedor: así el negro del fotograma se funde con el fondo y la máquina flota */}
          <div
            ref={cardRef}
            className="relative will-change-transform mix-blend-lighten"
            style={{
              width: `min(96vw, calc(${cardHeight * 100}svh * ${aspect}))`,
              height: `min(${cardHeight * 100}svh, calc(96vw / ${aspect}))`,
            }}
          >
            {!ready && posterOk && mobile !== null && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={buildFrameUrl(activeSource, 0)}
                alt=""
                onError={() => setPosterOk(false)}
                className="absolute inset-0 size-full object-cover"
              />
            )}
            <canvas ref={canvasRef} aria-hidden className="absolute inset-0 size-full object-cover" />
          </div>

          <h2
            ref={titleBottomRef}
            aria-hidden
            className="font-display font-semibold uppercase text-gold"
            style={titleStyle}
          >
            {titleBottom}
          </h2>
        </div>
      </div>
    </section>
  );
}