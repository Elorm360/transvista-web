"use client";

import { useEffect, useState } from "react";
import Image from "next/image";

/** position: the CSS object-position focus point, for portrait photos in this wide frame. */
export type Slide = { src: string; caption: string; position?: string };

/** Our own destination photos, cross-fading. Pauses on hover and for people who prefer less motion. */
export default function DestinationSlideshow({ slides, intervalMs = 6000, badge }: { slides: Slide[]; intervalMs?: number; badge?: string | null }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || slides.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => setIndex((i) => (i + 1) % slides.length), intervalMs);
    return () => window.clearInterval(id);
  }, [paused, slides.length, intervalMs]);

  return (
    <div
      className="relative h-48 overflow-hidden bg-slate-200 md:h-full md:min-h-[200px]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      aria-roledescription="carousel"
      aria-label="Destination photos"
    >
      {slides.map((slide, i) => (
        <Image
          key={slide.src}
          src={slide.src}
          alt={slide.caption}
          fill
          sizes="(max-width: 768px) 100vw, 360px"
          className={`object-cover transition-[opacity,transform] duration-[1200ms] ease-out ${i === index ? "scale-100 opacity-100" : "scale-[1.04] opacity-0"}`}
          priority={i === 0}
          aria-hidden={i !== index}
          style={{ objectPosition: slide.position ?? "50% 50%" }}
        />
      ))}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/55 to-transparent" />
      {badge && <span className="absolute left-3 top-3 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-slate-900 shadow-sm backdrop-blur">{badge}</span>}
      <div className="absolute inset-x-3 bottom-3 flex items-end justify-between gap-3">
        <p className="truncate text-xs font-medium text-white/95" aria-live="polite">{slides[index]?.caption}</p>
        {slides.length > 1 && (
          <div className="flex shrink-0 gap-1.5">
            {slides.map((slide, i) => (
              <button
                key={slide.src}
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Show photo ${i + 1}: ${slide.caption}`}
                aria-current={i === index}
                className={`h-1.5 rounded-full transition-all ${i === index ? "w-5 bg-white" : "w-1.5 bg-white/55 hover:bg-white/80"}`}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
