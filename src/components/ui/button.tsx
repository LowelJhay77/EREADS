
import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-2xl text-sm font-semibold ring-offset-background transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 transform hover:scale-105 active:scale-95 shadow-lg hover:shadow-xl",
  {
    variants: {
      variant: {
        default: "bg-gradient-to-r from-primary via-primary/90 to-primary/80 text-primary-foreground hover:from-primary/90 hover:via-primary/80 hover:to-primary/70 shadow-primary/25",
        destructive:
          "bg-gradient-to-r from-destructive via-destructive/90 to-destructive/80 text-destructive-foreground hover:from-destructive/90 hover:via-destructive/80 hover:to-destructive/70 shadow-destructive/25",
        outline:
          "border-2 border-primary/20 bg-gradient-to-r from-white via-gray-50/50 to-white hover:from-primary/5 hover:via-primary/10 hover:to-primary/5 hover:text-primary backdrop-blur-sm",
        secondary:
          "bg-gradient-to-r from-secondary via-secondary/90 to-secondary/80 text-secondary-foreground hover:from-secondary/90 hover:via-secondary/80 hover:to-secondary/70",
        ghost: "hover:bg-gradient-to-r hover:from-accent/50 hover:via-accent/30 hover:to-accent/50 hover:text-accent-foreground",
        link: "text-primary underline-offset-4 hover:underline shadow-none hover:scale-100",
      },
      size: {
        default: "h-12 px-6 py-3 text-base",
        sm: "h-10 rounded-xl px-4 text-sm",
        lg: "h-14 rounded-2xl px-8 text-lg",
        icon: "h-12 w-12",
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
