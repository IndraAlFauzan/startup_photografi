import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "relative inline-flex select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-transparent font-medium tracking-[-0.006em] transition-[background-color,border-color,color,box-shadow,transform] duration-instant ease-standard active:translate-y-[0.5px] disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-3.5 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-accent text-accent-on hover:bg-accent-hover",
        secondary: "border-line-strong bg-surface text-ink shadow-button hover:bg-sunken",
        ghost: "bg-transparent text-ink-muted hover:bg-sunken hover:text-ink",
        danger: "bg-danger-solid text-danger-on hover:brightness-[.92]",
      },
      size: {
        sm: "h-control-sm px-2.5 text-xs",
        md: "h-control-md px-3 text-sm",
        lg: "h-control-lg rounded-lg px-5 text-md [&_svg]:size-4",
      },
    },
    defaultVariants: { variant: "secondary", size: "md" },
  },
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, asChild, ...props }, ref) => {
  const Comp = asChild ? Slot : "button";
  return <Comp ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...(asChild ? {} : { type: "button" })} {...props} />;
});
Button.displayName = "Button";

export function Kbd({ className, ...props }: React.HTMLAttributes<HTMLElement>) {
  return (
    <kbd
      className={cn(
        "inline-grid h-[18px] min-w-[18px] place-items-center rounded-xs border border-line bg-sunken px-1 font-sans text-2xs font-medium leading-none text-ink-muted",
        "[.bg-accent_&]:border-transparent [.bg-accent_&]:bg-white/15 [.bg-accent_&]:text-inherit",
        className,
      )}
      {...props}
    />
  );
}
