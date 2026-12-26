/** The photographer's name on a borrowed photo. Details are on /photo-credits. */
export function PhotoCredit({ author }: { author?: string }) {
  if (!author) return null;
  return (
    <span className="pointer-events-none absolute bottom-0 right-0 max-w-full truncate rounded-tl-lg bg-black/65 px-2 py-1 text-xs text-white">
      Photo: {author}
    </span>
  );
}
