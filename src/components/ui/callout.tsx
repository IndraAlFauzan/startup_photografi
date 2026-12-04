import * as React from "react";
import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

const tones = {
  info: { box: "bg-info-bg", title: "text-info-fg", Icon: Info },
  warning: { box: "bg-warning-bg", title: "text-warning-fg", Icon: AlertTriangle },
  danger: { box: "bg-danger-bg", title: "text-danger-fg", Icon: XCircle },
  success: { box: "bg-success-bg", title: "text-success-fg", Icon: CheckCircle2 },
};

/** Pemberitahuan inline: blok berlatar warna tone, tanpa garis tepi kiri. */
export function Callout({ tone = "info", title, children, action, className }: { tone?: keyof typeof tones; title: React.ReactNode; children?: React.ReactNode; action?: React.ReactNode; className?: string }) {
  const t = tones[tone];
  return (
    <div role={tone === "danger" ? "alert" : "status"} className={cn("grid grid-cols-[16px_1fr] gap-x-3 rounded-lg px-4 py-3", t.box, className)}>
      <t.Icon className={cn("mt-0.5 size-4", t.title)} aria-hidden />
      <div className="min-w-0">
        <div className={cn("text-sm font-semibold", t.title)}>{title}</div>
        {children ? <div className="mt-0.5 text-sm text-ink">{children}</div> : null}
        {action ? <div className="mt-3 flex flex-wrap gap-2">{action}</div> : null}
      </div>
    </div>
  );
}
