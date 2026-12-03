"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ChevronDown } from "lucide-react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { buildFrameUrl, buildLoadOrder } from "@/lib/frames";
import type { ScrubSequence } from "@/lib/sequences";
import { buttonClasses } from "@/components/ui/button";
import { BUSINESS } from "@/lib/config";

gsap.registerPlugin(ScrollTrigger);
// En celular, la barra del navegador aparece y desaparece al hacer scroll y cambia la altura de la pantalla.
// Sin esto, el recorrido se recalcula en pleno scroll y la animación pega saltos.
ScrollTrigger.config({ ignoreMobileResize: true });

const PIN_VH_MULTIPLE = 1.8; // largo del recorrido de scroll (en pantallas). Antes: 3.2
// Fracción del recorrido en la que se reproducen los fotogramas; después aparece "Reservá tu turno".
const FRAMES_START = 0.04;
const FRAMES_END = 0.84;
const CTA_AT = 0.86;
// La presentación (logo + tag) se va desvaneciendo en este primer tramo del recorrido.
const INTRO_FADE_END = 0.07;
const ENTRY_DELAY = 0.2;
const MOBILE_QUERY = "(max-width: 767px)";
const EAGER = 8; // fotogramas pedidos de inmediato
const BATCH = 6; // fotogramas por tanda posterior
const BATCH_DELAY = 120; // ms entre tandas
/*
 * Memoria: un fotograma descomprimido de 640 x 1160 ocupa ~3 MB. Guardarlos todos (80 en celu)
 * son ~240 MB, y Safari en iPhone se traba o recarga la página. Por eso se guardan todos
 * comprimidos (~30 KB c/u) y solo se descomprimen los que están cerca de donde se está deslizando,
 * más uno de cada KEEP_EVERY como respaldo por si el scroll salta muy rápido.
 */
const RADIUS_MOBILE = 7; // fotogramas descomprimidos a cada lado de la posición actual (celu)
const RADIUS_DESKTOP = 30;
const KEEP_EVERY = 10;
const MAX_DECODING = 3; // descompresiones en paralelo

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

export type HeroScrubProps = {
  seq: ScrubSequence;
  /** Proporción de respaldo hasta que carga el primer fotograma. */
  defaultAspect?: number;
};

