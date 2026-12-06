import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: boolean;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, error, ...props }, ref) => {
    return (
      <input
        type={type}
        aria-invalid={error || undefined}
        className={cn(
          "flex h-11 w-full rounded-xl border px-4 py-2 text-sm transition-[border-color,box-shadow,background-color] duration-200",
          "border-[color:var(--input-border)] bg-[color:var(--input-bg)] text-[color:var(--input-foreground)]",
          "placeholder:text-[color:var(--input-placeholder)]",
          "hover:border-[color:var(--input-border-hover)]",
          "focus-visible:outline-none focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-[color:var(--ring)]",
          "disabled:cursor-not-allowed disabled:opacity-60",
          "file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-[color:var(--input-foreground)]",
          error &&
            "border-error hover:border-error focus-visible:border-error focus-visible:ring-error/25",
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";

export { Input };