"use client";

import { useEffect, useState } from "react";
import Image from "next/image";

// Temporary imagery until original TransVista photography is ready
// (see docs/PHOTOS.md).
const heroImages = [
  { src: "/images/hero/hero-1.jpg", alt: "Travellers at a waterfall in Ghana" },
  { src: "/images/hero/hero-2.jpg", alt: "Discovering Ghana with TransVista Africa" },
  { src: "/images/hero/hero-3.jpg", alt: "Travel experience in Ghana" },
  { src: "/images/hero/hero-4.jpg", alt: "Exploring Ghana with TransVista Africa" },
];

const SLIDE_MS = 7000;

/** Full-bleed crossfading background with a slow, subtle zoom. */
export function HeroSlideshow() {
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(
      () => setActive((current) => (current + 1) % heroImages.length),
      SLIDE_MS,
    );
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden bg-brand-blue-950">
      {/* Phones: photo fills the hero. Desktop: photo sits in the right part
          so portrait shots aren’t blown up and faces stay in frame. */}
      <div className="absolute inset-0 lg:left-[44%]">
      {heroImages.map((image, index) => (
        <Image
          key={image.src}
          src={image.src}
          alt=""
          fill
          sizes="(min-width: 1024px) 56vw, 100vw"
          quality={70}
          priority={index === 0}
          className={`object-cover transition-[opacity,transform] ease-out [transition-duration:1600ms,9000ms] motion-reduce:transition-none ${
            index === active ? "scale-100 opacity-100" : "scale-[1.06] opacity-0"
          }`}
        />
      ))}
        <div className="absolute inset-y-0 left-0 hidden w-1/3 bg-gradient-to-r from-brand-blue-950 to-transparent lg:block" />
      </div>
      {/* Legibility: a light Indigo Deep overlay, stronger behind the text on
          the left. */}
      <div className="absolute inset-0 bg-indigo-deep/30 lg:bg-indigo-deep/10" />
      <div className="absolute inset-0 bg-gradient-to-r from-indigo-deep/75 via-indigo-deep/25 to-transparent lg:via-indigo-deep/10" />

      <div className="absolute bottom-8 right-6 hidden items-center gap-1.5 sm:flex lg:right-8">
        {heroImages.map((image, index) => (
          <span
            key={image.src}
            className={`h-[3px] rounded-full transition-all duration-700 ${
              index === active ? "w-8 bg-white" : "w-3 bg-white/40"
            }`}
          />
        ))}
      </div>
    </div>
  );
}
