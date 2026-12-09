import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";

export function Page({ title, lede, actions, back, children }: { title: string; lede?: string; actions?: ReactNode; back?: { to: string; label: string }; children: ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-4 py-6">
      {back && (
        <Link to={back.to} className="inline-flex min-h-11 w-fit items-center gap-2 rounded-xl text-sm text-ink-soft hover:text-ink focus-visible:outline-2 focus-visible:outline-gold">
          <ArrowLeft aria-hidden className="size-4" />
          {back.label}
        </Link>
      )}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-3xl font-semibold">{title}</h1>
          {lede && <p className="text-ink-soft">{lede}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </header>
      {children}
    </main>
  );
}
