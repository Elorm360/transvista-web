import Link from "next/link";
import { navigation } from "@/constants/navigation";
import { cn } from "@/lib/utils";

interface NavLinksProps {
  className?: string;
  onNavigate?: () => void;
  /** "light" text for solid/white bars (default), "dark" (white text) for the transparent glass navbar over the hero. */
  tone?: "light" | "dark";
}

export function NavLinks({ className, onNavigate, tone = "light" }: NavLinksProps) {
  return (
    <nav
      className={cn("items-center gap-0.5 xl:gap-8", className)}
      aria-label="Primary Navigation"
    >
      {navigation.map((item) => (
        <Link
          key={item.label}
          href={item.href}
          onClick={onNavigate}
          className={cn(
            "whitespace-nowrap rounded-full px-1.5 py-1 text-sm xl:px-2 font-medium transition-colors duration-200",
            tone === "dark"
              ? "text-ivory/90 hover:text-gold"
              : "text-brand-blue-600 hover:text-brand-orange-800",
          )}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
