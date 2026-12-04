import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Toaster } from "sonner";
import "./globals.css";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/app/theme";
import { CommandMenuProvider } from "@/components/app/command-menu";
import { AppShell } from "@/components/app/app-shell";
import { LayoutProvider } from "@/components/app/layout-pref";

export const metadata: Metadata = {
  title: { default: "Operasional", template: "%s · Operasional foto" },
  description: "Admin tenant untuk operasional jasa fotografi nasional.",
};
export const viewport: Viewport = { themeColor: "#fafaf9" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" data-theme="light" suppressHydrationWarning>
      <body>
        <ThemeProvider>
          <TooltipProvider>
            <Suspense>
              <CommandMenuProvider>
                <LayoutProvider>
                  <AppShell><Suspense>{children}</Suspense></AppShell>
                </LayoutProvider>
              </CommandMenuProvider>
            </Suspense>
            <Toaster position="bottom-right" offset={24} toastOptions={{ classNames: { toast: "!rounded-lg !border-0 !bg-surface !text-ink !shadow-popover !font-sans !text-sm !gap-3", description: "!text-ink-muted !text-xs", actionButton: "!bg-transparent !text-accent !font-medium" } }} />
          </TooltipProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
