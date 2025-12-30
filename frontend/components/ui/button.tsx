import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow hover:bg-primary/90",
        destructive:
          "bg-destructive text-destructive-foreground shadow-sm hover:bg-destructive/90",
        outline:
          "border border-input bg-background shadow-sm hover:bg-accent hover:text-accent-foreground",
        secondary:
          "bg-secondary text-secondary-foreground shadow-sm hover:bg-secondary/80",
        ghost: "hover:bg-accent hover:text-accent-foreground",
        link: "text-primary underline-offset-4 hover:underline",
        gradient: "bg-gradient-syntra text-white shadow-lg hover:bg-gradient-syntra-hover hover:shadow-xl",
        // YC Button variants (for landing pages)
        primary: "bg-white text-black hover:bg-gray-200 active:scale-[0.98]",
        "yc-secondary": "bg-transparent text-[#EDEDED] border border-[#252525] hover:bg-[#161616]",
        "yc-ghost": "bg-transparent text-[#A1A1A1] hover:text-[#EDEDED] hover:bg-[#161616]",
      },
      size: {
        default: "h-10 px-4 py-2 text-sm sm:text-base",
        sm: "h-9 rounded-md px-3 text-xs sm:text-sm",
        lg: "h-12 rounded-md px-6 sm:px-8 text-sm sm:text-base",
        icon: "h-10 w-10",
        // YC Button sizes - mobile-optimized
        "yc-sm": "px-4 py-2.5 text-sm sm:text-base rounded-md min-h-[44px]",
        "yc-md": "px-6 sm:px-8 py-3 sm:py-3.5 text-sm sm:text-[15px] rounded-lg min-h-[44px]",
        "yc-lg": "px-8 sm:px-10 py-3.5 sm:py-4 text-base rounded-lg min-h-[48px]",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
