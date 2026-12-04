import * as React from "react";
import { cn } from "@/lib/utils";

export const inputClass =
  "h-control-md w-full rounded-md border border-line-strong bg-surface px-2.5 text-sm text-ink transition-[border-color,box-shadow] duration-instant ease-standard placeholder:text-ink-subtle hover:border-ink-subtle focus:border-accent focus:shadow-[0_0_0_3px_var(--accent-soft)] focus:outline-none aria-[invalid=true]:border-danger-fg disabled:cursor-not-allowed disabled:opacity-60";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, ...props }, ref) => (
  <input ref={ref} className={cn(inputClass, className)} {...props} />
));
Input.displayName = "Input";

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...props }, ref) => (
  <textarea ref={ref} className={cn(inputClass, "h-auto min-h-20 py-1.5 leading-5", className)} {...props} />
));
Textarea.displayName = "Textarea";

type FieldProps = {
  label: React.ReactNode;
  hint?: React.ReactNode;
  error?: React.ReactNode;
  required?: boolean;
  children: (p: { id: string; "aria-describedby"?: string; "aria-invalid"?: boolean }) => React.ReactNode;
  className?: string;
};

/** Label di atas, kontrol, lalu hint atau error. Label → kontrol 6px; field → field 16px (gap-4 di form). */
export function Field({ label, hint, error, required, children, className }: FieldProps) {
  const id = React.useId();
  const msg = error || hint ? `${id}-msg` : undefined;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-xs font-medium text-ink">
        {label}
        {required ? <span className="ml-0.5 text-danger-fg" aria-hidden>*</span> : null}
      </label>
      {children({ id, "aria-describedby": msg, "aria-invalid": error ? true : undefined })}
      {error ? (
        <span id={msg} className="mt-0.5 text-xs font-medium text-danger-fg">{error}</span>
      ) : hint ? (
        <span id={msg} className="mt-0.5 text-xs text-ink-muted">{hint}</span>
      ) : null}
    </div>
  );
}
