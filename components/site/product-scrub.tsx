"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { buildFrameUrl, buildLoadOrder } from "@/lib/frames";
import type { ScrubSequence } from "@/lib/sequences";

gsap.registerPlugin(ScrollTrigger);

const EAGER = 6; // fotogramas pedidos de inmediato al acercarse
const BATCH = 8; // fotogramas por tanda posterior
const BATCH_DELAY = 120; // ms entre tandas
const INTRO = 0.12; // tramo inicial del scroll: solo se ve la máquina, sin textos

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

const pad2 = (n: number) => String(n).padStart(2, "0");

/** Bloque estático: usado con "reducir movimiento" o si no hay fotogramas. */
function StaticFallback({
  seq,
  showImage,
}: {
  seq: ScrubSequence;
  showImage: boolean;
}) {
  const [imgOk, setImgOk] = useState(true);
  const last = buildFrameUrl(seq.source, seq.source.count - 1);
  return (
    <section id={seq.id} aria-labelledby={`${seq.id}-title`} className="mx-auto w-full max-w-6xl px-5 py-24">
      <p className="text-xs uppercase tracking-[0.32em] text-gold-soft">{seq.eyebrow}</p>
      <h2 id={`${seq.id}-title`} className="mt-3 font-display text-4xl text-bone sm:text-5xl">
        {seq.title}
      </h2>
      {showImage && imgOk && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={last}
          alt={seq.title}
          loading="lazy"
          onError={() => setImgOk(false)}
          className="mx-auto mt-10 max-h-[60svh] w-full object-contain"
        />
      )}
      <div className="mt-10 grid gap-6 sm:grid-cols-2">
        {seq.steps.map((s, i) => (
          <article key={s.label} className="border-t border-line pt-5">
            <p className="text-xs uppercase tracking-[0.28em] text-gold">
              {pad2(i + 1)} · {s.label}
            </p>
            <h3 className="mt-2 font-display text-2xl text-bone">{s.title}</h3>
            <p className="mt-2 text-sm text-ash">{s.text}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

export function ProductScrub({ seq }: { seq: ScrubSequence }) {
  const { source, steps, heightVh } = seq;
  const { folder, count, ext, prefix, pad } = source;

  const sectionRef = useRef<HTMLElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const barRef = useRef<HTMLSpanElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const imagesRef = useRef<(HTMLImageElement | undefined)[]>([]);
  const frameRef = useRef(0);
  const paintRef = useRef<() => void>(() => {});

  const [failed, setFailed] = useState(false);
  const [painted, setPainted] = useState(false);
  const [posterOk, setPosterOk] = useState(true);
  const [logoOk, setLogoOk] = useState(true);
  const [active, setActive] = useState(-1);
  const reduced = usePrefersReducedMotion();

  // 1) Carga progresiva. Empieza solo cuando la sección se acerca al viewport.
  useEffect(() => {
    if (reduced || failed) return;
    const section = sectionRef.current;
    if (!section) return;

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const src = { folder, count, ext, prefix, pad };
    const stride = window.innerWidth < 768 ? 2 : 1;
    const order = buildLoadOrder(count, stride);
    const images: (HTMLImageElement | undefined)[] = new Array(count);
    imagesRef.current = images;
    let cursor = 0;

    const loadOne = (i: number) => {
      const img = new window.Image();
      img.decoding = "async";
      img.onload = () => {
        if (!cancelled) paintRef.current();
      };
      img.onerror = () => {
        // Si ni el primer fotograma existe, se usa el bloque estático.
        if (i === 0 && !cancelled) setFailed(true);
      };
      img.src = buildFrameUrl(src, i);
      images[i] = img;
    };

    const pump = () => {
      if (cancelled) return;
      const size = cursor === 0 ? EAGER : BATCH;
      const end = Math.min(order.length, cursor + size);
      for (let k = cursor; k < end; k++) loadOne(order[k]);
      cursor = end;
      if (cursor < order.length) timer = setTimeout(pump, BATCH_DELAY);
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          io.disconnect();
          pump();
        }
      },
      { rootMargin: "1500px 0px" },
    );
    io.observe(section);

    return () => {
      cancelled = true;
      io.disconnect();
      if (timer) clearTimeout(timer);
      for (const img of images) {
        if (img) {
          img.onload = null;
          img.onerror = null;
          img.src = "";
        }
      }
      imagesRef.current = [];
    };
  }, [reduced, failed, folder, count, ext, prefix, pad]);

  // 2) Canvas + ScrollTrigger (sticky, sin pin; se recrea si cambia algo).
  useEffect(() => {
    if (reduced || failed) return;
    const section = sectionRef.current;
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!section || !wrap || !canvas || !ctx) return;

    let lastDrawn = -1;
    let didPaint = false;

    const nearestLoaded = (target: number) => {
      const imgs = imagesRef.current;
      const ok = (i: number) => {
        const im = imgs[i];
        return !!im && im.complete && im.naturalWidth > 0;
      };
      if (ok(target)) return target;
      for (let d = 1; d < count; d++) {
        if (target - d >= 0 && ok(target - d)) return target - d;
        if (target + d < count && ok(target + d)) return target + d;
      }
      return -1;
    };

    // Iguala el fondo del escenario al color de los bordes del video,
    // así nunca se ve un rectángulo ni una franja de otro color.
    const matchBackground = (img: HTMLImageElement) => {
      try {
        const W = 32;
        const H = 18;
        const c = document.createElement("canvas");
        c.width = W;
        c.height = H;
        const x = c.getContext("2d");
        if (!x) return;
        x.drawImage(img, 0, 0, W, H);
        const d = x.getImageData(0, 0, W, H).data;
        let r = 0;
        let g = 0;
        let b = 0;
        let n = 0;
        for (let yy = 0; yy < H; yy++) {
          for (let xx = 0; xx < W; xx++) {
            if (yy > 1 && yy < H - 2 && xx > 1 && xx < W - 2) continue;
            const i = (yy * W + xx) * 4;
            r += d[i];
            g += d[i + 1];
            b += d[i + 2];
            n++;
          }
        }
        if (stageRef.current && n) {
          stageRef.current.style.backgroundColor = `rgb(${Math.round(r / n)},${Math.round(g / n)},${Math.round(b / n)})`;
        }
      } catch {
        /* sin color de ajuste: queda el fondo por defecto */
      }
    };

    const paint = () => {
      const idx = nearestLoaded(Math.round(frameRef.current));
      if (idx < 0 || idx === lastDrawn) return;
      const img = imagesRef.current[idx]!;
      const cw = canvas.width;
      const ch = canvas.height;
      if (!cw || !ch) return;
      // Pantallas anchas: el video llena toda la pantalla. Angostas: se ve completo.
      const contain = Math.min(cw / img.naturalWidth, ch / img.naturalHeight);
      const cover = Math.max(cw / img.naturalWidth, ch / img.naturalHeight);
      const scale = cw / ch >= 1.2 ? cover : contain;
      const w = img.naturalWidth * scale;
      const h = img.naturalHeight * scale;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.clearRect(0, 0, cw, ch);
      ctx.drawImage(img, (cw - w) / 2, (ch - h) / 2, w, h);
      lastDrawn = idx;
      if (!didPaint) {
        didPaint = true;
        matchBackground(img);
        setPainted(true);
      }
    };
    paintRef.current = paint;

    const resize = () => {
      const r = wrap.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(r.width * dpr));
      canvas.height = Math.max(1, Math.round(r.height * dpr));
      lastDrawn = -1;
      paint();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    resize();

    const gctx = gsap.context(() => {
      const proxy = { f: 0 };
      gsap.to(proxy, {
        f: count - 1,
        ease: "none",
        onUpdate: () => {
          frameRef.current = proxy.f;
          paint();
        },
        scrollTrigger: {
          trigger: section,
          start: "top top",
          end: "bottom bottom",
          scrub: 0.4,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            if (barRef.current) barRef.current.style.transform = `scaleX(${self.progress})`;
            const p = self.progress;
            if (p < INTRO) setActive(-1);
            else
              setActive(
                Math.min(steps.length - 1, Math.floor(((p - INTRO) / (1 - INTRO)) * steps.length)),
              );
          },
        },
      });
    }, section);

    return () => {
      ro.disconnect();
      gctx.revert();
      paintRef.current = () => {};
    };
  }, [reduced, failed, count, steps.length]);

  if (reduced) return <StaticFallback seq={seq} showImage />;
  if (failed) return <StaticFallback seq={seq} showImage={false} />;

  const poster = buildFrameUrl({ folder, count, ext, prefix, pad }, 0);

  return (
    <section
      ref={sectionRef}
      id={seq.id}
      aria-labelledby={`${seq.id}-title`}
      className="relative w-full bg-ink text-bone"
      style={{ height: `${heightVh}svh` }}
    >
      <div ref={stageRef} className="sticky top-0 h-svh w-full overflow-hidden bg-[#050505]">
        {/* Producto a pantalla completa, sin recortes de color ni máscaras */}
        <div ref={wrapRef} className="absolute inset-0">
          {posterOk && !painted && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={poster}
              alt={seq.title}
              onError={() => setPosterOk(false)}
              className="absolute inset-0 size-full object-contain md:object-cover"
            />
          )}
          <canvas ref={canvasRef} aria-hidden className="absolute inset-0 size-full" />
        </div>

        <h2 id={`${seq.id}-title`} className="sr-only">
          {seq.title}
        </h2>

        {/* Solo el logo al inicio; el negro del PNG se funde con el fondo */}
        {logoOk && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src="/logo.png"
            alt="BG Barbería"
            onError={() => setLogoOk(false)}
            className={`pointer-events-none absolute left-1/2 top-24 z-20 w-28 -translate-x-1/2 mix-blend-screen transition-all duration-700 md:left-10 md:w-40 md:translate-x-0 ${
              active < 0 ? "opacity-100" : "-translate-y-3 opacity-0"
            }`}
          />
        )}

        {/* Contador */}
        <p
          aria-hidden
          className={`absolute right-5 top-20 z-20 text-xs tabular-nums tracking-widest text-ash transition-opacity duration-500 ${
            active >= 0 ? "opacity-100" : "opacity-0"
          }`}
        >
          {active >= 0 ? `${pad2(active + 1)} / ${pad2(steps.length)}` : ""}
        </p>

        {/* Textos: abajo en celular, columna izquierda en pantallas grandes */}
        <div className="absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/90 via-black/60 to-transparent pt-20 md:inset-y-0 md:right-auto md:flex md:w-[min(30rem,36vw)] md:items-center md:bg-gradient-to-r md:from-black/70 md:via-black/30 md:to-transparent md:pt-0">
          <div className="w-full px-5 pb-8 md:px-10 md:pb-0">
            <div className="relative h-32 md:h-52">
              {steps.map((st, i) => (
                <div
                  key={st.label}
                  aria-hidden={i !== active}
                  className={`absolute inset-0 transition-all duration-500 ease-out ${
                    i === active ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-3 opacity-0"
                  }`}
                >
                  <p className="text-xs uppercase tracking-[0.28em] text-gold-soft">{st.label}</p>
                  <h3 className="mt-2 font-display text-2xl text-bone sm:text-4xl">{st.title}</h3>
                  <p className="mt-2 max-w-md text-sm text-ash sm:text-base">{st.text}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Barra de progreso */}
        <div className="absolute inset-x-0 bottom-0 z-30 h-px bg-white/10" aria-hidden>
          <span ref={barRef} className="block h-full origin-left scale-x-0 bg-gold" />
        </div>
      </div>
    </section>
  );
}