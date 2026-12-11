import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

/*
 * Buttons follow brand/BRAND_GUIDE.md §5: solid colours (no gradients),
 * pill shape, Geist 600. Sunrise buttons always carry Indigo Deep text:
 * white on Sunrise fails contrast.
 */
const buttonVariants = cva(
  "relative inline-flex items-center justify-center rounded-full font-semibold transition-colors duration-200 ease-out disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        /* Primary: Sunrise fill, Indigo Deep text. */
        default: "bg-sunrise text-indigo-deep hover:bg-sunrise-hover",

        /* Secondary: Indigo fill, Ivory text. */
        secondary: "bg-indigo text-ivory hover:bg-indigo-deep",

        /* Outline on light backgrounds. */
        outline: "border-[1.5px] border-indigo bg-transparent text-indigo hover:bg-indigo hover:text-ivory",

        /* Outline on indigo or photos. */
        "outline-white": "border-[1.5px] border-ivory/70 bg-transparent text-ivory hover:border-ivory hover:bg-ivory/10",

        ghost: "text-indigo hover:bg-slate-100",
      },

      size: {
        default: "h-12 px-[26px] text-base",

        sm: "h-11 px-5 text-sm",

        lg: "h-14 px-8 text-base",

        icon: "h-11 w-11",
      },
    },

    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  children,
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
return (
    <ButtonPrimitive
      data-slot="button"
      className={cn("group", buttonVariants({ variant, size, className }))}
      {...props}
    >
      <span className="relative z-10 inline-flex items-center gap-2">
        {children}
      </span>
    </ButtonPrimitive>
  )
}

export { Button, buttonVariants }
