import Image from "next/image";
import Link from "next/link";

type LogoVariant = "color" | "reversed";
type LogoLayout = "horizontal" | "stacked";

interface LogoProps {
  className?: string;
  imageClassName?: string;
  /** "color" on ivory/white, "reversed" on indigo or dark photos. */
  variant?: LogoVariant;
  /** "horizontal" by default; "stacked" for centred layouts. */
  layout?: LogoLayout;
  priority?: boolean;
}

/* Intrinsic sizes from the brand SVG viewBoxes (brand/logo/svg). */
const SIZES: Record<LogoLayout, { width: number; height: number }> = {
  horizontal: { width: 419, height: 88 },
  stacked: { width: 359, height: 194 },
};

/** Header size from the brand brief: 36px tall on mobile, 44px on desktop. */
const DEFAULT_IMAGE_CLASS = "h-9 w-auto md:h-11";

/** The Rising Sun V logo. Always the supplied SVG: never redrawn. */
export function Logo({
  className = "",
  imageClassName = "",
  variant = "color",
  layout = "horizontal",
  priority = false,
}: LogoProps) {
  const { width, height } = SIZES[layout];
  return (
    <Link
      href="/"
      className={`flex items-center rounded-lg ${className}`.trim()}
      aria-label="TransVista Africa Home"
    >
      <Image
        src={`/brand/transvista-logo-${layout}-${variant}.svg`}
        alt="TransVista Africa"
        width={width}
        height={height}
        priority={priority}
        unoptimized
        className={`object-contain ${imageClassName || DEFAULT_IMAGE_CLASS}`.trim()}
      />
    </Link>
  );
}
