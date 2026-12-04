import { cn } from "@/lib/utils";
import type { Tone } from "@/lib/status";

const toneClass: Record<Tone, string> = {
  neutral: "bg-neutral-bg text-neutral-fg",
  success: "bg-success-bg text-success-fg",
  warning: "bg-warning-bg text-warning-fg",
  danger: "bg-danger-bg text-danger-fg",
  info: "bg-info-bg text-info-fg",
  refund: "bg-refund-bg text-refund-fg",
};

/** Ikon bentuk: status tetap terbaca tanpa warna. */
function ToneIcon({ tone }: { tone: Tone }) {
  const p = { width: 12, height: 12, viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: 1.75, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
  switch (tone) {
    case "warning":
      return (<svg {...p}><circle cx="8" cy="8" r="5.5" /><path d="M8 2.5a5.5 5.5 0 0 1 0 11z" fill="currentColor" stroke="none" /></svg>);
    case "info":
      return (<svg {...p}><path d="M8 2.5 13.5 8 8 13.5 2.5 8z" fill="currentColor" stroke="none" /></svg>);
    case "success":
      return (<svg {...p}><circle cx="8" cy="8" r="6.5" fill="currentColor" stroke="none" /><path d="m5.3 8.2 1.8 1.8 3.6-3.8" style={{ stroke: "var(--success-bg)" }} strokeWidth={1.9} /></svg>);
    case "danger":
      return (<svg {...p}><path d="M4 4l8 8M12 4l-8 8" strokeWidth={2.2} /></svg>);
    case "refund":
      return (<svg {...p}><path d="M3 8a5 5 0 1 0 1.5-3.6" /><path d="M3 2.5v2.5h2.5" /></svg>);
    default:
      return (<svg {...p}><circle cx="8" cy="8" r="5.5" /></svg>);
  }
}

export function StatusBadge({ tone = "neutral", children, className }: { tone?: Tone; children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex h-5 items-center gap-1 whitespace-nowrap rounded-sm pl-1.5 pr-2 text-xs font-medium", toneClass[tone], className)}>
      <ToneIcon tone={tone} />
      {children}
    </span>
  );
}

export function StatusOf({ meta }: { meta: { label: string; tone: Tone } }) {
  return <StatusBadge tone={meta.tone}>{meta.label}</StatusBadge>;
}
