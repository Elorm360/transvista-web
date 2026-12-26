"use client";

import { useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { PhotoCredit } from "@/components/media/PhotoCredit";
import { PhotoPlaceholder } from "@/components/media/PhotoPlaceholder";

interface ExperienceCardProps {
  title: string;
  category: string;
  location: string;
  image: string | null;
  photoCredit?: string;
  href: string;
}

export function ExperienceCard({
  title,
  category,
  location,
  image,
  photoCredit,
  href,
}: ExperienceCardProps) {
  const imageWrapRef = useRef<HTMLDivElement>(null);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const node = imageWrapRef.current;
    if (!node) return;

    const rect = node.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width - 0.5;
    const relY = (e.clientY - rect.top) / rect.height - 0.5;

    node.style.transform = `scale(1.08) translate(${relX * -14}px, ${relY * -14}px)`;
  };

  const handleMouseLeave = () => {
    const node = imageWrapRef.current;
    if (!node) return;
    node.style.transform = "scale(1) translate(0px, 0px)";
  };

  return (
    <article className="group relative overflow-hidden rounded-[20px] border border-border bg-white p-4 transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-[0_8px_30px_rgba(19,30,69,0.08)]">
      <Link href={href} className="block">
        <div
          className="relative aspect-[4/3] overflow-hidden rounded-[16px] bg-slate-100"
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
        >
          {image ? (
            <div
              ref={imageWrapRef}
              className="absolute inset-0 transition-transform duration-300 ease-out will-change-transform"
            >
              <Image
                src={image}
                alt={title}
                fill
                sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
                quality={75}
                className="object-cover"
              />
            </div>
          ) : (
            <PhotoPlaceholder />
          )}

          {image && (
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-indigo-deep/60 via-indigo-deep/10 to-transparent" />
          )}

          <PhotoCredit author={photoCredit} />

          <div className="pointer-events-none absolute left-4 top-4 flex flex-wrap gap-2">
            <span className="rounded-full bg-ivory px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-brand-blue-600">
              {category}
            </span>
          </div>

          <div className="pointer-events-none absolute bottom-4 left-4">
            <span className="rounded-full bg-indigo-deep/60 px-3 py-1 text-xs font-medium text-ivory backdrop-blur-sm">
              {location}
            </span>
          </div>
        </div>

        <div className="pt-5">
          <h3 className="font-display text-xl font-semibold tracking-tight text-brand-blue-600">
            {title}
          </h3>

          <p className="mt-1.5 text-sm text-slate-500">{location}</p>

          <div className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-brand-orange-800 transition-colors group-hover:text-brand-blue-600">
            Explore
            <span
              className="transition-transform duration-300 group-hover:translate-x-1"
              aria-hidden="true"
            >
              →
            </span>
          </div>
        </div>
      </Link>
    </article>
  );
}
