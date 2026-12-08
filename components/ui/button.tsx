import type { ButtonHTMLAttributes } from "react";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost";
};

const variantClasses: Record<NonNullable<ButtonProps["variant"]>, string> = {
  primary:
    "bg-primary-gradient text-on-primary hover:opacity-90 shadow-card px-md py-sm rounded-sm",
  secondary:
    "bg-surface-container-lowest border border-outline-variant text-on-surface hover:bg-surface-container-low shadow-card px-md py-sm gap-xs rounded-sm",
  ghost:
    "text-on-surface-variant hover:text-primary hover:bg-surface-container-low p-1 rounded-sm transition-colors",
};

const baseClasses =
  "inline-flex min-h-10 items-center justify-center font-label-md text-label-md transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background";

export function Button({ variant = "primary", className = "", type, children, ...props }: ButtonProps) {
  return (
    <button
      type={type ?? "button"}
      className={`${baseClasses} ${variantClasses[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