export function HeroScrub({ seq, defaultAspect = 640 / 1160 }: HeroScrubProps) {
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
  const cardRef = useRef<HTMLDivElement>(null);
  const ctaRef = useRef<HTMLAnchorElement>(null);
  const introRef = useRef<HTMLDivElement>(null);

  /** Fotogramas descomprimidos, por índice. Solo los cercanos a la posición actual. */
  const framesRef = useRef<Map<number, Frame>>(new Map());
  /** Pide descomprimir lo que falta alrededor de la posición actual (lo arma el efecto de carga). */
  const scheduleRef = useRef<() => void>(() => {});
  const targetRef = useRef(0);
  const lastDrawnRef = useRef(-1);
  const sizedRef = useRef(false);

  const [ready, setReady] = useState(false);
  const [framesOk, setFramesOk] = useState(true);
  const [posterOk, setPosterOk] = useState(true);
  const [aspect, setAspect] = useState(defaultAspect);
  const reduced = usePrefersReducedMotion();

  /** Dibuja el fotograma más cercano al objetivo que ya esté descomprimido. */
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const frames = framesRef.current;
    if (!canvas || !sizedRef.current || frames.size === 0) return;
    const target = Math.max(0, Math.min(count - 1, Math.round(targetRef.current)));
    let use = -1;
    for (let d = 0; d < count && use < 0; d++) {
      if (frames.has(target - d)) use = target - d;
      else if (frames.has(target + d)) use = target + d;
    }
    if (use < 0 || use === lastDrawnRef.current) return;
    const ctx = canvas.getContext("2d");
    const frame = frames.get(use);
    if (!ctx || !frame) return;
    ctx.drawImage(frame, 0, 0, canvas.width, canvas.height);
    lastDrawnRef.current = use;
  }, [count]);

  // 1) Carga progresiva: se descargan todos los fotogramas (comprimidos) y se descomprimen solo los cercanos.
  useEffect(() => {
    if (reduced || mobile === null) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let errored = 0;
    const src = { folder, count, ext, prefix, pad };
    const radius = mobile ? RADIUS_MOBILE : RADIUS_DESKTOP;
    const order = buildLoadOrder(count, 1);
    const blobs: (Blob | undefined)[] = new Array(count);
    const frames = new Map<number, Frame>();
    const decoding = new Set<number>();
    framesRef.current = frames;
    lastDrawnRef.current = -1;
    sizedRef.current = false;
    let cursor = 0;

    const release = (f: Frame) => {
      if ("close" in f) f.close();
    };

    const decode = async (blob: Blob): Promise<Frame> => {
      if (typeof createImageBitmap === "function") {
        try {
          return await createImageBitmap(blob);
        } catch {
          /* sigue con <img> */
        }
      }
      const url = URL.createObjectURL(blob);
      try {
        const img = new window.Image();
        img.src = url;
        await img.decode();
        return img;
      } finally {
        URL.revokeObjectURL(url);
      }
    };

    const onDecoded = (i: number, frame: Frame) => {
      frames.set(i, frame);
      if (!sizedRef.current) {
        const canvas = canvasRef.current;
        if (canvas) {
          const w = "naturalWidth" in frame ? frame.naturalWidth : frame.width;
          const h = "naturalHeight" in frame ? frame.naturalHeight : frame.height;
          canvas.width = w;
          canvas.height = h;
          sizedRef.current = true;
          setAspect(w / h);
          setReady(true);
        }
      }
      draw();
    };

    const startDecode = (i: number) => {
      const blob = blobs[i];
      if (!blob || frames.has(i) || decoding.has(i)) return false;
      decoding.add(i);
      decode(blob)
        .then((frame) => {
          decoding.delete(i);
          if (cancelled) return release(frame);
          onDecoded(i, frame);
          schedule();
        })
        .catch(() => {
          decoding.delete(i);
        });
      return true;
    };

    /** Libera lo lejano y descomprime lo cercano (primero lo más próximo a la posición actual). */
    const schedule = () => {
      if (cancelled) return;
      const t = Math.max(0, Math.min(count - 1, Math.round(targetRef.current)));
      for (const [i, f] of frames) {
        if (Math.abs(i - t) > radius + 2 && i % KEEP_EVERY !== 0 && i !== lastDrawnRef.current) {
          release(f);
          frames.delete(i);
        }
      }
      for (let d = 0; d <= radius && decoding.size < MAX_DECODING; d++) {
        startDecode(t + d);
        if (d > 0 && decoding.size < MAX_DECODING) startDecode(t - d);
      }
      for (let i = 0; i < count && decoding.size < MAX_DECODING; i += KEEP_EVERY) startDecode(i);
    };
    scheduleRef.current = schedule;

    const fetchOne = (i: number) => {
      fetch(buildFrameUrl(src, i))
        .then((r) => {
          if (!r.ok) throw new Error(String(r.status));
          return r.blob();
        })
        .then((blob) => {
          if (cancelled) return;
          blobs[i] = blob;
          schedule();
        })
        .catch(() => {
          errored++;
          if (!cancelled && (i === 0 || errored >= 5)) setFramesOk(false);
        });
    };

    const pump = () => {
      if (cancelled) return;
      const size = cursor === 0 ? EAGER : BATCH;
      const end = Math.min(order.length, cursor + size);
      for (let k = cursor; k < end; k++) fetchOne(order[k]);
      cursor = end;
      if (cursor < order.length) timer = setTimeout(pump, BATCH_DELAY);
    };
    pump();

    // Si ni el primer fotograma llega en un rato, se muestra la versión estática.
    const fallback = window.setTimeout(() => {
      if (!cancelled && frames.size === 0) setFramesOk(false);
    }, 8000);

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      window.clearTimeout(fallback);
      for (const f of frames.values()) release(f);
      frames.clear();
      scheduleRef.current = () => {};
      sizedRef.current = false;
    };
  }, [reduced, mobile, folder, count, ext, prefix, pad, draw]);

  // 2) Entrada suave (solo opacidad)
  useEffect(() => {
    if (reduced || !framesOk) return;
    const tween = gsap.from(cardRef.current, { opacity: 0, duration: 0.8, delay: ENTRY_DELAY, ease: "power2.out" });
    return () => {
      tween.kill();
    };
  }, [reduced, framesOk]);

  // 3) Scroll -> fotograma. La máquina no se escala ni se funde con nada: solo se dibuja el cuadro que toca.
  //    ScrollTrigger solo avisa mientras la sección está en pantalla, así que fuera de ella no se hace nada.
  useEffect(() => {
    if (reduced || !ready || !framesOk || mobile === null) return;
    const section = sectionRef.current;
    if (!section) return;

    let ctaOn = false;
    let introOpacity = 1;
    const trigger = ScrollTrigger.create({
      trigger: section,
      start: "top top",
      end: "bottom bottom",
      invalidateOnRefresh: true,
      onUpdate: (self) => {
        const mapped = gsap.utils.clamp(0, 1, (self.progress - FRAMES_START) / (FRAMES_END - FRAMES_START));
        targetRef.current = Math.min(count - 1, mapped * count);
        draw();
        scheduleRef.current();
        // Solo opacidad (la compone la GPU): no fuerza a redibujar el texto en cada cuadro.
        const o = Math.round(gsap.utils.clamp(0, 1, 1 - self.progress / INTRO_FADE_END) * 100) / 100;
        if (o !== introOpacity && introRef.current) {
          introOpacity = o;
          introRef.current.style.opacity = String(o);
          introRef.current.style.visibility = o === 0 ? "hidden" : "visible";
        }
        const show = self.progress >= CTA_AT;
        if (show !== ctaOn && ctaRef.current) {
          ctaOn = show;
          ctaRef.current.dataset.visible = show ? "true" : "false";
        }
      },
    });
    return () => trigger.kill();
  }, [ready, framesOk, reduced, mobile, count, draw]);

  const ctaClass = buttonClasses({ size: "lg" });

  /* Versión estática: "reducir movimiento" o si no cargan los fotogramas */
  if (reduced || !framesOk) {
    return (
      <section
        id="inicio"
        aria-label="Máquina de corte"
        className="spray-bg relative flex min-h-svh w-full flex-col items-center justify-center gap-8 overflow-hidden bg-ink px-5 pb-12 pt-24 text-center text-bone"
      >
        <HeroBrand />
        {posterOk && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={buildFrameUrl(activeSource, 0)}
            alt=""
            onError={() => setPosterOk(false)}
            className="max-h-[66svh] w-auto max-w-full"
          />
        )}
        <a href="#reservas" className={ctaClass}>
          Reservá tu turno
        </a>
      </section>
    );
  }

  return (
    <section
      id="inicio"
      ref={sectionRef}
      aria-label="Máquina de corte"
      className="relative w-full bg-ink text-bone"
      style={{ height: `${(PIN_VH_MULTIPLE + 1) * 100}svh` }}
    >
      <div className="sticky top-0 flex h-svh w-full flex-col items-center justify-center overflow-hidden bg-ink pt-16">
        {/* La máquina arranca casi a pantalla completa. Los fotogramas ya traen el color de fondo (ver scripts/bake-frames.py). */}
        <div
          ref={cardRef}
          className="relative"
          style={{
            aspectRatio: String(aspect),
            height: `min(calc(100svh - 5rem), calc(96vw / ${aspect}))`,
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

        {/* Presentación de marca: se desvanece al empezar el scroll */}
        <div
          ref={introRef}
          className="pointer-events-none absolute inset-x-0 top-16 bottom-0 flex will-change-[opacity] flex-col items-center justify-between px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-1"
        >
          <HeroBrand />
          <div className="flex flex-col items-center gap-1 text-xs uppercase tracking-[0.3em] text-ash">
            Deslizá
            <ChevronDown className="animate-scroll-hint size-5 text-brand-soft" aria-hidden />
          </div>
        </div>

        {/* Aparece al terminar de desarmarse la máquina */}
        <a
          ref={ctaRef}
          href="#reservas"
          data-visible="false"
          className={`${ctaClass} absolute bottom-8 left-1/2 -translate-x-1/2 invisible opacity-0 transition-[opacity,visibility] duration-500 data-[visible=true]:visible data-[visible=true]:opacity-100`}
        >
          Reservá tu turno
        </a>
      </div>
    </section>
  );
}

/** Nombre de la marca escrito como tag, con el brillo azul de la máquina. */
function HeroBrand() {
  return (
    <div className="flex flex-col items-center text-center">
      <h1 className="flex items-baseline gap-3">
        <span className="font-tag neon text-5xl text-bone sm:text-7xl">BG</span>
        <span className="font-display text-2xl tracking-[0.22em] text-spray sm:text-4xl">Barbería</span>
      </h1>
      <p className="font-tag mt-1 -rotate-2 text-lg text-violet-soft [text-shadow:0_2px_12px_rgba(0,0,0,0.9)] sm:text-2xl">
        {BUSINESS.tagline}
      </p>
    </div>
  );
}
