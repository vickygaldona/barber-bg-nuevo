"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowDown, MapPin } from "lucide-react";
import { BUSINESS } from "@/lib/config";
import { buttonClasses } from "@/components/ui/button";

type Particle = { x: number; y: number; r: number; vx: number; vy: number; a: number };

/** Polvo dorado sutil. Se pausa fuera de pantalla / pestaña oculta y no se anima con "reducir movimiento". */
function GoldDust() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0;
    let onScreen = true;
    let w = 0;
    let h = 0;
    let particles: Particle[] = [];

    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      for (const p of particles) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 90, 90, ${p.a})`;
        ctx.fill();
      }
    };

    const tick = () => {
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.y < -4) p.y = h + 4;
        if (p.x < -4) p.x = w + 4;
        if (p.x > w + 4) p.x = -4;
      }
      draw();
      raf = requestAnimationFrame(tick);
    };

    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };
    const start = () => {
      if (!raf && onScreen && !document.hidden && !reduce.matches) raf = requestAnimationFrame(tick);
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      w = rect.width;
      h = rect.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round(Math.min(60, (w * h) / 20000));
      particles = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: Math.random() * 1.3 + 0.4,
        vx: (Math.random() - 0.5) * 0.12,
        vy: -(Math.random() * 0.22 + 0.04),
        a: Math.random() * 0.45 + 0.15,
      }));
      draw();
    };

    const onVisibility = () => (document.hidden ? stop() : start());
    const onMotionChange = () => {
      if (reduce.matches) {
        stop();
        draw();
      } else {
        start();
      }
    };

    resize();
    start();

    const observer = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      if (onScreen) start();
      else stop();
    });
    observer.observe(canvas);
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVisibility);
    reduce.addEventListener("change", onMotionChange);

    return () => {
      stop();
      observer.disconnect();
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
      reduce.removeEventListener("change", onMotionChange);
    };
  }, []);

  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 size-full" />;
}

export function Hero({ imageSrc }: { imageSrc: string | null }) {
  const reduce = useReducedMotion();
  const rise = (delay: number) => ({
    initial: reduce ? false : { opacity: 0, y: 24 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.8, delay, ease: [0.22, 1, 0.36, 1] as const },
  });

  return (
    <section id="inicio" className="relative isolate flex min-h-svh items-center overflow-hidden">
      {imageSrc ? (
        <Image
          src={imageSrc}
          alt=""
          fill
          priority
          sizes="100vw"
          className="-z-30 object-cover object-center opacity-45"
        />
      ) : (
        <div
          aria-hidden
          className="absolute inset-0 -z-30 bg-[repeating-linear-gradient(115deg,rgba(255,255,255,0.025)_0_2px,transparent_2px_22px)]"
        />
      )}
      <div
        aria-hidden
        className="absolute inset-0 -z-20 bg-[radial-gradient(60%_55%_at_70%_30%,rgba(240,42,48,0.16),transparent),linear-gradient(to_bottom,rgba(10,10,11,0.55),var(--color-ink))]"
      />
      <GoldDust />

      <div className="relative z-10 mx-auto w-full max-w-6xl px-5 pb-20 pt-32">
        <motion.p
          {...rise(0.05)}
          className="mb-5 inline-flex items-center gap-2 text-xs uppercase tracking-[0.32em] text-gold-soft"
        >
          <MapPin className="size-4" aria-hidden /> San Rafael · Mendoza
        </motion.p>
        <motion.h1
          {...rise(0.15)}
          className="font-display text-[clamp(3rem,11vw,7.5rem)] font-semibold leading-[0.95] tracking-tight text-bone"
        >
          BG <span className="text-gold">BARBERÍA</span>
        </motion.h1>
        <motion.p {...rise(0.3)} className="mt-6 max-w-xl text-lg text-ash sm:text-xl">
          {BUSINESS.tagline}. Corte y perfilado de cejas en el local o a domicilio.
        </motion.p>
        <motion.div {...rise(0.45)} className="mt-10 flex flex-col gap-3 sm:flex-row">
          <a href="#reservas" className={buttonClasses({ size: "lg" })}>
            Reservar turno
          </a>
          <a href="#servicios" className={buttonClasses({ variant: "outline", size: "lg" })}>
            Ver servicios
          </a>
        </motion.div>
        <motion.p {...rise(0.6)} className="mt-12 flex items-center gap-2 text-sm text-ash">
          <ArrowDown className="size-4 text-gold" aria-hidden />
          Local en {BUSINESS.addressShort}
        </motion.p>
      </div>
    </section>
  );
}