import Link from "next/link";
import type { ReactNode } from "react";

export function AppShell({
  children,
  active = "uploads",
}: {
  children: ReactNode;
  active?: "uploads" | "dataset";
}) {
  return (
    <div className="min-h-screen px-3 py-4 sm:px-6 sm:py-8">
      <div className="mx-auto w-full max-w-6xl rounded-[32px] border border-line bg-surface p-3 shadow-[0_40px_120px_-60px_rgba(23,23,19,0.4)] sm:p-4">
        <header className="flex flex-col gap-3 rounded-[22px] bg-ink px-4 py-3 text-white sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand text-[13px] font-extrabold text-ink">
              EX
            </span>
            <div className="leading-tight">
              <p className="text-sm font-semibold">Excel Explorer</p>
              <p className="text-[11px] text-white/45">Spreadsheet workspace</p>
            </div>
          </div>

          <nav className="flex items-center gap-1.5">
            <Link
              href="/"
              className={
                active === "uploads"
                  ? "rounded-full bg-brand px-4 py-1.5 text-[11px] font-bold uppercase tracking-wide text-ink"
                  : "rounded-full px-4 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-white/55 transition-colors hover:text-white"
              }
            >
              Uploads
            </Link>
            {active === "dataset" && (
              <span className="rounded-full bg-white/10 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-white">
                Dataset
              </span>
            )}
          </nav>

          <div className="hidden items-center gap-2 sm:flex">
            <span className="h-2 w-2 rounded-full bg-brand" />
            <span className="text-[11px] font-medium text-white/45">
              Local workspace
            </span>
          </div>
        </header>

        <div className="px-1 py-5 sm:px-3 sm:py-6">{children}</div>
      </div>
    </div>
  );
}
